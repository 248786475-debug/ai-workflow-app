import { useCallback, useRef, useState, type MutableRefObject } from "react";
import {
  RUN_STEP_DELAY,
  generateNodeResult,
  getConnectorById,
  getProjectById,
  type OutputArtifact,
  type PersistedState,
  type Project
} from "../../lib/dashboard-data";
import {
  executeImageNodeApi,
  executeTextNodeApi,
  executeVideoNodeApi,
  exportBundleFile,
  type BrowserTarget
} from "../../services/api";
import {
  applyApprovalPendingState,
  applyBrowserBlockedState,
  applyCancelledExecutionState,
  applyFinishedExecutionState,
  applyGeneratedNodeState,
  applyManualCompletionState,
  applyNodeRunningState,
  applyPausedExecutionState,
  applyResumedExecutionState,
  appendStartedRun,
  buildExecutionSnapshot,
  type ActiveExecution,
  type ExecutionSnapshot
} from "./execution-state";
import { buildWorkflowExecutionQueue } from "./workflow-logic";

type ToastTone = "info" | "warn";

type UseWorkflowExecutionArgs = {
  appStateRef: MutableRefObject<PersistedState>;
  browserTargets: BrowserTarget[];
  mutateState: (recipe: (draft: PersistedState) => void) => void;
  pushToast: (message: string, tone?: ToastTone) => void;
  resetNodesFrom: (targetProject: Project, queue: string[]) => void;
};

type ManualCompletionInput = {
  summary: string;
  output: string;
  outputArtifact?: OutputArtifact | null;
};

