import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActionButton,
  Card,
  EmptyPanel
} from "../../components/dashboard-primitives";
import { ContextMenu, type ContextMenuItem } from "../../components/context-menu";
import {
  ensureVideoSubmissionElements,
  resolveNodeAssets,
  type Project,
  type ProjectLog,
  type RunRecord,
  type VideoSubmissionElements,
  type WorkflowNode,
  type WorkflowNodePosition
} from "../../lib/dashboard-data";
import type { BrowserTarget, ModelCatalogItem } from "../../services/api";
import {
  buildWorkflowExecutionQueue,
  wouldCreateWorkflowCycle
} from "./workflow-logic";
import {
  buildWorkflowGroups,
  getWorkflowGroupForNode,
  matchesWorkflowNodeSearch
} from "./workflow-groups";
import {
  applyWorkflowNodeFilters,
  DEFAULT_WORKFLOW_FILTERS,
  type WorkflowFilterState
} from "./workflow-filters";
import { WorkflowCanvasListSection } from "./WorkflowCanvasListSection";
import { WorkflowExecutionRail } from "./WorkflowExecutionRail";
import { WorkflowFilterToolbar } from "./WorkflowFilterToolbar";
import { WorkflowOverviewSection } from "./WorkflowOverviewSection";
import { WorkflowRecentLogsPanel } from "./WorkflowRecentLogsPanel";
import {
  WorkflowNodeCard,
  type SearchableModelOption
} from "./WorkflowNodeCard";

type ExecutionSnapshot = {
  projectId: string;
  runId: string;
  paused: boolean;
};

