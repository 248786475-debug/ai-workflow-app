import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent
} from "react";
import { ActionButton, StatusBadge } from "../../components/dashboard-primitives";
import {
  type Project,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodePosition
} from "../../lib/dashboard-data";
import { cn } from "../../lib/utils";
import { WorkflowCanvasMinimap } from "./WorkflowCanvasMinimap";
import type { WorkflowGroupDefinition } from "./workflow-groups";

const CANVAS_NODE_WIDTH = 248;
const CANVAS_NODE_HEIGHT = 126;

type WorkflowCanvasProps = {
  project: Project;
  selectedNodeId: string | null;
  runningNodeId?: string | null;
  pendingConnectionSourceId: string | null;
  groups: Array<
    WorkflowGroupDefinition & {
      nodes: WorkflowNode[];
    }
  >;
  collapsedGroupIds: string[];
  visibleNodeIds: string[];
  statusTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  labelForStatus: (status?: string) => string;
  canConnectTarget: (sourceId: string, targetId: string) => boolean;
  onSelectNode: (nodeId: string) => void;
  onNodePositionCommit: (nodeId: string, position: WorkflowNodePosition) => void;
  onOpenNodeContextMenu: (
    nodeId: string,
    position: { x: number; y: number }
  ) => void;
  onOpenEdgeContextMenu: (
    edgeId: string,
    position: { x: number; y: number }
  ) => void;
  onCompleteConnection: (sourceId: string, targetId: string) => void;
  onCancelConnection: () => void;
  onToggleGroupCollapsed: (groupId: string) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

function buildPositionMap(nodes: WorkflowNode[]) {
  return Object.fromEntries(
    nodes.map((node) => [
      node.id,
      {
        x: node.position?.x || 0,
        y: node.position?.y || 0
      }
    ])
  ) as Record<string, WorkflowNodePosition>;
}

function buildCanvasSize(positions: Record<string, WorkflowNodePosition>) {
  const values = Object.values(positions);
  const width = Math.max(
    1320,
    ...values.map((position) => position.x + CANVAS_NODE_WIDTH + 220)
  );
  const height = Math.max(
    620,
    ...values.map((position) => position.y + CANVAS_NODE_HEIGHT + 180)
  );
  return { width, height };
}

function buildEdgePath(
  source: WorkflowNodePosition,
  target: WorkflowNodePosition
) {
  const startX = source.x + CANVAS_NODE_WIDTH;
  const startY = source.y + CANVAS_NODE_HEIGHT / 2;
  const endX = target.x;
  const endY = target.y + CANVAS_NODE_HEIGHT / 2;
  const controlOffset = Math.max(120, Math.abs(endX - startX) / 2);

  return `M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`;
}

export function WorkflowCanvas({
  project,
  selectedNodeId,
  runningNodeId,
  pendingConnectionSourceId,
  groups,
  collapsedGroupIds,
  visibleNodeIds,
  statusTone,
  labelForStatus,
  canConnectTarget,
  onSelectNode,
  onNodePositionCommit,
  onOpenNodeContextMenu,
  onOpenEdgeContextMenu,
  onCompleteConnection,
  onCancelConnection,
  onToggleGroupCollapsed
}: WorkflowCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const movedRef = useRef(false);
  const [localPositions, setLocalPositions] = useState<Record<
    string,
    WorkflowNodePosition
  >>(() => buildPositionMap(project.workflowNodes));
  const [dragState, setDragState] = useState<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [viewportMetrics, setViewportMetrics] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0
  });

  useEffect(() => {
    setLocalPositions(buildPositionMap(project.workflowNodes));
  }, [project.workflowNodes]);

  const canvasSize = useMemo(
    () => buildCanvasSize(localPositions),
    [localPositions]
  );
  const visibleNodeIdSet = useMemo(
    () => new Set(visibleNodeIds),
    [visibleNodeIds]
  );
  const collapsedGroupIdSet = useMemo(
    () => new Set(collapsedGroupIds),
    [collapsedGroupIds]
  );

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }

    const syncViewportMetrics = () => {
      setViewportMetrics({
        left: viewport.scrollLeft,
        top: viewport.scrollTop,
        width: viewport.clientWidth,
        height: viewport.clientHeight
      });
    };

    syncViewportMetrics();
    viewport.addEventListener("scroll", syncViewportMetrics);
    window.addEventListener("resize", syncViewportMetrics);
    return () => {
      viewport.removeEventListener("scroll", syncViewportMetrics);
      window.removeEventListener("resize", syncViewportMetrics);
    };
  }, []);

  useEffect(() => {
    if (!dragState) {
      return;
    }

    const handleMouseMove = (event: MouseEvent) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }
      movedRef.current = true;
      setLocalPositions((current) => {
        const nextX = clamp(
          event.clientX - rect.left + viewportRef.current!.scrollLeft - dragState.offsetX,
          24,
          canvasSize.width - CANVAS_NODE_WIDTH - 24
        );
        const nextY = clamp(
          event.clientY - rect.top + viewportRef.current!.scrollTop - dragState.offsetY,
          24,
          canvasSize.height - CANVAS_NODE_HEIGHT - 24
        );
        return {
          ...current,
          [dragState.nodeId]: {
            x: nextX,
            y: nextY
          }
        };
      });
    };

    const handleMouseUp = () => {
      const finalPosition = localPositions[dragState.nodeId];
      if (movedRef.current && finalPosition) {
        onNodePositionCommit(dragState.nodeId, finalPosition);
      }
      movedRef.current = false;
      setDragState(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [canvasSize.height, canvasSize.width, dragState, localPositions, onNodePositionCommit]);

  const handleNodeMouseDown = (
    event: ReactMouseEvent<HTMLElement>,
    nodeId: string
  ) => {
    if (event.button !== 0) {
      return;
    }
    const rect = viewportRef.current?.getBoundingClientRect();
    const nodePosition = localPositions[nodeId];
    if (!rect || !nodePosition) {
      return;
    }
    movedRef.current = false;
    setDragState({
      nodeId,
      offsetX:
        event.clientX -
        rect.left +
        viewportRef.current!.scrollLeft -
        nodePosition.x,
      offsetY:
        event.clientY -
        rect.top +
        viewportRef.current!.scrollTop -
        nodePosition.y
    });
  };

  const handleNodeActivate = (node: WorkflowNode) => {
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }

    if (
      pendingConnectionSourceId &&
      pendingConnectionSourceId !== node.id &&
      canConnectTarget(pendingConnectionSourceId, node.id)
    ) {
      onCompleteConnection(pendingConnectionSourceId, node.id);
      return;
    }

    onSelectNode(node.id);
  };

  const edgesWithPath = useMemo(
    () =>
      project.workflowEdges
        .map((edge) => {
          const source = localPositions[edge.source];
          const target = localPositions[edge.target];
          if (
            !source ||
            !target ||
            !visibleNodeIdSet.has(edge.source) ||
            !visibleNodeIdSet.has(edge.target)
          ) {
            return null;
          }
          return {
            edge,
            path: buildEdgePath(source, target)
          };
        })
        .filter(
          (item): item is { edge: WorkflowEdge; path: string } => Boolean(item)
        ),
    [localPositions, project.workflowEdges, visibleNodeIdSet]
  );
  const groupOverlays = useMemo(
    () =>
      groups
        .map((group) => {
          const visibleNodes = group.nodes.filter((node) =>
            visibleNodeIdSet.has(node.id)
          );
          if (!visibleNodes.length) {
            return null;
          }
          const positions = visibleNodes
            .map((node) => ({
              node,
              position: localPositions[node.id]
            }))
            .filter(
              (
                item
              ): item is { node: WorkflowNode; position: WorkflowNodePosition } =>
                Boolean(item.position)
            );
          if (!positions.length) {
            return null;
          }

          const minX = Math.min(...positions.map((item) => item.position.x));
          const minY = Math.min(...positions.map((item) => item.position.y));
          const maxX = Math.max(
            ...positions.map((item) => item.position.x + CANVAS_NODE_WIDTH)
          );
          const maxY = Math.max(
            ...positions.map((item) => item.position.y + CANVAS_NODE_HEIGHT)
          );

          return {
            group,
            collapsed: collapsedGroupIdSet.has(group.id),
            x: Math.max(12, minX - 24),
            y: Math.max(12, minY - 64),
            width: maxX - minX + 48,
            height: maxY - minY + 92,
            collapsedX: Math.max(12, minX - 12),
            collapsedY: Math.max(12, minY - 52)
          };
        })
        .filter(
          (
            item
          ): item is {
            group: WorkflowGroupDefinition & { nodes: WorkflowNode[] };
            collapsed: boolean;
            x: number;
            y: number;
            width: number;
            height: number;
            collapsedX: number;
            collapsedY: number;
          } => Boolean(item)
        ),
    [collapsedGroupIdSet, groups, localPositions, visibleNodeIdSet]
  );
  const minimapNodes = useMemo(
    () =>
      project.workflowNodes
        .filter((node) => visibleNodeIdSet.has(node.id))
        .map((node) => ({
          id: node.id,
          position: localPositions[node.id] || { x: 0, y: 0 },
          selected: selectedNodeId === node.id,
          running: runningNodeId === node.id,
          disabled: node.enabled === false
        })),
    [localPositions, project.workflowNodes, runningNodeId, selectedNodeId, visibleNodeIdSet]
  );

  return (
    <div className="workflow-canvas-shell">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-hint">
          拖拽节点调整布局；右键节点或连线打开菜单；开始连线后点击目标节点即可完成新的依赖关系。
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pendingConnectionSourceId ? (
            <>
              <StatusBadge tone="sky">
                连线中：
                {project.workflowNodes.find(
                  (node) => node.id === pendingConnectionSourceId
                )?.title || pendingConnectionSourceId}
              </StatusBadge>
              <ActionButton size="sm" variant="ghost" onClick={onCancelConnection}>
                取消连线
              </ActionButton>
            </>
          ) : null}
        </div>
      </div>

      <div className="workflow-canvas-frame">
        <div
          ref={viewportRef}
          className="workflow-canvas-viewport"
          onClick={() => {
            if (pendingConnectionSourceId) {
              onCancelConnection();
            }
          }}
        >
          <div
            className="workflow-canvas-board"
            style={{ width: canvasSize.width, height: canvasSize.height }}
          >
          <svg
            className="workflow-canvas-svg"
            width={canvasSize.width}
            height={canvasSize.height}
          >
            <defs>
              <marker
                id="workflow-canvas-arrow"
                markerWidth="10"
                markerHeight="10"
                refX="8"
                refY="5"
                orient="auto"
              >
                <path d="M0,0 L10,5 L0,10 z" className="fill-dashboard-300" />
              </marker>
            </defs>
            {edgesWithPath.map(({ edge, path }) => (
              <g key={edge.id}>
                <path
                  d={path}
                  className="workflow-canvas-edge"
                  markerEnd="url(#workflow-canvas-arrow)"
                />
                <path
                  d={path}
                  className="workflow-canvas-edge-hit"
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onOpenEdgeContextMenu(edge.id, {
                      x: event.clientX,
                      y: event.clientY
                    });
                  }}
                />
              </g>
            ))}
          </svg>

            {groupOverlays.map((overlay) =>
              overlay.collapsed ? (
                <button
                  key={overlay.group.id}
                  type="button"
                  className={cn(
                    "workflow-canvas-group-collapsed",
                    overlay.group.colorClassName
                  )}
                  style={{
                    transform: `translate(${overlay.collapsedX}px, ${overlay.collapsedY}px)`
                  }}
                  onClick={() => onToggleGroupCollapsed(overlay.group.id)}
                >
                  <div className="text-sm font-bold text-slate-950 dark:text-white">
                    {overlay.group.title}
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    已折叠 {overlay.group.nodes.length} 个节点
                  </div>
                </button>
              ) : (
                <section
                  key={overlay.group.id}
                  className={cn(
                    "workflow-canvas-group",
                    overlay.group.colorClassName
                  )}
                  style={{
                    transform: `translate(${overlay.x}px, ${overlay.y}px)`,
                    width: overlay.width,
                    height: overlay.height
                  }}
                >
                  <div className="workflow-canvas-group-header">
                    <div>
                      <div className="text-sm font-bold text-slate-950 dark:text-white">
                        {overlay.group.title}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {overlay.group.description}
                      </div>
                    </div>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => onToggleGroupCollapsed(overlay.group.id)}
                    >
                      折叠
                    </ActionButton>
                  </div>
                </section>
              )
            )}

            {project.workflowNodes.map((node) => {
              if (!visibleNodeIdSet.has(node.id)) {
                return null;
              }
              const position = localPositions[node.id];
              const isSelected = selectedNodeId === node.id;
              const isRunning = runningNodeId === node.id;
              const isConnectSource = pendingConnectionSourceId === node.id;
              const isConnectTarget =
                pendingConnectionSourceId !== null &&
                pendingConnectionSourceId !== node.id &&
                canConnectTarget(pendingConnectionSourceId, node.id);

              if (!position) {
                return null;
              }

              return (
                <article
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  className={cn(
                    "workflow-canvas-node",
                    isSelected && "workflow-canvas-node-selected",
                    isRunning && "workflow-canvas-node-running",
                    node.enabled === false && "opacity-60",
                    isConnectSource && "workflow-canvas-node-linking",
                    isConnectTarget && "workflow-canvas-node-connectable"
                  )}
                  style={{
                    width: CANVAS_NODE_WIDTH,
                    transform: `translate(${position.x}px, ${position.y}px)`
                  }}
                  onClick={(event) => {
                    event.stopPropagation();
                    handleNodeActivate(node);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      handleNodeActivate(node);
                    }
                  }}
                  onMouseDown={(event) => handleNodeMouseDown(event, node.id)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onOpenNodeContextMenu(node.id, {
                      x: event.clientX,
                      y: event.clientY
                    });
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                        {node.type}
                      </div>
                      <div className="mt-2 line-clamp-2 text-base font-bold text-slate-950 dark:text-white">
                        {node.title}
                      </div>
                    </div>
                    <div className="workflow-canvas-handle" aria-hidden />
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {project.workflowStartNodeId === node.id ? (
                      <StatusBadge tone="sky">起点</StatusBadge>
                    ) : null}
                    <StatusBadge
                      tone={
                        node.enabled === false ? "slate" : statusTone(node.status)
                      }
                    >
                      {node.enabled === false ? "已停用" : labelForStatus(node.status)}
                    </StatusBadge>
                  </div>

                  <div className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {node.summary}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
        <WorkflowCanvasMinimap
          canvasWidth={canvasSize.width}
          canvasHeight={canvasSize.height}
          viewportLeft={viewportMetrics.left}
          viewportTop={viewportMetrics.top}
          viewportWidth={viewportMetrics.width}
          viewportHeight={viewportMetrics.height}
          nodes={minimapNodes}
          onJumpTo={(x, y) => {
            viewportRef.current?.scrollTo({
              left: x,
              top: y,
              behavior: "smooth"
            });
          }}
        />
      </div>
    </div>
  );
}
