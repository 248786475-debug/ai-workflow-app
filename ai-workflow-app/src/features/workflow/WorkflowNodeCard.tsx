import {
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useState
} from "react";
import {
  ActionButton,
  SearchableSelect,
  StatusBadge
} from "../../components/dashboard-primitives";
import type {
  Asset,
  Project,
  VideoSubmissionElements,
  WorkflowNode
} from "../../lib/dashboard-data";
import { cn } from "../../lib/utils";
import type { BrowserTarget, ModelCatalogItem } from "../../services/api";
import { WorkflowNodeAssetsSection } from "./WorkflowNodeAssetsSection";
import { WorkflowNodeEditorShell } from "./WorkflowNodeEditorShell";
import { WorkflowNodeManualCompletionSection } from "./WorkflowNodeManualCompletionSection";
import { WorkflowNodePrimaryPanels } from "./WorkflowNodePrimaryPanels";

type ConnectorOption = {
  id: string;
  label: string;
};

export type SearchableModelOption = {
  value: string;
  label: string;
  meta?: ReactNode;
  keywords?: string;
};

type WorkflowNodeCardProps = {
  index: number;
  project: Project;
  node: WorkflowNode;
  isSelected: boolean;
  isStartNode: boolean;
  nodeCanEditOutput: boolean;
  nodeConnectorOptions: ConnectorOption[];
  nodeModelOptions: ModelCatalogItem[];
  nodeSearchableModelOptions: SearchableModelOption[];
  nodeModelSelectionValue: string;
  nodeTargetOptions: BrowserTarget[];
  nodeBrowserTargetId: string;
  nodeBrowserTarget: BrowserTarget | null;
  nodeConfiguredBaseUrl: string;
  nodeModelMeta: ModelCatalogItem | null;
  nodeSelectedAssets: Asset[];
  nodeSubmissionElements: VideoSubmissionElements;
  nodeManualTaskText: string;
  nodeAssetCount: number;
  browserNodePrompt: string;
  onSelectNode: () => void;
  onDeleteNode: () => void;
  onOpenImageConnectorEditor?: () => void;
  onContextMenu?: (event: MouseEvent<HTMLElement>) => void;
  onConnectorChange: (connectorId: string) => void;
  onBrowserTargetChange: (targetId: string) => void;
  onCatalogModelChange: (value: string) => void;
  onManualModelChange: (value: string) => void;
  onSetStart: () => void;
  onRunFollowing: () => void;
  onRunSingle: () => void;
  onToggleEnabled: () => void;
  onOpenAssetUpload: () => void;
  onToggleAssetSelection: (assetId: string) => void;
  onCopyText: (value: string, successMessage: string) => void | Promise<void>;
  onPromptChange: (value: string) => void;
  onOutputChange: (value: string) => void;
  onOutputBlur: (value: string) => void;
  onSubmissionElementChange: (
    key: keyof VideoSubmissionElements,
    checked: boolean
  ) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onOpenOutputs: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  canResumeApproval: boolean;
  onResumeApproval: () => void;
  onCompleteManualNode: (payload: {
    summary: string;
    output: string;
    file?: File | null;
  }) => void | Promise<void>;
  onTestBrowserTarget: () => void;
  statusTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  labelForStatus: (status?: string) => string;
  browserTargetVerificationTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  browserTargetVerificationLabel: (
    status?: string,
    verificationMode?: string
  ) => string;
};

function FormField({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </span>
      {children}
    </label>
  );
}

