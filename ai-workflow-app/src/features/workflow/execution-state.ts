import {
  addActivity,
  addLog,
  buildApprovalDraft,
  bumpPromptVersion,
  formatDateTime,
  generateNodeResult,
  getProjectById,
  markOutputPreferred,
  type PersistedState,
  type RunRecord
} from "../../lib/dashboard-data";

export type ExecutionSnapshot = {
  projectId: string;
  runId: string;
  paused: boolean;
};

export type ActiveExecution = {
  projectId: string;
  runId: string;
  queue: string[];
  index: number;
  paused: boolean;
} | null;

type NodeGenerationResult = Awaited<ReturnType<typeof generateNodeResult>>;

export function buildExecutionSnapshot(
  execution: Exclude<ActiveExecution, null>
): ExecutionSnapshot {
  return {
    projectId: execution.projectId,
    runId: execution.runId,
    paused: execution.paused
  };
}

export function appendStartedRun(
  draft: PersistedState,
  args: {
    projectId: string;
    runId: string;
    queue: string[];
    startIndex: number;
    startNodeId: string;
    scope?: "all" | "single";
  }
) {
  const projectDraft = getProjectById(draft, args.projectId);
  if (!projectDraft) {
    return null;
  }

  const run: RunRecord = {
    id: args.runId,
    projectId: projectDraft.id,
    projectName: projectDraft.name,
    scope:
      args.scope === "single"
        ? "单节点"
        : args.startIndex > 0
          ? "从起点继续"
          : "整条流程",
    status: "running",
    startedAt: formatDateTime(),
    finishedAt: null,
    currentNodeId: args.queue[0] || null,
    summary:
      args.scope === "single"
        ? "已开始执行单个节点。"
        : args.startIndex > 0
          ? `已从“${projectDraft.workflowNodes[args.startIndex]?.title || args.startNodeId}”开始执行后续流程。`
          : "已开始执行整条流程。",
    steps: args.queue.map((nodeId) => ({
      nodeId,
      status: "queued",
      note: "等待执行。"
    }))
  };

  draft.data.runs.unshift(run);
  draft.ui.selectedRunId = run.id;
  draft.ui.selectedNodeId = args.queue[0] || null;
  draft.ui.page = "workflow";
  addLog(projectDraft, "info", `已启动${run.scope}，共 ${args.queue.length} 个步骤。`);
  addActivity(projectDraft, "开始执行", `${run.scope} ${run.id} 正在运行。`);
  return run;
}

export function applyFinishedExecutionState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>,
  status: RunRecord["status"],
  summary: string
) {
  const run = draft.data.runs.find((item) => item.id === execution.runId);
  const targetProject = getProjectById(draft, execution.projectId);
  if (!run || !targetProject) {
    return;
  }
  run.status = status;
  run.summary = summary;
  run.finishedAt = formatDateTime();
  addLog(targetProject, status === "completed" ? "info" : "warn", summary);
  addActivity(
    targetProject,
    status === "completed" ? "执行完成" : "执行结束",
    summary
  );
}

export function applyPausedExecutionState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  if (!projectDraft || !runDraft) {
    return;
  }
  runDraft.summary = "流程已暂停，可继续或取消。";
  addLog(projectDraft, "info", "当前运行已暂停。");
  addActivity(projectDraft, "执行已暂停", runDraft.id);
}

export function applyResumedExecutionState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  if (!projectDraft || !runDraft) {
    return;
  }
  runDraft.summary = "流程已恢复执行。";
  addLog(projectDraft, "info", "当前运行已恢复。");
  addActivity(projectDraft, "执行已恢复", runDraft.id);
}

