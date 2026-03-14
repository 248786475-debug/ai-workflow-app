import {
  ActionButton,
  Card,
  DefinitionList,
  EmptyPanel,
  MetricCard,
  StatusBadge
} from "../../components/dashboard-primitives";
import type { Project } from "../../lib/dashboard-data";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function OverviewPage({
  project,
  statusTone,
  labelForStatus,
  onEditProject,
  onOpenAssets,
  onRunWorkflow,
  onOpenWorkflow,
  onSelectWorkflowNode
}: {
  project: Project | null;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  onEditProject: () => void;
  onOpenAssets: () => void;
  onRunWorkflow: () => void;
  onOpenWorkflow: () => void;
  onSelectWorkflowNode: (nodeId: string) => void;
}) {
  if (!project) {
    return <EmptyPanel title="当前未选择项目。" />;
  }

  return (
    <div className="animate-tab-in space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="状态" value={labelForStatus(project.status)} />
        <MetricCard label="素材" value={project.assets.length} />
        <MetricCard label="提示词版本" value={project.promptVersions.length} />
        <MetricCard label="产出" value={project.outputs.length} />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card
          title="需求摘要"
          subtitle="当前项目的核心方向和目标。"
          actions={
            <ActionButton size="sm" variant="ghost" onClick={onEditProject}>
              编辑需求
            </ActionButton>
          }
        >
          <DefinitionList
            items={[
              { label: "目标", value: project.brief.goal },
              { label: "受众", value: project.brief.audience },
              { label: "渠道", value: project.brief.channel },
              { label: "方向", value: project.brief.direction }
            ]}
          />
        </Card>

        <Card
          title="参考文件"
          subtitle="已经映射到当前流程中的本地素材。"
          actions={
            <ActionButton size="sm" variant="ghost" onClick={onOpenAssets}>
              管理素材
            </ActionButton>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {project.assets.length ? (
              project.assets.slice(0, 4).map((asset) => (
                <div key={asset.id} className="sub-window rounded-[1.55rem] p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.22em] text-dashboard-700 dark:text-dashboard-200">
                    {asset.type}
                  </div>
                  <div className="mt-2 font-semibold text-slate-950 dark:text-white">
                    {asset.name}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {asset.note}
                  </div>
                </div>
              ))
            ) : (
              <EmptyPanel title="还没有添加素材。" />
            )}
          </div>
        </Card>
      </div>

      <Card
        title="流程快照"
        subtitle="主生产链路上各节点的当前状态。"
        actions={
          <>
            <ActionButton size="sm" variant="ghost" onClick={onRunWorkflow}>
              运行起点后续
            </ActionButton>
            <ActionButton size="sm" onClick={onOpenWorkflow}>
              打开流程
            </ActionButton>
          </>
        }
      >
        <div className="grid gap-4 lg:grid-cols-3 xl:grid-cols-4">
          {project.workflowNodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectWorkflowNode(node.id)}
              className="sub-window rounded-[1.7rem] p-4 text-left transition hover:-translate-y-0.5"
            >
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                {node.type}
              </div>
              <div className="mt-2 font-bold text-slate-950 dark:text-white">
                {node.title}
              </div>
              <div className="mt-3">
                <StatusBadge
                  tone={node.enabled === false ? "slate" : statusTone(node.status)}
                >
                  {node.enabled === false ? "已停用" : labelForStatus(node.status)}
                </StatusBadge>
              </div>
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="提示词版本" subtitle="跟踪每个可复用提示词资产的修订次数。">
          <div className="space-y-3">
            {project.promptVersions.length ? (
              project.promptVersions.map((item) => (
                <div
                  key={item.name}
                  className="sub-window flex items-center justify-between gap-3 rounded-[1.55rem] p-4"
                >
                  <div>
                    <div className="font-semibold text-slate-950 dark:text-white">
                      {item.name}
                    </div>
                    <div className="text-sm text-slate-500 dark:text-slate-400">
                      {item.note}
                    </div>
                  </div>
                  <StatusBadge tone="slate">v{item.version}</StatusBadge>
                </div>
              ))
            ) : (
              <EmptyPanel title="首次运行后会显示提示词版本。" />
            )}
          </div>
        </Card>

        <Card title="最近动态" subtitle="为后续继续工作保留必要上下文。">
          <div className="space-y-3">
            {project.recentActivity.length ? (
              project.recentActivity.map((item, index) => (
                <div
                  key={`${item.time}-${index}`}
                  className="sub-window rounded-[1.55rem] p-4"
                >
                  <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                    {item.time}
                  </div>
                  <div className="mt-2 font-semibold text-slate-950 dark:text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {item.note}
                  </div>
                </div>
              ))
            ) : (
              <EmptyPanel title="还没有记录任何动态。" />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