export function WorkflowNodeCard({
  index,
  project,
  node,
  isSelected,
  isStartNode,
  nodeCanEditOutput,
  nodeConnectorOptions,
  nodeModelOptions,
  nodeSearchableModelOptions,
  nodeModelSelectionValue,
  nodeTargetOptions,
  nodeBrowserTargetId,
  nodeBrowserTarget,
  nodeConfiguredBaseUrl,
  nodeModelMeta,
  nodeSelectedAssets,
  nodeSubmissionElements,
  nodeManualTaskText,
  nodeAssetCount,
  browserNodePrompt,
  onSelectNode,
  onDeleteNode,
  onOpenImageConnectorEditor,
  onContextMenu,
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
  onCopyText,
  onPromptChange,
  onOutputChange,
  onOutputBlur,
  onSubmissionElementChange,
  onMoveUp,
  onMoveDown,
  onOpenOutputs,
  canMoveUp,
  canMoveDown,
  canResumeApproval,
  onResumeApproval,
  onCompleteManualNode,
  onTestBrowserTarget,
  statusTone,
  labelForStatus,
  browserTargetVerificationTone,
  browserTargetVerificationLabel
}: WorkflowNodeCardProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const isImageWorkflowNode =
    node.id === "reference_image_generation" ||
    node.id === "storyboard_image_generation";

  useEffect(() => {
    if (!isSelected) {
      setShowAdvanced(false);
    }
  }, [isSelected, node.id]);

  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button,select,input,textarea,a,label")) {
      return;
    }
    onSelectNode();
  };

  const nodeStateClassName =
    node.status === "running"
      ? "workflow-node-card-running"
      : node.status === "blocked" || node.status === "pending"
        ? "workflow-node-card-blocked"
        : node.status === "manual"
          ? "workflow-node-card-failed"
          : "";

  const outputText = useMemo(
    () => String(node.output || node.summary || "").trim(),
    [node.output, node.summary]
  );
  const promptText = useMemo(() => String(node.prompt || "").trim(), [node.prompt]);

  return (
    <article
      onClick={handleCardClick}
      onContextMenu={onContextMenu}
      className={cn(
        "workflow-node-card cursor-pointer p-5",
        node.enabled === false && "opacity-65",
        isSelected && "workflow-node-card-selected",
        nodeStateClassName
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-dashboard-200 bg-dashboard-100 text-sm font-black text-dashboard-900 dark:border-dashboard-500/30 dark:bg-dashboard-500/15 dark:text-dashboard-100">
            {index + 1}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
              {node.type}
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">
              {node.title}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {isStartNode ? (
                <StatusBadge tone="sky">流程起点</StatusBadge>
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
              <StatusBadge tone="slate">{node.provider}</StatusBadge>
              {node.connectorId === "browser" && nodeBrowserTarget ? (
                <StatusBadge tone="slate">{nodeBrowserTarget.name}</StatusBadge>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <ActionButton
            size="sm"
            variant={isSelected ? "blue" : "ghost"}
            onClick={onSelectNode}
          >
            {isSelected ? "正在编辑" : "展开编辑"}
          </ActionButton>
          {isImageWorkflowNode && onOpenImageConnectorEditor ? (
            <ActionButton
              size="sm"
              variant="ghost"
              onClick={onOpenImageConnectorEditor}
            >
              去配置图片连接器
            </ActionButton>
          ) : null}
          <ActionButton
            size="sm"
            variant="ghost"
            className="text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200"
            onClick={onDeleteNode}
          >
            删除
          </ActionButton>
        </div>
      </div>

      <div className="mt-4 text-sm leading-6 text-slate-700 dark:text-slate-300">
        {node.summary}
      </div>

      <WorkflowNodePrimaryPanels
        node={node}
        nodeConnectorOptions={nodeConnectorOptions}
        nodeModelOptions={nodeModelOptions}
        nodeSearchableModelOptions={nodeSearchableModelOptions}
        nodeModelSelectionValue={nodeModelSelectionValue}
        nodeTargetOptions={nodeTargetOptions}
        nodeBrowserTargetId={nodeBrowserTargetId}
        nodeBrowserTarget={nodeBrowserTarget}
        nodeAssetCount={nodeAssetCount}
        promptText={promptText}
        outputText={outputText}
        isSelected={isSelected}
        onSelectNode={onSelectNode}
        onConnectorChange={onConnectorChange}
        onBrowserTargetChange={onBrowserTargetChange}
        onCatalogModelChange={onCatalogModelChange}
        onManualModelChange={onManualModelChange}
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <ActionButton
          size="sm"
          variant="ghost"
          disabled={node.enabled === false}
          onClick={onSetStart}
        >
          设为起点
        </ActionButton>
        <ActionButton
          size="sm"
          variant="ghost"
          disabled={node.enabled === false}
          onClick={onRunFollowing}
        >
          从这里运行后续
        </ActionButton>
        {node.enabled !== false ? (
          <ActionButton size="sm" onClick={onRunSingle}>
            仅运行当前节点
          </ActionButton>
        ) : null}
        <ActionButton size="sm" variant="ghost" onClick={onToggleEnabled}>
          {node.enabled === false ? "启用" : "停用"}
        </ActionButton>
        {isSelected ? (
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={() => setShowAdvanced((current) => !current)}
          >
            {showAdvanced ? "收起高级配置" : "展开高级配置"}
          </ActionButton>
        ) : null}
      </div>

      {isSelected ? (
        <div className="mt-6 space-y-4 border-t border-slate-200/80 pt-5 dark:border-white/10">
          <WorkflowNodeEditorShell
            prompt={node.prompt}
            output={node.output}
            nodeCanEditOutput={nodeCanEditOutput}
            onCopyText={onCopyText}
            onPromptChange={onPromptChange}
            onOutputChange={onOutputChange}
            onOutputBlur={onOutputBlur}
          />

          {node.status === "manual" ? (
            <WorkflowNodeManualCompletionSection
              summary={node.summary}
              output={node.output}
              onSubmit={onCompleteManualNode}
            />
          ) : null}

          {showAdvanced ? (
            <>
              <div className="node-advanced-grid">
                <div className="workspace-card p-5">
                  <div className="card-section-title">高级运行设置</div>
                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {nodeConnectorOptions.length ? (
                      <FormField label="连接器">
                        <select
                          className="dashboard-input"
                          value={
                            node.connectorId || nodeConnectorOptions[0]?.id || ""
                          }
                          onChange={(event) =>
                            onConnectorChange(event.target.value)
                          }
                        >
                          {nodeConnectorOptions.map((option) => (
                            <option key={option.id} value={option.id}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    ) : null}

                    {node.connectorId === "browser" ? (
                      <FormField label="执行目标">
                        <select
                          className="dashboard-input"
                          value={nodeBrowserTargetId || ""}
                          onChange={(event) =>
                            onBrowserTargetChange(event.target.value)
                          }
                        >
                          {nodeTargetOptions.map((target) => (
                            <option key={target.id} value={target.id}>
                              {target.name}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    ) : node.connectorId === "openai" ||
                      node.connectorId === "gemini" ||
                      node.connectorId === "image" ? (
                      <FormField label="模型选择">
                        <div className="space-y-3">
                          <SearchableSelect
                            value={nodeModelSelectionValue}
                            options={nodeSearchableModelOptions}
                            placeholder="搜索模型 ID、厂商或分类"
                            onChange={onCatalogModelChange}
                          />
                          <input
                            className="dashboard-input"
                            value={node.model}
                            onChange={(event) =>
                              onManualModelChange(event.target.value)
                            }
                            placeholder="也可以手动填写模型 ID"
                          />
                        </div>
                      </FormField>
                    ) : null}
                  </div>

                  {isImageWorkflowNode && onOpenImageConnectorEditor ? (
                    <div className="mt-4 rounded-[1.4rem] border border-dashboard-200 bg-dashboard-50/70 p-4 text-sm leading-6 text-slate-700 dark:border-dashboard-500/30 dark:bg-dashboard-500/10 dark:text-slate-300">
                      图片生成节点支持单独的图片 API 配置。你可以在这里直接打开专用连接器，填写图片生成专用的 Base URL、API Key 和默认模型。
                      <div className="mt-3">
                        <ActionButton
                          size="sm"
                          variant="ghost"
                          onClick={onOpenImageConnectorEditor}
                        >
                          去配置图片连接器
                        </ActionButton>
                      </div>
                    </div>
                  ) : null}

                  {nodeModelMeta ? (
                    <div className="mt-4 rounded-[1.55rem] border border-slate-200 bg-slate-50/80 p-4 text-sm leading-6 text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-300">
                      <div>{nodeModelMeta.description}</div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {nodeModelMeta.latest ? (
                          <StatusBadge tone="emerald">最新</StatusBadge>
                        ) : null}
                        <StatusBadge tone="slate">
                          {nodeModelMeta.category || "模型"}
                        </StatusBadge>
                      </div>
                      {nodeConfiguredBaseUrl || nodeModelMeta.defaultBaseUrl ? (
                        <div className="mt-3">
                          当前 Base URL：
                          {nodeConfiguredBaseUrl || nodeModelMeta.defaultBaseUrl}
                        </div>
                      ) : null}
                      {nodeModelMeta.endpointLabel &&
                      nodeModelMeta.endpointValue ? (
                        <div className="mt-2">
                          {nodeModelMeta.endpointLabel}：
                          <a
                            className="ml-1 break-all text-dashboard-700 underline dark:text-dashboard-200"
                            href={nodeModelMeta.endpointValue}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {nodeModelMeta.endpointValue}
                          </a>
                        </div>
                      ) : null}
                      {nodeModelMeta.note ? (
                        <div className="mt-2 whitespace-pre-wrap">
                          {nodeModelMeta.note}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {node.connectorId === "browser" ? (
                  <div className="workspace-card p-5 text-sm leading-6 text-slate-700 dark:text-slate-300">
                    <div className="card-section-title">浏览器目标说明</div>
                    <div className="mt-3">
                      {nodeBrowserTarget?.description ||
                        "当前没有从后端加载到目标描述。"}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <StatusBadge
                        tone={browserTargetVerificationTone(
                          nodeBrowserTarget?.verificationState
                        )}
                      >
                        {browserTargetVerificationLabel(
                          nodeBrowserTarget?.verificationState,
                          nodeBrowserTarget?.verificationMode
                        )}
                      </StatusBadge>
                      {nodeBrowserTarget?.loginRequired ? (
                        <StatusBadge tone="amber">需登录</StatusBadge>
                      ) : null}
                      {nodeBrowserTarget?.manualFallback ? (
                        <StatusBadge tone="sky">可手动接管</StatusBadge>
                      ) : null}
                    </div>
                    {nodeBrowserTarget?.targetUrl ? (
                      <div className="mt-3 break-all">
                        入口：
                        <a
                          className="ml-1 text-dashboard-700 underline dark:text-dashboard-200"
                          href={nodeBrowserTarget.targetUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {nodeBrowserTarget.targetUrl}
                        </a>
                      </div>
                    ) : null}
                    {nodeBrowserTarget?.docsUrl ? (
                      <div className="mt-2 break-all">
                        文档：
                        <a
                          className="ml-1 text-dashboard-700 underline dark:text-dashboard-200"
                          href={nodeBrowserTarget.docsUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {nodeBrowserTarget.docsUrl}
                        </a>
                      </div>
                    ) : null}
                    {nodeBrowserTarget?.setupNotes?.length ? (
                      <div className="mt-3 whitespace-pre-wrap">
                        准备：{nodeBrowserTarget.setupNotes.join("\n")}
                      </div>
                    ) : null}
                    {nodeBrowserTarget?.manualFallback ? (
                      <div className="mt-4 rounded-[1.4rem] border border-dashboard-200 bg-dashboard-50/70 p-4 dark:border-dashboard-500/30 dark:bg-dashboard-500/10">
                        <div className="font-semibold text-slate-950 dark:text-white">
                          {nodeBrowserTarget.manualPortalName ||
                            nodeBrowserTarget.name ||
                            "目标网页端"}{" "}
                          手动接力
                        </div>
                        <div className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                          系统会优先尝试自动化执行；如果当前目标暂时不可用，会在这个节点保留一份手动任务单，你可以直接跳到网页端继续生成。
                        </div>
                        <div className="mt-3 flex flex-wrap gap-3">
                          {nodeBrowserTarget.targetUrl ? (
                            <ActionButton
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                window.open(
                                  nodeBrowserTarget.targetUrl,
                                  "_blank",
                                  "noopener,noreferrer"
                                )
                              }
                            >
                              打开网页端
                            </ActionButton>
                          ) : null}
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void onCopyText(
                                nodeManualTaskText,
                                "手动任务单已复制。"
                              )
                            }
                          >
                            复制任务单
                          </ActionButton>
                          <ActionButton
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void onCopyText(
                                browserNodePrompt,
                                node.id === "video_generation"
                                  ? "视频提示词已复制。"
                                  : "当前节点提示词已复制。"
                              )
                            }
                          >
                            复制当前提示词
                          </ActionButton>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <WorkflowNodeAssetsSection
                    project={project}
                    node={node}
                    nodeSelectedAssets={nodeSelectedAssets}
                    nodeAssetCount={nodeAssetCount}
                    description="每个节点都可以单独绑定参考文件；不选时默认使用项目素材库全部素材。"
                    onOpenAssetUpload={onOpenAssetUpload}
                    onToggleAssetSelection={onToggleAssetSelection}
                  />
                )}
              </div>

              {node.connectorId === "browser" ? (
                <WorkflowNodeAssetsSection
                  project={project}
                  node={node}
                  nodeSelectedAssets={nodeSelectedAssets}
                  nodeAssetCount={nodeAssetCount}
                  description="当前浏览器节点也支持单独绑定参考文件，上传后可直接带入手动任务单和网页执行。"
                  onOpenAssetUpload={onOpenAssetUpload}
                  onToggleAssetSelection={onToggleAssetSelection}
                />
              ) : null}

              {node.id === "video_generation" ? (
                <div className="workspace-card p-5">
                  <div className="text-base font-bold text-slate-950 dark:text-white">
                    视频生成提交元素
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    你可以决定视频生成时带哪些元素，支持只提交通用视频提示词，也支持把参考图、分镜图和分镜描述一起提交。
                  </div>
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {[
                      ["includeApprovedPrompt", "审核后提示词"],
                      ["includeVideoPrompt", "视频提示词"],
                      ["includeReferencePrompt", "参考图提示词"],
                      ["includeStoryboardText", "分镜 / 脚本描述"],
                      ["includeReferenceImage", "参考图结果"],
                      ["includeStoryboardImage", "分镜图结果"],
                      ["includeProjectAssets", "项目素材库"],
                      ["includeNodeAssets", "当前节点参考文件"]
                    ].map(([key, label]) => (
                      <label
                        key={key}
                        className="sub-window flex cursor-pointer items-center gap-3 rounded-[1.4rem] px-4 py-4"
                      >
                        <input
                          className="h-4 w-4 accent-sky-500"
                          type="checkbox"
                          checked={Boolean(
                            nodeSubmissionElements[
                              key as keyof VideoSubmissionElements
                            ]
                          )}
                          onChange={(event) =>
                            onSubmissionElementChange(
                              key as keyof VideoSubmissionElements,
                              event.target.checked
                            )
                          }
                        />
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {label}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="workspace-card p-5">
                <div className="card-section-title">高级操作</div>
                <div className="mt-4 flex flex-wrap gap-3">
                  <ActionButton
                    variant="ghost"
                    disabled={node.enabled === false}
                    onClick={onSetStart}
                  >
                    设为流程起点
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={onMoveUp}
                    disabled={!canMoveUp}
                  >
                    上移
                  </ActionButton>
                  <ActionButton
                    variant="ghost"
                    onClick={onMoveDown}
                    disabled={!canMoveDown}
                  >
                    下移
                  </ActionButton>
                  <ActionButton variant="ghost" onClick={onToggleEnabled}>
                    {node.enabled === false ? "重新启用" : "停用节点"}
                  </ActionButton>
                  <ActionButton variant="ghost" onClick={onOpenOutputs}>
                    查看产出
                  </ActionButton>
                  {canResumeApproval ? (
                    <ActionButton variant="ghost" onClick={onResumeApproval}>
                      继续审核
                    </ActionButton>
                  ) : null}
                  {node.connectorId === "browser" ? (
                    <ActionButton variant="emerald" onClick={onTestBrowserTarget}>
                      测试当前目标
                    </ActionButton>
                  ) : null}
                  {node.connectorId === "browser" &&
                  nodeBrowserTarget?.targetUrl ? (
                    <ActionButton
                      variant="ghost"
                      onClick={() =>
                        window.open(
                          nodeBrowserTarget.targetUrl,
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                    >
                      打开网页端
                    </ActionButton>
                  ) : null}
                  {node.connectorId === "browser" &&
                  nodeBrowserTarget?.manualFallback ? (
                    <ActionButton
                      variant="ghost"
                      onClick={() =>
                        void onCopyText(
                          nodeManualTaskText,
                          "手动任务单已复制。"
                        )
                      }
                    >
                      复制任务单
                    </ActionButton>
                  ) : null}
                </div>
              </div>
            </>
          ) : (
            <div className="workspace-card p-5">
              <div className="inline-hint">
                当前已聚焦核心编辑区。需要调整模型说明、参考文件、视频提交元素或节点顺序时，再展开高级配置。
              </div>
            </div>
          )}
        </div>
      ) : null}
    </article>
  );
}
