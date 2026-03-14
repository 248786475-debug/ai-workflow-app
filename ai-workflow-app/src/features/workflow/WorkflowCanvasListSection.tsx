import type { ReactNode } from "react";
import { EmptyPanel, StatusBadge } from "../../components/dashboard-primitives";
import type {
  Project,
  WorkflowNode,
  WorkflowNodePosition
} from "../../lib/dashboard-data";
import { WorkflowCanvas } from "./WorkflowCanvas";
import type { WorkflowGroupDefinition } from "./workflow-groups";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function WorkflowCanvasListSection({
  workflowMode,
  visibleNodes,
  filteredGroups,
  collapsedGroupIds,
  visibleNodeIds,
  selectedNode,
  project,
  runningNodeId,
  pendingConnectionSourceId,
  statusTone,
  labelForStatus,
  canConnectTarget,
  renderNodeCard,
  onSelectNode,
  onNodePositionCommit,
  onOpenNodeContextMenu,
  onOpenEdgeContextMenu,
  onCreateEdge,
  onCancelConnection,
  onToggleGroupCollapsed,
  onClearFilters
}: {
  workflowMode: "pipeline" | "canvas";
  visibleNodes: WorkflowNode[];
  filteredGroups: Array<
    WorkflowGroupDefinition & {
      nodes: WorkflowNode[];
    }
  >;
  collapsedGroupIds: string[];
  visibleNodeIds: string[];
  selectedNode: WorkflowNode;
  project: Project;
  runningNodeId: string | null;
  pendingConnectionSourceId: string | null;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  canConnectTarget: (sourceId: string, targetId: string) => boolean;
  renderNodeCard: (node: WorkflowNode, index: number) => ReactNode;
  onSelectNode: (nodeId: string) => void;
  onNodePositionCommit: (nodeId: string, position: WorkflowNodePosition) => void;
  onOpenNodeContextMenu: (nodeId: string, position: { x: number; y: number }) => void;
  onOpenEdgeContextMenu: (edgeId: string, position: { x: number; y: number }) => void;
  onCreateEdge: (sourceId: string, targetId: string) => void;
  onCancelConnection: () => void;
  onToggleGroupCollapsed: (groupId: string) => void;
  onClearFilters: () => void;
}) {
  if (workflowMode === "canvas") {
    if (!visibleNodes.length) {
      return (
        <EmptyPanel
          icon="⌕"
          title="没有符合当前搜索或筛选条件的节点。"
          description="换一个关键词，或者清空筛选后再查看完整 DAG。"
          actionLabel="清空筛选"
          onAction={onClearFilters}
        />
      );
    }

    return (
      <div className="space-y-5">
        <div className="workflow-group-strip">
          {filteredGroups.map((group) => {
            const isCollapsed = collapsedGroupIds.includes(group.id);
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => onToggleGroupCollapsed(group.id)}
                className={group.colorClassName + " workflow-group-chip"}
              >
                <span>{group.title}</span>
                <span className="workflow-group-chip-meta">
                  {isCollapsed ? "已折叠" : `${group.nodes.length} 节点`}
                </span>
              </button>
            );
          })}
        </div>
        <WorkflowCanvas
          project={project}
          groups={filteredGroups}
          collapsedGroupIds={collapsedGroupIds}
          visibleNodeIds={visibleNodeIds}
          selectedNodeId={selectedNode.id}
          runningNodeId={runningNodeId}
          pendingConnectionSourceId={pendingConnectionSourceId}
          statusTone={statusTone}
          labelForStatus={labelForStatus}
          canConnectTarget={canConnectTarget}
          onSelectNode={onSelectNode}
          onNodePositionCommit={onNodePositionCommit}
          onOpenNodeContextMenu={onOpenNodeContextMenu}
          onOpenEdgeContextMenu={onOpenEdgeContextMenu}
          onCompleteConnection={(sourceId, targetId) => {
            onCreateEdge(sourceId, targetId);
            onCancelConnection();
          }}
          onCancelConnection={onCancelConnection}
          onToggleGroupCollapsed={onToggleGroupCollapsed}
        />
        {visibleNodes.some((node) => node.id === selectedNode.id) ? (
          renderNodeCard(
            selectedNode,
            project.workflowNodes.findIndex(
              (candidate: WorkflowNode) => candidate.id === selectedNode.id
            )
          )
        ) : (
          <EmptyPanel
            icon="⌕"
            title="当前筛选条件下未显示已选节点。"
            description="可以清空筛选，或者从当前结果里重新选择一个节点。"
            actionLabel="清空筛选"
            onAction={onClearFilters}
          />
        )}
      </div>
    );
  }

  if (!visibleNodes.length) {
    return (
      <EmptyPanel
        icon="⌕"
        title="没有符合当前搜索或筛选条件的节点。"
        description="换一个关键词，或者清空筛选后再查看完整节点清单。"
        actionLabel="清空筛选"
        onAction={onClearFilters}
      />
    );
  }

  return (
    <div className="space-y-4">
      {filteredGroups.map((group) => {
        const isCollapsed = collapsedGroupIds.includes(group.id);
        return (
          <section
            key={group.id}
            className={group.colorClassName + " workflow-list-group"}
          >
            <button
              type="button"
              className="workflow-list-group-header"
              onClick={() => onToggleGroupCollapsed(group.id)}
            >
              <div>
                <div className="text-lg font-bold text-slate-950 dark:text-white">
                  {group.title}
                </div>
                <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {group.description}
                </div>
              </div>
              <StatusBadge tone="slate">
                {isCollapsed ? "已折叠" : `${group.nodes.length} 节点`}
              </StatusBadge>
            </button>
            {!isCollapsed ? (
              <div className="mt-4 space-y-4">
                {group.nodes.map((node) =>
                  renderNodeCard(
                    node,
                    project.workflowNodes.findIndex(
                      (candidate) => candidate.id === node.id
                    )
                  )
                )}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