export function applyCancelledExecutionState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  if (!projectDraft || !runDraft) {
    return;
  }

  runDraft.status = "cancelled";
  runDraft.summary = "当前运行已被手动取消。";
  runDraft.finishedAt = formatDateTime();

  projectDraft.workflowNodes.forEach((node) => {
    if (node.status === "running") {
      node.status = "blocked";
      node.summary = "当前执行已取消，可稍后重新运行。";
      node.output = "本次执行在中途被手动取消。";
    }
  });

  addLog(projectDraft, "warn", "当前运行已被手动取消。");
  addActivity(projectDraft, "执行已取消", runDraft.id);
}

export function applyApprovalPendingState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>,
  nodeId: string
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  const nodeDraft = projectDraft?.workflowNodes.find((item) => item.id === nodeId);
  const stepDraft = runDraft?.steps.find((item) => item.nodeId === nodeId);
  if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
    return null;
  }

  const draftText = buildApprovalDraft(projectDraft);
  nodeDraft.status = "pending";
  nodeDraft.summary = "等待人工审核继续。";
  nodeDraft.output = draftText;
  stepDraft.status = "pending";
  stepDraft.note = "等待人工审核。";
  runDraft.status = "waiting-approval";
  runDraft.currentNodeId = nodeId;
  draft.ui.selectedNodeId = nodeId;
  draft.ui.modal = {
    type: "approval-form",
    projectId: execution.projectId,
    runId: execution.runId,
    nodeId,
    draft: draftText
  };
  addLog(projectDraft, "info", "已打开审核节点，等待人工处理。");
  return draftText;
}

export function applyBrowserBlockedState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>,
  nodeId: string
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  const nodeDraft = projectDraft?.workflowNodes.find((item) => item.id === nodeId);
  const stepDraft = runDraft?.steps.find((item) => item.nodeId === nodeId);
  if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
    return;
  }

  nodeDraft.status = "blocked";
  nodeDraft.summary = "浏览器连接器未通过健康检查。";
  stepDraft.status = "blocked";
  stepDraft.note = "继续前需要先修复浏览器连接器。";
  runDraft.status = "blocked";
  runDraft.summary = "浏览器连接器阻塞了视频生成。";
  addLog(projectDraft, "warn", "浏览器连接器状态异常，视频生成被阻塞。");
  addActivity(projectDraft, "流程被阻塞", "继续之前需要先执行连接器健康检查。");
}

export function applyNodeRunningState(
  draft: PersistedState,
  execution: Exclude<ActiveExecution, null>,
  nodeId: string
) {
  const projectDraft = getProjectById(draft, execution.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === execution.runId);
  const nodeDraft = projectDraft?.workflowNodes.find((item) => item.id === nodeId);
  const stepDraft = runDraft?.steps.find((item) => item.nodeId === nodeId);
  if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
    return;
  }

  nodeDraft.status = "running";
  nodeDraft.summary = `正在执行“${nodeDraft.title}”...`;
  stepDraft.status = "running";
  stepDraft.note = `正在执行“${nodeDraft.title}”。`;
  runDraft.status = "running";
  runDraft.currentNodeId = nodeId;
  runDraft.summary = `正在执行“${nodeDraft.title}”。`;
  draft.ui.selectedNodeId = nodeId;
}