type WorkflowPageProps = {
  project: Project | null;
  selectedNodeId: string | null;
  executionSnapshot: ExecutionSnapshot | null;
  activeRun: RunRecord | null;
  isCurrentProjectExecuting: boolean;
  currentStartNode: WorkflowNode | null;
  currentBrowserTargetId: string;
  currentBrowserTarget: BrowserTarget | null;
  resolvedBrowserTargets: BrowserTarget[];
  recentLogs: ProjectLog[];
  statusTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  labelForStatus: (status?: string) => string;
  labelForLevel: (level: string) => string;
  browserTargetVerificationTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  browserTargetVerificationLabel: (
    status?: string,
    verificationMode?: string
  ) => string;
  canEditNodeOutput: (node: WorkflowNode) => boolean;
  getModelOptionsForNode: (node: WorkflowNode) => ModelCatalogItem[];
  buildSearchableModelOptions: (
    node: WorkflowNode,
    options: ModelCatalogItem[]
  ) => SearchableModelOption[];
  getModelSelectionValueForNode: (
    node: WorkflowNode,
    options: ModelCatalogItem[]
  ) => string;
  getConfiguredBaseUrl: (connectorId: WorkflowNode["connectorId"]) => string;
  buildBrowserNodePrompt: (project: Project, node: WorkflowNode) => string;
  buildBrowserManualTask: (
    project: Project,
    node: WorkflowNode,
    target: BrowserTarget | null
  ) => string;
  getNodeConnectorOptions: (nodeId: string) => Array<{ id: string; label: string }>;
  getBrowserTargetsForNode: (
    nodeId: string,
    targets: BrowserTarget[]
  ) => BrowserTarget[];
  onOpenProjectsPage: () => void;
  onOpenAssetsPage: () => void;
  onOpenTemplateSave: () => void;
  onOpenImageConnectorEditor: () => void;
  workflowMode: "pipeline" | "canvas";
  onChangeWorkflowMode: (mode: "pipeline" | "canvas") => void;
  onRunWorkflow: (
    options?: { scope?: "all" | "single"; startNodeId?: string }
  ) => void;
  onPauseExecution: () => void;
  onResumeExecution: () => void;
  onCancelExecution: () => void;
  onTestBrowserTarget: (targetId?: string) => void;
  onOpenLogsPage: () => void;
  onSelectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onConnectorChange: (nodeId: string, connectorId: string) => void;
  onBrowserTargetChange: (nodeId: string, targetId: string) => void;
  onCatalogModelChange: (nodeId: string, catalogId: string) => void;
  onManualModelChange: (nodeId: string, value: string) => void;
  onSetStart: (nodeId: string) => void;
  onRunFollowing: (nodeId: string) => void;
  onRunSingle: (nodeId: string) => void;
  onToggleEnabled: (nodeId: string) => void;
  onOpenAssetUpload: (nodeId: string) => void;
  onToggleAssetSelection: (nodeId: string, assetId: string) => void;
  onNodePositionCommit: (nodeId: string, position: WorkflowNodePosition) => void;
  onCreateEdge: (sourceId: string, targetId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onDeleteNodeEdges: (nodeId: string) => void;
  onCopyText: (value: string, successMessage: string) => void | Promise<void>;
  onPromptChange: (nodeId: string, value: string) => void;
  onOutputChange: (nodeId: string, value: string) => void;
  onOutputBlur: (nodeId: string, value: string) => void;
  onSubmissionElementChange: (
    nodeId: string,
    key: keyof VideoSubmissionElements,
    checked: boolean
  ) => void;
  onMoveNode: (nodeId: string, direction: "up" | "down") => void;
  onOpenOutputs: () => void;
  onResumeApproval: (nodeId: string) => void;
  onCompleteManualNode: (
    nodeId: string,
    payload: { summary: string; output: string; file?: File | null }
  ) => void | Promise<void>;
};

function getExecutionProgress(
  project: Project,
  activeRun: RunRecord | null,
  currentStartNode: WorkflowNode | null
) {
  const queueResult = buildWorkflowExecutionQueue(project, {
    scope: "all",
    startNodeId: currentStartNode?.id
  });
  const total = activeRun?.steps.length || (queueResult.ok ? queueResult.queue.length : 1);
  const completed = activeRun
    ? activeRun.steps.filter((step) => step.status === "completed").length
    : 0;
  const runningNodeId =
    activeRun?.currentNodeId ||
    activeRun?.steps.find((step) => step.status === "running")?.nodeId ||
    null;

  return {
    completed,
    total,
    percentage: Math.max(8, Math.min(100, Math.round((completed / total) * 100))),
    runningNodeId
  };
}

export function WorkflowPage({
  project,
  selectedNodeId,
  executionSnapshot,
  activeRun,
  isCurrentProjectExecuting,
  currentStartNode,
  currentBrowserTargetId,
  currentBrowserTarget,
  resolvedBrowserTargets,
  recentLogs,
  statusTone,
  labelForStatus,
  labelForLevel,
  browserTargetVerificationTone,
  browserTargetVerificationLabel,
  canEditNodeOutput,
  getModelOptionsForNode,
  buildSearchableModelOptions,
  getModelSelectionValueForNode,
  getConfiguredBaseUrl,
  buildBrowserNodePrompt,
  buildBrowserManualTask,
  getNodeConnectorOptions,
  getBrowserTargetsForNode,
  onOpenProjectsPage,
  onOpenAssetsPage,
  onOpenTemplateSave,
  onOpenImageConnectorEditor,
  workflowMode,
  onChangeWorkflowMode,
  onRunWorkflow,
  onPauseExecution,
  onResumeExecution,
  onCancelExecution,
  onTestBrowserTarget,
  onOpenLogsPage,
  onSelectNode,
  onDeleteNode,
  onConnectorChange,
  onBrowserTargetChange,
  onCatalogModelChange,
  onManualModelChange,
  onSetStart,
  onRunFollowing,
  onRunSingle,
  onToggleEnabled,
  onOpenAssetUpload,
  onToggleAssetSelection,
  onNodePositionCommit,
  onCreateEdge,
  onDeleteEdge,
  onDeleteNodeEdges,
  onCopyText,
  onPromptChange,
  onOutputChange,
  onOutputBlur,
  onSubmissionElementChange,
  onMoveNode,
  onOpenOutputs,
  onResumeApproval,
  onCompleteManualNode
}: WorkflowPageProps) {
  const [pendingConnectionSourceId, setPendingConnectionSourceId] = useState<
    string | null
  >(null);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<string[]>([]);
  const [filters, setFilters] = useState<WorkflowFilterState>(
    DEFAULT_WORKFLOW_FILTERS
  );
  const [contextMenu, setContextMenu] = useState<
    | {
        type: "node";
        nodeId: string;
        position: { x: number; y: number };
      }
    | {
        type: "edge";
        edgeId: string;
        position: { x: number; y: number };
      }
    | null
  >(null);
  const selectedNode =
    project?.workflowNodes.find((node) => node.id === selectedNodeId) ||
    project?.workflowNodes[0] ||
    null;
  const workflowGroups = useMemo(
    () => (project ? buildWorkflowGroups(project) : []),
    [project]
  );
  const canConnectTarget = useCallback(
    (sourceId: string, targetId: string) => {
      if (!project) {
        return false;
      }
      if (sourceId === targetId) {
        return false;
      }
      if (
        project.workflowEdges.some(
          (edge) => edge.source === sourceId && edge.target === targetId
        )
      ) {
        return false;
      }
      return !wouldCreateWorkflowCycle(project, sourceId, targetId);
    },
    [project]
  );

  useEffect(() => {
    if (
      pendingConnectionSourceId &&
      !project?.workflowNodes.some((node) => node.id === pendingConnectionSourceId)
    ) {
      setPendingConnectionSourceId(null);
    }
  }, [pendingConnectionSourceId, project]);

  useEffect(() => {
    if (!selectedNode) {
      return;
    }
    const selectedGroup = getWorkflowGroupForNode(selectedNode.id);
    if (selectedGroup && collapsedGroupIds.includes(selectedGroup.id)) {
      setCollapsedGroupIds((current) =>
        current.filter((groupId) => groupId !== selectedGroup.id)
      );
    }
  }, [collapsedGroupIds, selectedNode]);

  const visibleNodes = useMemo(() => {
    if (!project) {
      return [];
    }
    return applyWorkflowNodeFilters(
      project.workflowNodes,
      filters,
      matchesWorkflowNodeSearch
    );
  }, [filters, project]);

  const visibleNodeIds = useMemo(
    () =>
      visibleNodes
        .filter((node) => {
          const groupId = getWorkflowGroupForNode(node.id)?.id;
          return !groupId || !collapsedGroupIds.includes(groupId);
        })
        .map((node) => node.id),
    [collapsedGroupIds, visibleNodes]
  );

  const filteredGroups = useMemo(
    () =>
      workflowGroups
        .map((group) => ({
          ...group,
          nodes: group.nodes.filter((node) =>
            visibleNodes.some((candidate) => candidate.id === node.id)
          )
        }))
        .filter((group) => group.nodes.length),
    [visibleNodes, workflowGroups]
  );

  const handleToggleGroupCollapsed = useCallback((groupId: string) => {
    setCollapsedGroupIds((current) =>
      current.includes(groupId)
        ? current.filter((item) => item !== groupId)
        : [...current, groupId]
    );
  }, []);

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      const group = getWorkflowGroupForNode(nodeId);
      if (group && collapsedGroupIds.includes(group.id)) {
        setCollapsedGroupIds((current) =>
          current.filter((groupId) => groupId !== group.id)
        );
      }
      onSelectNode(nodeId);
    },
    [collapsedGroupIds, onSelectNode]
  );

  const contextMenuItems = useMemo<ContextMenuItem[]>(() => {
    if (!project || !contextMenu) {
      return [];
    }

    if (contextMenu.type === "edge") {
      return [
        {
          id: "delete-edge",
          label: "删除这条连线",
          destructive: true,
          onSelect: () => onDeleteEdge(contextMenu.edgeId)
        }
      ];
    }

    const node = project.workflowNodes.find(
      (candidate) => candidate.id === contextMenu.nodeId
    );
    if (!node) {
      return [];
    }

    const canConnectHere =
      pendingConnectionSourceId &&
      pendingConnectionSourceId !== node.id &&
      canConnectTarget(pendingConnectionSourceId, node.id);

    return [
      {
        id: "select",
        label: "展开编辑",
        onSelect: () => handleSelectNode(node.id)
      },
      {
        id: "set-start",
        label: "设为流程起点",
        disabled: node.enabled === false,
        onSelect: () => onSetStart(node.id)
      },
      {
        id: "run-following",
        label: "从这里运行后续",
        disabled: node.enabled === false,
        onSelect: () => onRunFollowing(node.id)
      },
      {
        id: "run-single",
        label: "仅运行当前节点",
        disabled: node.enabled === false,
        onSelect: () => onRunSingle(node.id)
      },
      canConnectHere
        ? {
            id: "connect-here",
            label: "把连线接到这里",
            onSelect: () => {
              onCreateEdge(pendingConnectionSourceId!, node.id);
              setPendingConnectionSourceId(null);
            }
          }
        : {
            id: "start-connect",
            label:
              pendingConnectionSourceId === node.id ? "取消当前连线" : "从这里开始连线",
            onSelect: () => {
              setPendingConnectionSourceId((current) =>
                current === node.id ? null : node.id
              );
            }
          },
      {
        id: "clear-edges",
        label: "删除关联连线",
        onSelect: () => onDeleteNodeEdges(node.id)
      },
      {
        id: "toggle-node",
        label: node.enabled === false ? "启用节点" : "停用节点",
        onSelect: () => onToggleEnabled(node.id)
      },
      {
        id: "delete-node",
        label: "删除节点",
        destructive: true,
        onSelect: () => onDeleteNode(node.id)
      }
    ];
  }, [
    canConnectTarget,
    contextMenu,
    onCreateEdge,
    onDeleteEdge,
    onDeleteNode,
    onDeleteNodeEdges,
    onRunFollowing,
    onRunSingle,
    handleSelectNode,
    onSetStart,
    onToggleEnabled,
    pendingConnectionSourceId,
    project
  ]);

  if (!project || !selectedNode) {
    return (
      <EmptyPanel
        icon="⌘"
        title="当前还没有进入可编辑的流程。"
        description="先回到项目页选择一个项目，或者新建项目后再进入流程工作台。"
        actionLabel="回到项目列表"
        onAction={onOpenProjectsPage}
      />
    );
  }

  const executionProgress = getExecutionProgress(
    project,
    activeRun,
    currentStartNode
  );

  const buildNodeCard = (node: WorkflowNode, index: number) => {
    const isStartNode = project.workflowStartNodeId === node.id;
    const isSelected = selectedNode.id === node.id;
    const nodeModelOptions = getModelOptionsForNode(node);
    const nodeTargetOptions = getBrowserTargetsForNode(
      node.id,
      resolvedBrowserTargets
    );
    const nodeBrowserTargetId = node.browserTargetId || currentBrowserTargetId;
    const nodeBrowserTarget =
      nodeTargetOptions.find((target) => target.id === nodeBrowserTargetId) ||
      resolvedBrowserTargets.find((target) => target.id === nodeBrowserTargetId) ||
      currentBrowserTarget ||
      null;
    const nodeModelMeta =
      node.connectorId === "browser"
        ? nodeModelOptions.find(
            (item) => item.browserTargetId === nodeBrowserTargetId
          ) ||
          nodeModelOptions.find((item) => item.modelId === node.model) ||
          null
        : nodeModelOptions.find((item) => item.id === node.model) || null;
    const nodeSelectedAssets = resolveNodeAssets(project, node);
    const nodeAssetCount = Array.isArray(node.assetIds) ? node.assetIds.length : 0;

    return (
      <WorkflowNodeCard
        key={node.id}
        index={index}
        project={project}
        node={node}
        isSelected={isSelected}
        isStartNode={isStartNode}
        nodeCanEditOutput={canEditNodeOutput(node)}
        nodeConnectorOptions={getNodeConnectorOptions(node.id)}
        nodeModelOptions={nodeModelOptions}
        nodeSearchableModelOptions={buildSearchableModelOptions(
          node,
          nodeModelOptions
        )}
        nodeModelSelectionValue={getModelSelectionValueForNode(
          node,
          nodeModelOptions
        )}
        nodeTargetOptions={nodeTargetOptions}
        nodeBrowserTargetId={nodeBrowserTargetId}
        nodeBrowserTarget={nodeBrowserTarget}
        nodeConfiguredBaseUrl={getConfiguredBaseUrl(node.connectorId)}
        nodeModelMeta={nodeModelMeta}
        nodeSelectedAssets={nodeSelectedAssets}
        nodeSubmissionElements={ensureVideoSubmissionElements(
          node.submissionElements
        )}
        nodeManualTaskText={buildBrowserManualTask(project, node, nodeBrowserTarget)}
        nodeAssetCount={nodeAssetCount}
        browserNodePrompt={buildBrowserNodePrompt(project, node)}
        onSelectNode={() => handleSelectNode(node.id)}
        onDeleteNode={() => onDeleteNode(node.id)}
        onOpenImageConnectorEditor={onOpenImageConnectorEditor}
        onContextMenu={(event) => {
          event.preventDefault();
          setContextMenu({
            type: "node",
            nodeId: node.id,
            position: {
              x: event.clientX,
              y: event.clientY
            }
          });
        }}
        onConnectorChange={(connectorId) => onConnectorChange(node.id, connectorId)}
        onBrowserTargetChange={(targetId) => onBrowserTargetChange(node.id, targetId)}
        onCatalogModelChange={(catalogId) => onCatalogModelChange(node.id, catalogId)}
        onManualModelChange={(value) => onManualModelChange(node.id, value)}
        onSetStart={() => onSetStart(node.id)}
        onRunFollowing={() => onRunFollowing(node.id)}
        onRunSingle={() => onRunSingle(node.id)}
        onToggleEnabled={() => onToggleEnabled(node.id)}
        onOpenAssetUpload={() => onOpenAssetUpload(node.id)}
        onToggleAssetSelection={(assetId: string) =>
          onToggleAssetSelection(node.id, assetId)
        }
        onCopyText={onCopyText}
        onPromptChange={(value) => onPromptChange(node.id, value)}
        onOutputChange={(value) => onOutputChange(node.id, value)}
        onOutputBlur={(value) => onOutputBlur(node.id, value)}
        onSubmissionElementChange={(key, checked) =>
          onSubmissionElementChange(node.id, key, checked)
        }
        onMoveUp={() => onMoveNode(node.id, "up")}
        onMoveDown={() => onMoveNode(node.id, "down")}
        onOpenOutputs={onOpenOutputs}
        canMoveUp={index > 0}
        canMoveDown={index < project.workflowNodes.length - 1}
        canResumeApproval={node.type === "审核节点" && node.status === "pending"}
        onResumeApproval={() => onResumeApproval(node.id)}
        onCompleteManualNode={(payload) =>
          onCompleteManualNode(node.id, payload)
        }
        onTestBrowserTarget={() => onTestBrowserTarget(nodeBrowserTargetId)}
        statusTone={statusTone}
        labelForStatus={labelForStatus}
        browserTargetVerificationTone={browserTargetVerificationTone}
        browserTargetVerificationLabel={browserTargetVerificationLabel}
      />
    );
  };

  return (
    <div className="animate-tab-in space-y-6">
      {isCurrentProjectExecuting ? (
        <WorkflowExecutionRail
          paused={Boolean(executionSnapshot?.paused)}
          runId={executionSnapshot?.runId || null}
          runningNodeId={executionProgress.runningNodeId}
          completed={executionProgress.completed}
          total={executionProgress.total}
          percentage={executionProgress.percentage}
          project={project}
          onPauseExecution={onPauseExecution}
          onResumeExecution={onResumeExecution}
          onCancelExecution={onCancelExecution}
        />
      ) : null}

      <WorkflowOverviewSection
        project={project}
        currentStartNode={currentStartNode}
        selectedNode={selectedNode}
        runningNodeId={executionProgress.runningNodeId}
        currentBrowserTargetName={currentBrowserTarget?.name || ""}
        currentBrowserTargetId={currentBrowserTargetId}
        statusTone={statusTone}
        labelForStatus={labelForStatus}
        onOpenAssetsPage={onOpenAssetsPage}
        onOpenTemplateSave={onOpenTemplateSave}
        onRunWorkflow={() => onRunWorkflow({ scope: "all" })}
        onSelectNode={handleSelectNode}
      />

      <div className="space-y-6">
        <Card
          title={workflowMode === "canvas" ? "DAG 画布编排" : "节点清单"}
          subtitle={
            workflowMode === "canvas"
              ? "现在可以拖拽节点、右键管理连线，并让实际运行顺序跟着 DAG 依赖走。还可以按阶段折叠分组。"
              : "节点详情已经直接并入当前卡片。点击卡片展开完整编辑区，不再使用右侧窄栏。"
          }
          actions={
            <>
              <ActionButton
                size="sm"
                variant={workflowMode === "canvas" ? "blue" : "ghost"}
                onClick={() => onChangeWorkflowMode("canvas")}
              >
                画布模式
              </ActionButton>
              <ActionButton
                size="sm"
                variant={workflowMode === "pipeline" ? "blue" : "ghost"}
                onClick={() => onChangeWorkflowMode("pipeline")}
              >
                列表模式
              </ActionButton>
              <ActionButton
                variant="ghost"
                onClick={() => onTestBrowserTarget(currentBrowserTargetId)}
              >
                测试目标
              </ActionButton>
              <ActionButton variant="ghost" onClick={onOpenLogsPage}>
                查看日志
              </ActionButton>
            </>
          }
        >
          <div className="space-y-5">
            <WorkflowFilterToolbar
              filters={filters}
              visibleCount={visibleNodes.length}
              totalCount={project.workflowNodes.length}
              onFiltersChange={(patch) =>
                setFilters((current) => ({ ...current, ...patch }))
              }
              onRemoveFilter={(key) =>
                setFilters((current) => ({
                  ...current,
                  [key]:
                    key === "query"
                      ? ""
                      : "all"
                }))
              }
              onClearFilters={() => setFilters(DEFAULT_WORKFLOW_FILTERS)}
            />

            <WorkflowCanvasListSection
              workflowMode={workflowMode}
              visibleNodes={visibleNodes}
              filteredGroups={filteredGroups}
              collapsedGroupIds={collapsedGroupIds}
              visibleNodeIds={visibleNodeIds}
              selectedNode={selectedNode}
              project={project}
              runningNodeId={executionProgress.runningNodeId}
              pendingConnectionSourceId={pendingConnectionSourceId}
              statusTone={statusTone}
              labelForStatus={labelForStatus}
              canConnectTarget={canConnectTarget}
              renderNodeCard={buildNodeCard}
              onSelectNode={handleSelectNode}
              onNodePositionCommit={onNodePositionCommit}
              onOpenNodeContextMenu={(nodeId, position) =>
                setContextMenu({ type: "node", nodeId, position })
              }
              onOpenEdgeContextMenu={(edgeId, position) =>
                setContextMenu({ type: "edge", edgeId, position })
              }
              onCreateEdge={onCreateEdge}
              onCancelConnection={() => setPendingConnectionSourceId(null)}
              onToggleGroupCollapsed={handleToggleGroupCollapsed}
              onClearFilters={() => {
                setFilters(DEFAULT_WORKFLOW_FILTERS);
              }}
            />
          </div>
        </Card>

        <WorkflowRecentLogsPanel
          recentLogs={recentLogs}
          statusTone={statusTone}
          labelForLevel={labelForLevel}
          onOpenLogsPage={onOpenLogsPage}
        />
      </div>
      <ContextMenu
        open={Boolean(contextMenu)}
        title={
          contextMenu?.type === "node"
            ? project.workflowNodes.find((node) => node.id === contextMenu.nodeId)
                ?.title || "节点快捷操作"
            : "连线快捷操作"
        }
        position={contextMenu?.position || null}
        items={contextMenuItems}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
}