export function useWorkflowExecution({
  appStateRef,
  browserTargets,
  mutateState,
  pushToast,
  resetNodesFrom
}: UseWorkflowExecutionArgs) {
  const [executionSnapshot, setExecutionSnapshot] =
    useState<ExecutionSnapshot | null>(null);
  const activeExecutionRef = useRef<ActiveExecution>(null);
  const executionTimerRef = useRef<number | null>(null);
  const processNextExecutionStepRef = useRef<() => Promise<void>>(
    async () => undefined
  );

  const clearExecutionTimers = useCallback(() => {
    if (executionTimerRef.current) {
      window.clearTimeout(executionTimerRef.current);
      executionTimerRef.current = null;
    }
  }, []);

  const resetExecution = useCallback(() => {
    clearExecutionTimers();
    activeExecutionRef.current = null;
    setExecutionSnapshot(null);
  }, [clearExecutionTimers]);

  const finishExecution = useCallback(
    (status: "completed" | "failed" | "cancelled", summary: string) => {
      const execution = activeExecutionRef.current;
      if (!execution) {
        return;
      }

      mutateState((draft) => {
        applyFinishedExecutionState(draft, execution, status, summary);
      });

      activeExecutionRef.current = null;
      setExecutionSnapshot(null);
    },
    [mutateState]
  );

  async function processNextExecutionStep() {
    const execution = activeExecutionRef.current;
    if (!execution) {
      return;
    }

    const current = appStateRef.current;
    const targetProject = getProjectById(current, execution.projectId);
    const run = current.data.runs.find((item) => item.id === execution.runId);
    if (!targetProject || !run) {
      activeExecutionRef.current = null;
      setExecutionSnapshot(null);
      return;
    }

    if (execution.paused) {
      setExecutionSnapshot(buildExecutionSnapshot(execution));
      return;
    }

    if (execution.index >= execution.queue.length) {
      finishExecution("completed", "流程已成功执行完成。");
      return;
    }

    const nodeId = execution.queue[execution.index];
    const node = targetProject.workflowNodes.find((item) => item.id === nodeId);
    const step = run.steps.find((item) => item.nodeId === nodeId);
    if (!node || !step) {
      execution.index += 1;
      void processNextExecutionStep();
      return;
    }

    if (node.type === "审核节点") {
      mutateState((draft) => {
        applyApprovalPendingState(draft, execution, nodeId);
      });
      return;
    }

    const selectedVideoTargetId =
      node.id === "video_generation"
        ? node.browserTargetId ||
          targetProject.browserTargetId ||
          current.data.settings.defaultBrowserTargetId
        : null;
    const selectedVideoTarget =
      node.id === "video_generation"
        ? browserTargets.find((target) => target.id === selectedVideoTargetId) ||
          null
        : null;
    const videoNodeCanFallbackToManual =
      node.id === "video_generation"
        ? Boolean(
            (selectedVideoTarget?.manualFallback &&
              selectedVideoTarget?.targetUrl) ||
              selectedVideoTargetId === "seedance-2"
          )
        : false;

    if (
      node.id === "video_generation" &&
      getConnectorById(current, "browser")?.status !== "healthy" &&
      !videoNodeCanFallbackToManual
    ) {
      mutateState((draft) => {
        applyBrowserBlockedState(draft, execution, nodeId);
      });
      activeExecutionRef.current = null;
      setExecutionSnapshot(null);
      pushToast("浏览器连接器未恢复前，视频生成无法继续。", "warn");
      return;
    }

    mutateState((draft) => {
      applyNodeRunningState(draft, execution, nodeId);
    });

    executionTimerRef.current = window.setTimeout(() => {
      void completeNodeExecution(execution.projectId, nodeId, execution.runId);
    }, RUN_STEP_DELAY);
  }

  async function completeNodeExecution(
    projectId: string,
    nodeId: string,
    runId: string
  ) {
    const current = appStateRef.current;
    const targetProject = getProjectById(current, projectId);
    const run = current.data.runs.find((item) => item.id === runId);
    const node = targetProject?.workflowNodes.find((item) => item.id === nodeId);
    if (!targetProject || !run || !node) {
      activeExecutionRef.current = null;
      return;
    }

    const generated = await generateNodeResult(
      targetProject,
      node,
      runId,
      exportBundleFile,
      async (input) => {
        try {
          return await executeTextNodeApi(input);
        } catch (error) {
          const message = error instanceof Error ? error.message : "真实执行失败";
          pushToast(
            `${node.title} 的真实执行失败：${message}，已回退到本地模拟。`,
            "warn"
          );
          return {
            mode: "simulation" as const,
            provider: node.provider,
            model: node.model,
            text: null,
            diagnostic: message
          };
        }
      },
      async (input) => {
        try {
          return await executeImageNodeApi(input);
        } catch (error) {
          const message = error instanceof Error ? error.message : "真实执行失败";
          pushToast(
            `${node.title} 的真实图像执行失败：${message}，已回退到演示产出。`,
            "warn"
          );
          return {
            mode: "simulation" as const,
            provider: node.provider,
            model: node.model,
            summary: `真实执行失败，已回退到演示产出。原因：${message}`,
            output: "演示图片已生成，可在产出页查看。",
            diagnostics: [message]
          };
        }
      },
      async (input) => {
        try {
          return await executeVideoNodeApi(input);
        } catch (error) {
          const message = error instanceof Error ? error.message : "真实执行失败";
          pushToast(
            `${node.title} 的真实执行失败：${message}，已回退到演示产出。`,
            "warn"
          );
          return {
            mode: "simulation" as const,
            provider: node.provider,
            model: node.model,
            summary: `真实执行失败，已回退到演示产出。原因：${message}`,
            output: "演示视频已生成，可在产出页查看。",
            diagnostics: [message]
          };
        }
      }
    );

    const requiresManualCompletion = Boolean(
      (generated as { requiresManualCompletion?: boolean })
        .requiresManualCompletion
    );

    mutateState((draft) => {
      applyGeneratedNodeState(draft, {
        projectId,
        runId,
        nodeId,
        generated,
        requiresManualCompletion
      });
    });

    if (requiresManualCompletion) {
      activeExecutionRef.current = null;
      setExecutionSnapshot(null);
      pushToast(`${node.title} 已切换到半自动 / 手动执行。`, "info");
      return;
    }

    const nextExecution = activeExecutionRef.current;
    if (nextExecution) {
      nextExecution.index += 1;
      setExecutionSnapshot(buildExecutionSnapshot(nextExecution));
      if (!nextExecution.paused) {
        executionTimerRef.current = window.setTimeout(() => {
          void processNextExecutionStepRef.current();
        }, 120);
      }
    }
  }

  processNextExecutionStepRef.current = processNextExecutionStep;

  const runWorkflow = useCallback(
    (
      projectId?: string | null,
      options?: { scope?: "all" | "single"; startNodeId?: string }
    ) => {
      const state = appStateRef.current;
      const targetProject = getProjectById(state, projectId);
      if (!targetProject) {
        return;
      }

      if (activeExecutionRef.current) {
        pushToast("当前已有运行中的任务。", "warn");
        return;
      }

      const queueResult = buildWorkflowExecutionQueue(targetProject, options);
      if (!queueResult.ok) {
        if (queueResult.error === "START_NODE_DISABLED") {
          pushToast("当前节点已停用，无法直接运行。", "warn");
        } else if (queueResult.error === "QUEUE_EMPTY") {
          pushToast("当前流程没有可执行的启用节点。", "warn");
        }
        return;
      }

      const resolvedProjectId = targetProject.id;
      const { queue, startIndex, startNodeId } = queueResult;
      if (targetProject.workflowNodes[startIndex]?.enabled === false) {
        pushToast("当前节点已停用，无法直接运行。", "warn");
        return;
      }

      const runId = `run-${Math.random().toString(36).slice(2, 8)}`;

      mutateState((draft) => {
        const projectDraft = getProjectById(draft, resolvedProjectId);
        if (!projectDraft) {
          return;
        }
        resetNodesFrom(projectDraft, queue);
        appendStartedRun(draft, {
          projectId: resolvedProjectId,
          runId,
          queue,
          startIndex,
          startNodeId,
          scope: options?.scope
        });
      });

      activeExecutionRef.current = {
        projectId: resolvedProjectId,
        runId,
        queue,
        index: 0,
        paused: false
      };
      setExecutionSnapshot(buildExecutionSnapshot(activeExecutionRef.current));

      void processNextExecutionStepRef.current();
    },
    [appStateRef, mutateState, pushToast, resetNodesFrom]
  );

  const pauseExecution = useCallback(() => {
    const execution = activeExecutionRef.current;
    if (!execution || execution.paused) {
      return;
    }
    execution.paused = true;
    clearExecutionTimers();
    setExecutionSnapshot(buildExecutionSnapshot(execution));
    mutateState((draft) => {
      applyPausedExecutionState(draft, execution);
    });
  }, [clearExecutionTimers, mutateState]);

  const resumeExecution = useCallback(() => {
    const execution = activeExecutionRef.current;
    if (!execution || !execution.paused) {
      return;
    }
    execution.paused = false;
    setExecutionSnapshot(buildExecutionSnapshot(execution));
    mutateState((draft) => {
      applyResumedExecutionState(draft, execution);
    });
    void processNextExecutionStepRef.current();
  }, [mutateState]);

  const continueExecution = useCallback(() => {
    const execution = activeExecutionRef.current;
    if (!execution) {
      return;
    }
    execution.index += 1;
    setExecutionSnapshot(buildExecutionSnapshot(execution));
    if (!execution.paused) {
      executionTimerRef.current = window.setTimeout(() => {
        void processNextExecutionStepRef.current();
      }, 120);
    }
  }, []);

  const cancelExecution = useCallback(() => {
    const execution = activeExecutionRef.current;
    if (!execution) {
      return;
    }

    clearExecutionTimers();
    mutateState((draft) => {
      applyCancelledExecutionState(draft, execution);
    });

    activeExecutionRef.current = null;
    setExecutionSnapshot(null);
    pushToast("当前运行已取消。", "warn");
  }, [clearExecutionTimers, mutateState, pushToast]);

  const completeManualNode = useCallback(
    (projectId: string, nodeId: string, input: ManualCompletionInput) => {
      const state = appStateRef.current;
      const pendingRun = state.data.runs.find(
        (run) =>
          run.projectId === projectId &&
          run.currentNodeId === nodeId &&
          run.status === "waiting-manual"
      );
      if (!pendingRun) {
        pushToast("当前没有等待手动回填的运行记录。", "warn");
        return;
      }

      const queue = pendingRun.steps.map((step) => step.nodeId);
      const currentIndex = queue.findIndex((item) => item === nodeId);
      const nextIndex =
        currentIndex >= 0
          ? pendingRun.steps.findIndex(
              (step, index) =>
                index > currentIndex && step.status !== "completed"
            )
          : -1;
      const hasRemainingSteps = nextIndex >= 0;
      const nextNodeId = hasRemainingSteps ? queue[nextIndex] : null;

      mutateState((draft) => {
        applyManualCompletionState(draft, {
          projectId,
          runId: pendingRun.id,
          nodeId,
          summary: input.summary,
          output: input.output,
          outputArtifact: input.outputArtifact,
          hasRemainingSteps,
          nextNodeId
        });
      });

      if (!hasRemainingSteps) {
        activeExecutionRef.current = null;
        setExecutionSnapshot(null);
        pushToast("手动回填已完成，当前流程已结束。");
        return;
      }

      activeExecutionRef.current = {
        projectId,
        runId: pendingRun.id,
        queue,
        index: nextIndex,
        paused: false
      };
      setExecutionSnapshot(buildExecutionSnapshot(activeExecutionRef.current));
      pushToast("手动结果已回填，继续执行后续节点。");
      executionTimerRef.current = window.setTimeout(() => {
        void processNextExecutionStepRef.current();
      }, 120);
    },
    [appStateRef, mutateState, pushToast]
  );

  return {
    activeExecutionRef,
    executionSnapshot,
    clearExecutionTimers,
    resetExecution,
    continueExecution,
    runWorkflow,
    pauseExecution,
    resumeExecution,
    cancelExecution,
    completeManualNode
  };
}