export function applyGeneratedNodeState(
  draft: PersistedState,
  args: {
    projectId: string;
    runId: string;
    nodeId: string;
    generated: NodeGenerationResult;
    requiresManualCompletion: boolean;
  }
) {
  const projectDraft = getProjectById(draft, args.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === args.runId);
  const nodeDraft = projectDraft?.workflowNodes.find(
    (item) => item.id === args.nodeId
  );
  const stepDraft = runDraft?.steps.find((step) => step.nodeId === args.nodeId);
  if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
    return;
  }

  const generatedMeta = args.generated as {
    promptVersionName?: string;
    promptVersionNote?: string;
  };

  nodeDraft.status = args.requiresManualCompletion ? "manual" : "complete";
  nodeDraft.summary = args.generated.summary;
  nodeDraft.output = args.generated.output || nodeDraft.output;
  stepDraft.status = args.requiresManualCompletion ? "pending" : "completed";
  stepDraft.note = args.generated.summary;

  if (args.generated.outputArtifact) {
    if (
      args.generated.promptVersionName &&
      args.generated.outputArtifact.type === "text"
    ) {
      const version = bumpPromptVersion(
        projectDraft,
        args.generated.promptVersionName,
        args.generated.promptVersionNote || ""
      );
      args.generated.outputArtifact.title =
        `${args.generated.outputArtifact.title.split(" v")[0]} v${version}`;
    }
    projectDraft.outputs.unshift(args.generated.outputArtifact);
    draft.ui.selectedOutputId = args.generated.outputArtifact.id;
    markOutputPreferred(projectDraft, args.generated.outputArtifact.id);
  }

  if (generatedMeta.promptVersionName && !args.generated.outputArtifact) {
    bumpPromptVersion(
      projectDraft,
      generatedMeta.promptVersionName,
      generatedMeta.promptVersionNote || ""
    );
  }

  runDraft.currentNodeId = args.nodeId;
  runDraft.status = args.requiresManualCompletion
    ? "waiting-manual"
    : runDraft.status;
  runDraft.summary = args.requiresManualCompletion
    ? args.generated.summary
    : `已完成“${nodeDraft.title}”。`;
  addLog(
    projectDraft,
    args.requiresManualCompletion ? "warn" : "info",
    `${nodeDraft.title}${args.requiresManualCompletion ? " 已切换到手动执行。" : " 已完成。"}${args.generated.summary}`
  );
  addActivity(
    projectDraft,
    args.requiresManualCompletion
      ? `${nodeDraft.title} 待手动处理`
      : `${nodeDraft.title} 已完成`,
    args.generated.activityNote || args.generated.summary
  );
  draft.ui.selectedNodeId = args.nodeId;
}

export function applyManualCompletionState(
  draft: PersistedState,
  args: {
    projectId: string;
    runId: string;
    nodeId: string;
    summary: string;
    output: string;
    outputArtifact?: NodeGenerationResult["outputArtifact"] | null;
    hasRemainingSteps: boolean;
    nextNodeId?: string | null;
  }
) {
  const projectDraft = getProjectById(draft, args.projectId);
  const runDraft = draft.data.runs.find((item) => item.id === args.runId);
  const nodeDraft = projectDraft?.workflowNodes.find(
    (item) => item.id === args.nodeId
  );
  const stepDraft = runDraft?.steps.find((step) => step.nodeId === args.nodeId);
  if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
    return;
  }

  nodeDraft.status = "complete";
  nodeDraft.summary = args.summary;
  nodeDraft.output = args.output || nodeDraft.output;
  stepDraft.status = "completed";
  stepDraft.note = args.summary;

  if (args.outputArtifact) {
    projectDraft.outputs.unshift(args.outputArtifact);
    draft.ui.selectedOutputId = args.outputArtifact.id;
    markOutputPreferred(projectDraft, args.outputArtifact.id);
  }

  runDraft.currentNodeId = args.hasRemainingSteps
    ? args.nextNodeId || args.nodeId
    : args.nodeId;
  runDraft.status = args.hasRemainingSteps ? "running" : "completed";
  runDraft.summary = args.hasRemainingSteps
    ? `已回填“${nodeDraft.title}”，继续执行后续节点。`
    : `已回填“${nodeDraft.title}”，流程已完成。`;
  runDraft.finishedAt = args.hasRemainingSteps ? null : formatDateTime();

  addLog(projectDraft, "info", `${nodeDraft.title} 已手动回填并标记完成。`);
  addActivity(
    projectDraft,
    args.hasRemainingSteps ? `${nodeDraft.title} 已回填` : "流程已完成",
    args.summary
  );
  draft.ui.selectedNodeId = args.hasRemainingSteps
    ? args.nextNodeId || args.nodeId
    : args.nodeId;
}
