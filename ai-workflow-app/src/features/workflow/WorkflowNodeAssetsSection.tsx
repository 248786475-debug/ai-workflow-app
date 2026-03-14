import {
  ActionButton,
  EmptyPanel,
  SectionPill
} from "../../components/dashboard-primitives";
import type {
  Asset,
  Project,
  WorkflowNode
} from "../../lib/dashboard-data";

export function WorkflowNodeAssetsSection({
  project,
  node,
  nodeSelectedAssets,
  nodeAssetCount,
  description,
  onOpenAssetUpload,
  onToggleAssetSelection
}: {
  project: Project;
  node: WorkflowNode;
  nodeSelectedAssets: Asset[];
  nodeAssetCount: number;
  description: string;
  onOpenAssetUpload: () => void;
  onToggleAssetSelection: (assetId: string) => void;
}) {
  return (
    <div className="workspace-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-bold text-slate-950 dark:text-white">
            节点参考文件
          </div>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </div>
        </div>
        <ActionButton size="sm" onClick={onOpenAssetUpload}>
          上传并绑定参考文件
        </ActionButton>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <SectionPill active>
          {nodeSelectedAssets.length
            ? `当前可用 ${nodeSelectedAssets.length} 个`
            : "当前无素材"}
        </SectionPill>
        <SectionPill>
          {nodeAssetCount
            ? "已单独选择节点素材"
            : "未单独选择，默认继承项目素材"}
        </SectionPill>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {project.assets.length ? (
          project.assets.map((asset) => {
            const checked = Boolean(node.assetIds?.includes(asset.id));
            return (
              <label
                key={asset.id}
                className="sub-window flex cursor-pointer items-start gap-3 rounded-[1.45rem] px-4 py-4"
              >
                <input
                  className="mt-1 h-4 w-4 accent-sky-500"
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleAssetSelection(asset.id)}
                />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {asset.name}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {asset.note}
                  </div>
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {asset.type}
                    {asset.mimeType ? ` · ${asset.mimeType}` : ""}
                  </div>
                </div>
              </label>
            );
          })
        ) : (
          <EmptyPanel title="项目里还没有素材，先上传参考文件。" />
        )}
      </div>
    </div>
  );
}
