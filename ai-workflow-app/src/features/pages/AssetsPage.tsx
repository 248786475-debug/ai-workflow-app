import {
  ActionButton,
  Card,
  EmptyPanel,
  StatusBadge
} from "../../components/dashboard-primitives";
import type { Project } from "../../lib/dashboard-data";
import { formatStorageSize } from "../../lib/utils";

export function AssetsPage({
  project,
  onOpenAssetModal
}: {
  project: Project | null;
  onOpenAssetModal: () => void;
}) {
  if (!project) {
    return <EmptyPanel title="当前未选择项目。" />;
  }

  const variables = [
    { label: "目标", value: project.brief.goal },
    { label: "受众", value: project.brief.audience },
    { label: "渠道", value: project.brief.channel },
    { label: "方向", value: project.brief.direction }
  ];

  return (
    <div className="animate-tab-in space-y-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,1fr)]">
        <Card
          title="素材库"
          subtitle="集中管理参考素材、需求说明和提示词辅助文件的本地元数据。"
          actions={<ActionButton onClick={onOpenAssetModal}>新增素材</ActionButton>}
        >
          <div className="grid gap-4 md:grid-cols-2">
            {project.assets.length ? (
              project.assets.map((asset) => (
                <div key={asset.id} className="sub-window rounded-[1.7rem] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="rounded-2xl bg-dashboard-100 px-3 py-2 text-xs font-black uppercase tracking-[0.22em] text-dashboard-900 dark:bg-dashboard-500/15 dark:text-dashboard-100">
                      {asset.type}
                    </div>
                    {asset.publicUrl ? (
                      <StatusBadge tone="emerald">已存本地</StatusBadge>
                    ) : (
                      <StatusBadge tone="slate">仅元数据</StatusBadge>
                    )}
                  </div>
                  <div className="mt-4 text-base font-bold text-slate-950 dark:text-white">
                    {asset.name}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {asset.note}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    {asset.sizeBytes ? <span>{formatStorageSize(asset.sizeBytes)}</span> : null}
                    {asset.mimeType ? <span>{asset.mimeType}</span> : null}
                  </div>
                  {asset.publicUrl ? (
                    <a
                      className="mt-4 inline-flex text-sm font-semibold text-dashboard-700 hover:text-dashboard-900 dark:text-dashboard-200 dark:hover:text-white"
                      href={asset.publicUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      打开本地文件
                    </a>
                  ) : null}
                </div>
              ))
            ) : (
              <EmptyPanel
                icon="⬆"
                title="这个项目还没有登记本地素材。"
                description="上传参考图、文档或脚本后，节点和浏览器任务单都可以直接复用这些素材。"
                actionLabel="新增素材"
                onAction={onOpenAssetModal}
              />
            )}
          </div>
        </Card>

        <Card title="标准化变量" subtitle="从需求和素材中提取、可供提示词复用的统一变量。">
          <div className="space-y-3">
            {variables.map((item) => (
              <div key={item.label} className="sub-window rounded-[1.55rem] p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                  {item.label}
                </div>
                <div className="mt-2 text-sm text-slate-900 dark:text-white">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
            上传的素材会通过内置 Node 服务写入本地 data/uploads 目录。
          </p>
        </Card>
      </div>
    </div>
  );
}
