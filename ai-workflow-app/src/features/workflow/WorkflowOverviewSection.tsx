import {
  ActionButton,
  Card,
  MetricCard,
  StatusBadge
} from "../../components/dashboard-primitives";
import type { Project, WorkflowNode } from "../../lib/dashboard-data";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function WorkflowOverviewSection({
  project,
  currentStartNode,
  selectedNode,
  runningNodeId,
  currentBrowserTargetName,
  currentBrowserTargetId,
  statusTone,
  labelForStatus,
  onOpenAssetsPage,
  onOpenTemplateSave,
  onRunWorkflow,
  onSelectNode
}: {
  project: Project;
  currentStartNode: WorkflowNode | null;
  selectedNode: WorkflowNode;
  runningNodeId: string | null;
  currentBrowserTargetName: string;
  currentBrowserTargetId: string;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  onOpenAssetsPage: () => void;
  onOpenTemplateSave: () => void;
  onRunWorkflow: () => void;
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_repeat(3,minmax(0,0.75fr))]">
      <Card
        className="xl:col-span-2"
        title="流程概览"
        subtitle="先确认主链路，再决定从哪个节点开始运行。下面的阶段图会同步显示起点、当前节点和状态。"
        actions={
          <>
            <ActionButton variant="ghost" onClick={onOpenAssetsPage}>
              管理素材
            </ActionButton>
            <ActionButton variant="ghost" onClick={onOpenTemplateSave}>
              保存为模板
            </ActionButton>
            <ActionButton onClick={onRunWorkflow}>运行起点后续</ActionButton>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="card-section-title">流程路径</div>
            <div className="workflow-stage-map mt-3">
              {project.workflowNodes.map((node, index) => {
                const isCurrentNode =
                  runningNodeId === node.id || selectedNode.id === node.id;
                return (
                  <div key={node.id} className="flex items-start gap-3">
                    <button
                      type="button"
                      className={[
                        "workflow-stage-card",
                        currentStartNode?.id === node.id
                          ? "workflow-stage-card-start"
                          : "",
                        isCurrentNode ? "workflow-stage-card-active" : ""
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => onSelectNode(node.id)}
                    >
                      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                        {node.type}
                      </div>
                      <div className="mt-2 font-bold text-slate-950 dark:text-white">
                        {node.title}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {currentStartNode?.id === node.id ? (
                          <StatusBadge tone="sky">起点</StatusBadge>
                        ) : null}
                        <StatusBadge
                          tone={
                            node.enabled === false ? "slate" : statusTone(node.status)
                          }
                        >
                          {node.enabled === false
                            ? "已停用"
                            : labelForStatus(node.status)}
                        </StatusBadge>
                      </div>
                    </button>
                    {index < project.workflowNodes.length - 1 ? (
                      <div className="workflow-stage-arrow" aria-hidden>
                        →
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="sub-window rounded-[1.6rem] p-5">
            <div className="text-sm font-semibold text-slate-950 dark:text-white">
              项目目标
            </div>
            <div className="mt-2 text-sm leading-7 text-slate-700 dark:text-slate-300">
              {project.brief.goal}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ["受众", project.brief.audience],
              ["渠道", project.brief.channel],
              ["方向", project.brief.direction]
            ].map(([label, value]) => (
              <div key={label} className="sub-window rounded-[1.4rem] p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                  {label}
                </div>
                <div className="mt-2 text-sm text-slate-900 dark:text-white">
                  {value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <MetricCard
        label="当前起点"
        value={currentStartNode?.title || "未设置"}
        meta="可从任意节点改成新起点"
      />
      <MetricCard
        label="素材数量"
        value={project.assets.length}
        meta="参考文件会被节点和浏览器任务单复用"
      />
      <MetricCard
        label="浏览器目标"
        value={currentBrowserTargetName || currentBrowserTargetId || "未设置"}
        meta="视频节点默认目标，图片节点可单独切换"
      />
    </div>
  );
}
