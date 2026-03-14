import {
  type FormEvent,
  startTransition,
  useDeferredValue,
  useEffect,
  useRef,
  useState
} from "react";
import {
  addActivity,
  addLog,
  applyNodeConnectorPreset,
  buildApprovalDraft,
  bumpPromptVersion,
  createDefaultState,
  createOutputArtifact,
  deepClone,
  deriveConnectorsForProject,
  ensureVideoSubmissionElements,
  ensureState,
  findLatestOutput,
  formatDateTime,
  formatTime,
  getConnectorById,
  getCurrentProject,
  getNodeConnectorOptions,
  getProjectById,
  GLOBAL_NAV,
  LEVEL_LABELS,
  markOutputPreferred,
  OUTPUT_FILTER_LABELS,
  PROJECT_PAGES,
  resolveWorkflowEdgeId,
  resolveWorkflowStartNodeId,
  resolveNodeAssets,
  recoverInterruptedState,
  STATUS_LABELS,
  STORAGE_KEY,
  syncAllProjects,
  type ApprovalFormModal,
  type Asset,
  type Brief,
  type OutputArtifact,
  type PageId,
  type PersistedState,
  type Project,
  type ProjectFormModal,
  type RunRecord,
  type RuntimeStatus,
  type TemplateDefinition,
  type ThemeMode,
  type WorkflowNode,
  type WorkflowNodePosition
} from "./lib/dashboard-data";
import { ToastStack } from "./components/dashboard-primitives";
import {
  createBrowserTargetApi,
  deleteBrowserTargetApi,
  detectConnectorModelsApi,
  fetchBrowserTargetDetail,
  fetchBrowserTargets,
  fetchConnectorRuntime,
  fetchModelCatalog,
  fetchRuntimeConfig,
  resetState as resetServerState,
  saveRuntimeConfig,
  saveState as persistStateToServer,
  testConnectorApi,
  updateBrowserTargetApi,
  uploadAssetFile,
  type BrowserTarget,
  type ConnectorProfileConfig,
  type ConnectorProfileEditorState,
  type ConnectorRuntimePayload,
  type ModelCatalogItem,
  type RuntimeConfigPayload
} from "./services/api";
import { ConnectorProfileModal } from "./features/connectors/ConnectorProfileModal";
import { CommandPalette } from "./features/command-palette/CommandPalette";
import { buildCommandPaletteItems } from "./features/command-palette/buildCommandPaletteItems";
import { AppChrome } from "./features/layout/AppChrome";
import {
  ApprovalDialog,
  AssetFormDialog,
  BrowserTargetEditorDialog,
  ProjectFormDialog,
  TemplateFormDialog,
  type BrowserTargetEditorState
} from "./features/modals/AppModals";
import { AppPageRouter } from "./features/pages/AppPageRouter";
import {
  createConnectorProfileEditorState,
  defaultProfileForConnector,
  prepareConnectorProfileForSave,
  resolveConnectorApiStyle
} from "./features/connectors/connector-profile";
import {
  applyProjectFormToState,
  deleteProjectFromState,
  duplicateProjectInState,
  openCreateProjectModal,
  openProjectWorkflowPage
} from "./features/projects/project-actions";
import {
  syncEditableNodeOutputInProject,
  wouldCreateWorkflowCycle
} from "./features/workflow/workflow-logic";
import { useWorkflowExecution } from "./features/workflow/useWorkflowExecution";

const PROJECT_PAGE_SET = new Set(PROJECT_PAGES.map((item) => item.id));
const PRIMARY_PROJECT_PAGES = PROJECT_PAGES.filter(
  (item) => item.id !== "overview"
);
const TEXT_WORKFLOW_NODE_IDS = [
  "reference_prompt_generation",
  "script_storyboard_generation",
  "video_prompt_generation"
] as const;
const IMAGE_WORKFLOW_NODE_IDS = [
  "reference_image_generation",
  "storyboard_image_generation"
] as const;

type ToastItem = {
  id: string;
  tone: "info" | "warn";
  message: string;
};

function upsertRuntimeConfigProfile(
  runtimeConfig: RuntimeConfigPayload,
  nextProfile: ConnectorProfileConfig | ConnectorProfileEditorState
): RuntimeConfigPayload {
  const nextProfiles = runtimeConfig.profiles.some(
    (item) => item.connectorId === nextProfile.connectorId
  )
    ? runtimeConfig.profiles.map((item) =>
        item.connectorId === nextProfile.connectorId
          ? { ...item, ...nextProfile, apiStyle: nextProfile.apiStyle }
          : item
      )
    : [
        ...runtimeConfig.profiles,
        {
          ...defaultProfileForConnector(nextProfile.connectorId),
          ...nextProfile,
          apiStyle: nextProfile.apiStyle
        }
      ];

  return {
    ...runtimeConfig,
    profiles: nextProfiles
  };
}

function createBrowserTargetTemplate(id = "new-browser-target") {
  return {
    id,
    name: "新的浏览器目标",
    provider: "自定义浏览器工具",
    category: "浏览器工具",
    description: "请填入真实站点 URL、选择器和结果抓取方式。",
    docsUrl: "",
    isTemplate: false,
    loginRequired: true,
    tags: ["custom", "browser"],
    browserType: "chromium",
    model: "",
    manualFallback: false,
    manualPortalName: "",
    manualSteps: [] as string[],
    setupNotes: ["首次运行前请先登录目标站点，并在设置页执行一次健康检查。"],
    targetUrl: "",
    verificationState: "estimated",
    promptTemplate: "{{prompt}}",
    launchOptions: {
      headless: false,
      channel: "chrome",
      userDataDir: "./.playwright-profile"
    },
    selectors: {
      ready: ["textarea", "[role='textbox']", "[contenteditable='true']"],
      promptInput: ["textarea", "[role='textbox']", "[contenteditable='true']"],
      uploadInput: ["input[type='file']"],
      submitButton: ["button[type='submit']"],
      resultDownloadLink: ["a[download]"],
      resultImage: ["img"],
      resultVideo: ["video"],
      statusText: ["[role='status']", "[aria-live='polite']"]
    },
    timings: {
      defaultTimeoutMs: 45000,
      navigationTimeoutMs: 45000,
      readyTimeoutMs: 45000,
      resultTimeoutMs: 720000
    },
    result: {
      timeoutMs: 720000,
      fileName: "output.mp4",
      mimeType: "video/mp4",
      downloadAttribute: "href",
      imageAttribute: "src",
      videoAttribute: "src"
    }
  };
}

function resolveBrowserTargetNodeIds(target: BrowserTarget) {
  const category = String(target.category || "");
  const tags = new Set(
    (target.tags || []).map((item) => String(item).toLowerCase())
  );
  const nodeIds = new Set<string>();

  if (
    category.includes("图像") ||
    category.includes("多模态") ||
    tags.has("image") ||
    tags.has("nano-banana") ||
    tags.has("multimodal")
  ) {
    nodeIds.add("reference_image_generation");
    nodeIds.add("storyboard_image_generation");
  }

  if (category.includes("视频") || tags.has("video") || tags.has("seedance")) {
    nodeIds.add("video_generation");
  }

  return nodeIds.size ? Array.from(nodeIds) : ["video_generation"];
}

function getBrowserTargetsForNode(nodeId: string, targets: BrowserTarget[]) {
  const filtered = targets.filter((target) =>
    resolveBrowserTargetNodeIds(target).includes(nodeId)
  );
  return filtered.length ? filtered : targets;
}

function browserTargetToModelCatalogItem(
  target: BrowserTarget
): ModelCatalogItem {
  const resolvedModel = target.model || target.name;
  const verificationLabel = browserTargetVerificationLabel(
    target.verificationState,
    target.verificationMode
  );
  const noteParts = [
    target.loginRequired ? "需要已登录浏览器会话。" : "",
    verificationLabel ? `校验状态：${verificationLabel}。` : "",
    target.manualFallback
      ? `支持降级到${target.manualPortalName || target.name}手动执行。`
      : "",
    target.docsUrl ? `文档：${target.docsUrl}` : "",
    target.setupNotes?.length ? `准备：${target.setupNotes.join("\n")}` : ""
  ].filter(Boolean);

  return {
    id: `browser-target:${target.id}`,
    label: target.name,
    providerId: "browser",
    connectorId: "browser",
    category: target.category || "浏览器工具",
    latest: false,
    nodeIds: resolveBrowserTargetNodeIds(target),
    description: target.description,
    apiStyle: "browser-target",
    browserTargetId: target.id,
    endpointLabel: "目标入口",
    endpointValue: target.targetUrl || "",
    modelId: resolvedModel,
    note: noteParts.join("\n")
  };
}

function buildDetectedModelCatalog(
  profiles: ConnectorProfileConfig[]
): ModelCatalogItem[] {
  const inferNodeIdsForDetectedModel = (
    profile: ConnectorProfileConfig,
    modelId: string
  ) => {
    if (profile.connectorId === "image") {
      return [...IMAGE_WORKFLOW_NODE_IDS];
    }
    const normalized = String(modelId || "").trim().toLowerCase();
    const imageHints = [
      "image",
      "imagen",
      "nano-banana",
      "dall-e",
      "seedream",
      "flux",
      "midjourney",
      "t2i"
    ];
    if (imageHints.some((hint) => normalized.includes(hint))) {
      return [...IMAGE_WORKFLOW_NODE_IDS];
    }
    return [...TEXT_WORKFLOW_NODE_IDS];
  };

  return profiles.flatMap((profile) =>
    (profile.detectedModels || []).map((modelId) => ({
      id: modelId,
      label: modelId,
      providerId:
        profile.connectorId === "image"
          ? profile.productType === "official_gemini" ||
            profile.apiStyle === "gemini-generate-content"
            ? "gemini"
            : "openai"
          : profile.connectorId,
      connectorId: profile.connectorId,
      category:
        profile.detectionSource === "remote"
          ? profile.productType === "third_party_api"
            ? "网关检测"
            : "已检测"
          : profile.detectionSource === "probe"
            ? "探针验证"
            : "目录推荐",
      latest: false,
      description:
        profile.detectionSource === "remote"
          ? `从 ${profile.name} 当前 Base URL 自动检测到的可用模型。`
          : profile.detectionSource === "probe"
            ? `当前网关未开放模型列表，这些模型是通过真实执行探针验证可用的。`
            : `当前未能从 ${profile.name} 的 Base URL 直接读取模型列表，以下是内置模型目录中的推荐项。`,
      defaultBaseUrl: profile.baseUrl,
      apiStyle: profile.apiStyle,
      nodeIds: inferNodeIdsForDetectedModel(profile, modelId),
      note:
        profile.detectionSource === "remote"
          ? `来源：${profile.name} 的模型自动检测。`
          : profile.detectionSource === "probe"
            ? `来源：真实执行探针验证。`
            : `来源：内置模型目录推荐，并非当前网关实测结果。`
    }))
  );
}

function mergeModelCatalogItems(items: ModelCatalogItem[]) {
  const catalog = new Map<string, ModelCatalogItem>();
  items.forEach((item) => {
    const key = `${item.connectorId}:${item.id}`;
    if (!catalog.has(key)) {
      catalog.set(key, item);
      return;
    }

    const current = catalog.get(key);
    if (!current) {
      return;
    }

    catalog.set(key, {
      ...item,
      latest: current.latest || item.latest,
      note: current.note || item.note,
      description: current.description || item.description,
      defaultBaseUrl: current.defaultBaseUrl || item.defaultBaseUrl
    });
  });

  return Array.from(catalog.values());
}

function statusTone(status?: string) {
  if (
    status === "healthy" ||
    status === "complete" ||
    status === "completed" ||
    status === "active"
  ) {
    return "emerald" as const;
  }
  if (status === "cancelled") {
    return "slate" as const;
  }
  if (
    status === "warning" ||
    status === "pending" ||
    status === "manual" ||
    status === "waiting-approval" ||
    status === "waiting-manual" ||
    status === "needs-fix"
  ) {
    return "amber" as const;
  }
  if (status === "blocked" || status === "failed") {
    return "rose" as const;
  }
  if (status === "running") {
    return "sky" as const;
  }
  return "slate" as const;
}

function labelForStatus(status?: string) {
  return status ? STATUS_LABELS[status] || status : "未知";
}

function labelForLevel(level?: string) {
  return level ? LEVEL_LABELS[level] || level : "信息";
}

function outputTypeLabel(type?: string) {
  return type ? OUTPUT_FILTER_LABELS[type] || type : "未知";
}

function backendStatusLabel(status: RuntimeStatus) {
  if (status === "ready") {
    return "后端已连接";
  }
  if (status === "loading") {
    return "后端加载中";
  }
  return "后端离线";
}

function toneForBackendStatus(status: RuntimeStatus) {
  if (status === "ready") {
    return "emerald" as const;
  }
  if (status === "loading") {
    return "sky" as const;
  }
  return "amber" as const;
}

function browserTargetVerificationLabel(
  verificationState?: string,
  verificationMode?: string
) {
  if (verificationState === "verified") {
    if (verificationMode === "automatic") {
      return "已验证·自动";
    }
    if (verificationMode === "assisted") {
      return "已验证·半自动";
    }
    return "已验证·手动";
  }
  if (verificationState === "template") {
    return "模板";
  }
  return "待校验";
}

function browserTargetVerificationTone(verificationState?: string) {
  if (verificationState === "verified") {
    return "emerald" as const;
  }
  if (verificationState === "template") {
    return "slate" as const;
  }
  return "amber" as const;
}

function looksLikeImage(mimeType?: string | null, publicUrl?: string | null) {
  if (
    String(mimeType || "")
      .toLowerCase()
      .startsWith("image/")
  ) {
    return true;
  }
  return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(String(publicUrl || ""));
}

function inferOutputTypeFromArtifact(
  mimeType?: string | null,
  publicUrl?: string | null
): OutputArtifact["type"] {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized.startsWith("image/")) {
    return "image";
  }
  if (normalized.startsWith("video/")) {
    return "video";
  }
  if (normalized.startsWith("text/")) {
    return "text";
  }
  if (looksLikeImage(mimeType, publicUrl)) {
    return "image";
  }
  if (/\.(m4v|mov|mp4|webm)$/i.test(String(publicUrl || ""))) {
    return "video";
  }
  return normalized ? "file" : "text";
}

function describeOutputReference(
  output: OutputArtifact | null,
  fallback: string
) {
  return output?.publicUrl || output?.storedPath || output?.summary || fallback;
}

function joinTextBlocks(sections: Array<string | null | undefined>) {
  return sections
    .map((section) => String(section || "").trim())
    .filter(Boolean)
    .join("\n\n");
}

function buildAssetLines(assets: Asset[]) {
  if (!assets.length) {
    return ["暂无参考文件。"];
  }
  return assets.map((asset, index) => {
    const location = asset.storedPath || asset.publicUrl || "";
    return location
      ? `${index + 1}. ${asset.name} -> ${location}`
      : `${index + 1}. ${asset.name}`;
  });
}

function dedupeAssets(groups: Asset[][]) {
  const seen = new Set<string>();
  const merged: Asset[] = [];
  groups.forEach((group) => {
    group.forEach((asset) => {
      const key = String(
        asset.id || asset.publicUrl || asset.storedPath || asset.name || ""
      ).trim();
      if (!key || seen.has(key)) {
        return;
      }
      seen.add(key);
      merged.push(asset);
    });
  });
  return merged;
}

function nodeRequirementBlock(node: WorkflowNode, label: string) {
  const value = String(node.prompt || "").trim();
  return value ? `${label}：\n${value}` : "";
}

function buildBrowserNodePrompt(project: Project, node?: WorkflowNode | null) {
  if (!node) {
    return "暂无当前节点。";
  }
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const approvedPrompt =
    findLatestOutput(project, "review_and_edit")?.content || "";
  const videoPrompt =
    findLatestOutput(project, "video_prompt_generation")?.content || "";
  const referenceImage = describeOutputReference(
    findLatestOutput(project, "reference_image_generation"),
    "暂无参考图结果。"
  );
  const storyboardImage = describeOutputReference(
    findLatestOutput(project, "storyboard_image_generation"),
    "暂无分镜图结果。"
  );
  const nodeAssets = resolveNodeAssets(project, node);
  const assetText = nodeAssets.length
    ? `参考文件：\n${buildAssetLines(nodeAssets).join("\n")}`
    : "";

  if (node.id === "reference_image_generation") {
    return joinTextBlocks([
      referencePrompt || "暂无参考图提示词，请先完成上游节点。",
      nodeRequirementBlock(node, "参考图补充要求"),
      assetText
    ]);
  }

  if (node.id === "storyboard_image_generation") {
    return joinTextBlocks([
      storyboard || "暂无分镜描述，请先完成上游节点。",
      `参考图结果：\n${referenceImage}`,
      nodeRequirementBlock(node, "分镜图补充要求"),
      assetText
    ]);
  }

  if (node.id === "video_generation") {
    const submission = ensureVideoSubmissionElements(node.submissionElements);
    const selectedAssets = dedupeAssets([
      submission.includeProjectAssets ? project.assets : [],
      submission.includeNodeAssets ? nodeAssets : []
    ]);

    return (
      joinTextBlocks([
        submission.includeApprovedPrompt && approvedPrompt
          ? `审核后提示词：\n${approvedPrompt}`
          : "",
        submission.includeVideoPrompt && videoPrompt
          ? `视频提示词：\n${videoPrompt}`
          : "",
        submission.includeReferencePrompt && referencePrompt
          ? `参考图提示词：\n${referencePrompt}`
          : "",
        submission.includeStoryboardText && storyboard
          ? `分镜 / 脚本描述：\n${storyboard}`
          : "",
        submission.includeReferenceImage
          ? `参考图结果：\n${referenceImage}`
          : "",
        submission.includeStoryboardImage
          ? `分镜图结果：\n${storyboardImage}`
          : "",
        nodeRequirementBlock(node, "视频生成补充要求"),
        selectedAssets.length
          ? `补充参考文件：\n${buildAssetLines(selectedAssets).join("\n")}`
          : ""
      ]) ||
      videoPrompt ||
      approvedPrompt ||
      "暂无可用视频提示词，请先完成上游节点。"
    );
  }

  return (
    joinTextBlocks([
      node.output || "",
      nodeRequirementBlock(node, "补充要求"),
      assetText
    ]) || "暂无当前节点提示词。"
  );
}

function buildBrowserManualTask(
  project: Project,
  node: WorkflowNode,
  target?: BrowserTarget | null
) {
  const nodeAssets = resolveNodeAssets(project, node);
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const referenceImage = describeOutputReference(
    findLatestOutput(project, "reference_image_generation"),
    "暂无参考图结果。"
  );
  const storyboardImage = describeOutputReference(
    findLatestOutput(project, "storyboard_image_generation"),
    "暂无分镜图结果。"
  );
  const currentPrompt = buildBrowserNodePrompt(project, node);
  const portalName = target?.manualPortalName || target?.name || "目标网页端";
  const steps = target?.manualSteps?.length
    ? target.manualSteps
    : [
        `打开 ${portalName} 并确认已登录。`,
        "粘贴下方任务提示词。",
        "按需上传参考素材并提交任务。",
        "生成完成后下载结果文件。"
      ];
  const assetLines = buildAssetLines(nodeAssets);

  if (node.id === "reference_image_generation") {
    return [
      `目标：${portalName}`,
      target?.targetUrl ? `入口：${target.targetUrl}` : "",
      "",
      "建议步骤：",
      ...steps.map((step, index) => `${index + 1}. ${step}`),
      "",
      "参考图生成提示词：",
      currentPrompt,
      "",
      "素材清单：",
      ...assetLines
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (node.id === "storyboard_image_generation") {
    return [
      `目标：${portalName}`,
      target?.targetUrl ? `入口：${target.targetUrl}` : "",
      "",
      "建议步骤：",
      ...steps.map((step, index) => `${index + 1}. ${step}`),
      "",
      "分镜图生成提示词：",
      currentPrompt,
      "",
      "参考图结果：",
      referenceImage,
      "",
      "素材清单：",
      ...assetLines
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `目标：${portalName}`,
    target?.targetUrl ? `入口：${target.targetUrl}` : "",
    "",
    "建议步骤：",
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    "",
    "视频提示词：",
    currentPrompt,
    "",
    "参考图提示词：",
    referencePrompt || "暂无",
    "",
    "参考图结果：",
    referenceImage,
    "",
    "分镜描述：",
    storyboard || "暂无",
    "",
    "分镜图结果：",
    storyboardImage,
    "",
    "素材清单：",
    ...assetLines
  ]
    .filter(Boolean)
    .join("\n");
}

function looksLikeVideo(mimeType?: string | null, publicUrl?: string | null) {
  if (
    String(mimeType || "")
      .toLowerCase()
      .startsWith("video/")
  ) {
    return true;
  }
  return /\.(m4v|mov|mp4|webm)$/i.test(String(publicUrl || ""));
}

function getCurrentOutputs(project: Project | null) {
  return project?.outputs || [];
}

function getCurrentLogs(project: Project | null) {
  return project?.logs || [];
}

function getNodeTitle(project: Project | null, nodeId?: string | null) {
  return (
    project?.workflowNodes.find((node) => node.id === nodeId)?.title ||
    nodeId ||
    "无"
  );
}

function getSelectedRun(state: PersistedState) {
  return (
    state.data.runs.find((run) => run.id === state.ui.selectedRunId) || null
  );
}

function getSelectedConnector(state: PersistedState) {
  return (
    state.data.connectors.find(
      (connector) => connector.id === state.ui.selectedConnectorId
    ) || null
  );
}

function getVisibleOutputs(state: PersistedState, project: Project | null) {
  const outputs = getCurrentOutputs(project);
  if (state.ui.outputFilter === "all") {
    return outputs;
  }
  return outputs.filter((output) => output.type === state.ui.outputFilter);
}

function getVisibleLogs(state: PersistedState, project: Project | null) {
  const logs = getCurrentLogs(project);
  if (state.ui.logFilter === "all") {
    return logs;
  }
  return logs.filter((log) => log.level === state.ui.logFilter);
}

function getLatestRunOutput(
  project: Project | null,
  runId: string,
  nodeId?: string | null
) {
  if (!project) {
    return null;
  }

  const outputs = project.outputs.slice().reverse();

  return (
    outputs.find(
      (output) =>
        output.run === runId && (!nodeId || output.node === nodeId)
    ) ||
    outputs.find((output) => output.node === nodeId) ||
    null
  );
}

function useEventCallback<T extends (...args: any[]) => any>(callback: T): T {
  const callbackRef = useRef(callback);
  const stableRef = useRef<T | null>(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  if (stableRef.current === null) {
    stableRef.current = ((...args: Parameters<T>) =>
      callbackRef.current(...args)) as T;
  }

  return stableRef.current;
}

function loadLocalState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return ensureState(createDefaultState());
    }

    const parsed = JSON.parse(raw);
    const next = ensureState(parsed);
    recoverInterruptedState(next);
    return next;
  } catch {
    return ensureState(createDefaultState());
  }
}

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

function applyConnectorRuntime(
  connector: NonNullable<ReturnType<typeof getSelectedConnector>>,
  runtime: ConnectorRuntimePayload
) {
  connector.status = runtime.status as any;
  connector.keyState = runtime.keyState;
  connector.summary = runtime.summary;
  connector.detail = runtime.detail;
  connector.diagnostics = Array.isArray(runtime.diagnostics)
    ? runtime.diagnostics.slice(0, 6)
    : connector.diagnostics;
  connector.executionMode = runtime.executionMode;
  connector.requiredEnv = runtime.requiredEnv;
}

function applyTheme(themeMode: ThemeMode) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const resolved =
    themeMode === "system" ? (media.matches ? "dark" : "light") : themeMode;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.style.colorScheme = resolved;
}

function isEditableTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  if (!element) {
    return false;
  }
  return Boolean(
    element.closest(
      "input,textarea,select,[contenteditable='true'],[contenteditable=''],[role='textbox']"
    )
  );
}

function App() {
  const [appState, setAppState] = useState<PersistedState>(() =>
    loadLocalState()
  );
  const [backendStatus, setBackendStatus] = useState<RuntimeStatus>("loading");
  const [browserTargets, setBrowserTargets] = useState<BrowserTarget[]>([]);
  const [modelCatalog, setModelCatalog] = useState<ModelCatalogItem[]>([]);
  const [browserTargetEditor, setBrowserTargetEditor] =
    useState<BrowserTargetEditorState | null>(null);
  const [browserTargetEditorError, setBrowserTargetEditorError] =
    useState<string>("");
  const [browserTargetEditorLoading, setBrowserTargetEditorLoading] =
    useState(false);
  const [connectorProfileEditor, setConnectorProfileEditor] =
    useState<ConnectorProfileEditorState | null>(null);
  const [connectorProfileEditorError, setConnectorProfileEditorError] =
    useState("");
  const [connectorProfileEditorLoading, setConnectorProfileEditorLoading] =
    useState(false);
  const [runtimeConfig, setRuntimeConfig] =
    useState<RuntimeConfigPayload | null>(null);
  const [runtimeConfigError, setRuntimeConfigError] = useState<string>("");
  const [runtimeConfigSaving, setRuntimeConfigSaving] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const appStateRef = useRef(appState);
  const backendStatusRef = useRef<RuntimeStatus>(backendStatus);
  const persistTimerRef = useRef<number | null>(null);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const connectorTimersRef = useRef<Map<string, number>>(new Map());

  const project = getCurrentProject(appState);
  const visibleOutputs = useDeferredValue(getVisibleOutputs(appState, project));
  const visibleLogs = useDeferredValue(getVisibleLogs(appState, project));
  const selectedOutput =
    visibleOutputs.find(
      (output) => output.id === appState.ui.selectedOutputId
    ) ||
    visibleOutputs[0] ||
    null;
  const compareOutput =
    project?.outputs.find(
      (output) => output.id === appState.ui.compareOutputId
    ) || null;
  const selectedConnector = getSelectedConnector(appState);
  const selectedRun = getSelectedRun(appState);
  const projectFormModal =
    appState.ui.modal?.type === "project-form" ? appState.ui.modal : null;
  const connectorProfileModal =
    appState.ui.modal?.type === "connector-profile-form"
      ? appState.ui.modal
      : null;
  const editingProject =
    projectFormModal?.mode === "edit"
      ? getProjectById(appState, projectFormModal.projectId)
      : null;
  const resolvedBrowserTargets =
    browserTargets.length > 0
      ? browserTargets
      : [
          {
            id: appState.data.settings.defaultBrowserTargetId,
            name: appState.data.settings.defaultBrowserTargetId,
            provider: "浏览器目标",
            description: "后端当前未返回预设描述，已显示默认目标占位。",
            category: "默认",
            docsUrl: "",
            loginRequired: false,
            model: appState.data.settings.defaultBrowserTargetId,
            available: true,
            selectors: [],
            setupNotes: [],
            tags: [],
            targetUrl: "",
            manualFallback: false,
            manualPortalName: "",
            manualSteps: [],
            verificationState: "estimated"
          }
        ];
  const currentBrowserTargetId =
    project?.browserTargetId || appState.data.settings.defaultBrowserTargetId;
  const currentBrowserTarget =
    resolvedBrowserTargets.find(
      (target) => target.id === currentBrowserTargetId
    ) || null;
  const detectedModelCatalog = runtimeConfig
    ? buildDetectedModelCatalog(runtimeConfig.profiles)
    : [];
  const unifiedModelCatalog = mergeModelCatalogItems([
    ...modelCatalog,
    ...detectedModelCatalog,
    ...resolvedBrowserTargets
      .filter((target) => target.available)
      .map(browserTargetToModelCatalogItem)
  ]);
  const resolveDefaultModelForConnector = (
    nodeId: string,
    connectorId: "openai" | "gemini" | "image"
  ) => {
    const profile =
      runtimeConfig?.profiles.find(
        (item) => item.connectorId === connectorId
      ) || defaultProfileForConnector(connectorId);
    const matchingOptions = unifiedModelCatalog.filter(
      (item) =>
        item.connectorId === connectorId &&
        item.nodeIds.includes(nodeId) &&
        (connectorId !== "image" || item.providerId === imageCatalogProviderId)
    );
    const preferredOption =
      matchingOptions.find(
        (item) =>
          item.id === profile.model || item.modelId === profile.model
      ) ||
      matchingOptions.find((item) => item.latest) ||
      matchingOptions[0];
    const detectedModel =
      profile.detectedModels?.find((modelId) =>
        matchingOptions.some(
          (item) => item.id === modelId || item.modelId === modelId
        )
      ) || "";

    const defaultFallback = IMAGE_WORKFLOW_NODE_IDS.includes(
      nodeId as (typeof IMAGE_WORKFLOW_NODE_IDS)[number]
    )
      ? connectorId === "image"
        ? imageCatalogProviderId === "gemini"
          ? "gemini-3-pro-image-preview"
          : "gpt-image-1.5"
        : connectorId === "openai"
          ? "gpt-image-1.5"
          : "gemini-3-pro-image-preview"
      : connectorId === "openai"
        ? "gpt-5.2"
        : "gemini-3.1-pro-preview";

    return (
      preferredOption?.modelId ||
      preferredOption?.id ||
      profile.model ||
      detectedModel ||
      defaultFallback
    );
  };
  const getModelOptionsForNode = (node: WorkflowNode) =>
    unifiedModelCatalog.filter(
      (item) =>
        item.connectorId === node.connectorId &&
        item.nodeIds.includes(node.id) &&
        (node.connectorId !== "image" ||
          item.providerId === imageCatalogProviderId)
    );
  const buildSearchableModelOptions = (
    node: WorkflowNode,
    options: ModelCatalogItem[]
  ) => {
    const mapped = options.map((option) => ({
      value: option.id,
      label: option.modelId || option.label,
      meta: `${option.label}${option.category ? ` · ${option.category}` : ""}`,
      keywords: [
        option.id,
        option.label,
        option.modelId,
        option.category,
        option.description,
        option.note
      ]
        .filter(Boolean)
        .join("\n")
    }));

    if (node.model && !mapped.some((option) => option.value === node.model)) {
      mapped.unshift({
        value: node.model,
        label: node.model,
        meta: "当前手动填写",
        keywords: node.model
      });
    }

    return mapped;
  };
  const getModelSelectionValueForNode = (
    node: WorkflowNode,
    options: ModelCatalogItem[]
  ) => {
    if (node.connectorId === "browser") {
      return (
        options.find(
          (item) =>
            item.browserTargetId ===
            (node.browserTargetId || currentBrowserTargetId)
        )?.id || "__custom__"
      );
    }
    return options.some((item) => item.id === node.model)
      ? node.model
      : node.model || "__custom__";
  };
  const currentStartNode =
    project?.workflowNodes.find(
      (node) => node.id === project.workflowStartNodeId
    ) ||
    project?.workflowNodes.find((node) => node.enabled !== false) ||
    null;
  const openaiProfile =
    runtimeConfig?.profiles.find((item) => item.connectorId === "openai") ||
    defaultProfileForConnector("openai");
  const geminiProfile =
    runtimeConfig?.profiles.find((item) => item.connectorId === "gemini") ||
    defaultProfileForConnector("gemini");
  const imageProfile =
    runtimeConfig?.profiles.find((item) => item.connectorId === "image") ||
    defaultProfileForConnector("image");
  const imageCatalogProviderId =
    imageProfile.productType === "official_gemini" ||
    imageProfile.apiStyle === "gemini-generate-content"
      ? "gemini"
      : "openai";
  const connectorBaseUrls = {
    openai: openaiProfile.baseUrl,
    gemini: geminiProfile.baseUrl,
    image: imageProfile.baseUrl
  };
  const connectorApiStyles = {
    openai: openaiProfile.apiStyle,
    gemini: geminiProfile.apiStyle,
    image: imageProfile.apiStyle
  };
  const selectedConnectorModelOptions = selectedConnector
    ? unifiedModelCatalog.filter(
        (item) =>
          item.connectorId === selectedConnector.id &&
          (selectedConnector.id !== "image" ||
            item.providerId === imageCatalogProviderId)
      )
    : [];
  useEffect(() => {
    appStateRef.current = appState;
  }, [appState]);

  useEffect(() => {
    backendStatusRef.current = backendStatus;
  }, [backendStatus]);

  useEffect(() => {
    applyTheme(appState.data.settings.themeMode);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => {
      if (appStateRef.current.data.settings.themeMode === "system") {
        applyTheme("system");
      }
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [appState.data.settings.themeMode]);

  const pushToast = useEventCallback(
    (message: string, tone: "info" | "warn" = "info") => {
      const id = `toast-${Math.random().toString(36).slice(2, 9)}`;
      setToasts((prev) => [...prev, { id, tone, message }]);
      const timerId = window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
        toastTimersRef.current.delete(id);
      }, 3200);
      toastTimersRef.current.set(id, timerId);
    }
  );

  const copyTextToClipboard = useEventCallback(
    async (text: string, successMessage: string) => {
      const value = String(text || "").trim();
      if (!value) {
        pushToast("当前没有可复制的内容。", "warn");
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        pushToast(successMessage);
      } catch {
        pushToast("复制失败，请检查浏览器剪贴板权限。", "warn");
      }
    }
  );

  const syncAndStore = useEventCallback((next: PersistedState) => {
    const ensured = ensureState(next, { preserveModal: true });
    syncAllProjects(ensured);
    appStateRef.current = ensured;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ensured));

    if (persistTimerRef.current) {
      window.clearTimeout(persistTimerRef.current);
    }

    if (backendStatusRef.current === "ready") {
      persistTimerRef.current = window.setTimeout(async () => {
        try {
          await persistStateToServer(ensured);
        } catch {
          setBackendStatus("offline");
          pushToast("后端同步失败，当前改为仅浏览器缓存。", "warn");
        }
      }, 300);
    }

    startTransition(() => {
      setAppState(ensured);
    });
  });

  const syncConnectorRuntime = useEventCallback(async () => {
    try {
      const runtimeConnectors = await fetchConnectorRuntime();
      mutateState((draft) => {
        runtimeConnectors.forEach((runtimeConnector) => {
          const connector = getConnectorById(draft, runtimeConnector.id);
          if (connector) {
            applyConnectorRuntime(connector, runtimeConnector);
          }
        });
      });
    } catch {
      // 保持本地种子状态即可，不阻断页面启动。
    }
  });

  const syncBrowserTargets = useEventCallback(async () => {
    try {
      const result = await fetchBrowserTargets();
      setBrowserTargets(result.targets);
      mutateState((draft) => {
        const targetMap = new Map(
          result.targets.map((target) => [target.id, target])
        );
        const fallbackDefault =
          result.defaultTargetId ||
          result.targets[0]?.id ||
          draft.data.settings.defaultBrowserTargetId;
        const hasCurrentDefault = result.targets.some(
          (target) => target.id === draft.data.settings.defaultBrowserTargetId
        );
        if (!hasCurrentDefault && fallbackDefault) {
          draft.data.settings.defaultBrowserTargetId = fallbackDefault;
        }
        draft.data.projects.forEach((projectDraft) => {
          if (!projectDraft.browserTargetId) {
            projectDraft.browserTargetId =
              draft.data.settings.defaultBrowserTargetId;
          }
          projectDraft.workflowNodes.forEach((nodeDraft) => {
            if (nodeDraft.connectorId !== "browser") {
              return;
            }
            const nodeTargets = getBrowserTargetsForNode(
              nodeDraft.id,
              result.targets
            );
            const nodeTargetIds = new Set(
              nodeTargets.map((target) => target.id)
            );
            const nodeFallbackTargetId =
              nodeTargets[0]?.id ||
              (nodeDraft.id === "video_generation"
                ? projectDraft.browserTargetId
                : draft.data.settings.defaultBrowserTargetId);
            const resolvedTargetId =
              nodeDraft.browserTargetId &&
              nodeTargetIds.has(nodeDraft.browserTargetId)
                ? nodeDraft.browserTargetId
                : nodeFallbackTargetId;
            const resolvedTarget = resolvedTargetId
              ? targetMap.get(resolvedTargetId)
              : null;
            if (resolvedTargetId) {
              nodeDraft.browserTargetId = resolvedTargetId;
            }
            if (resolvedTarget) {
              nodeDraft.model = resolvedTarget.model || resolvedTarget.name;
            }
          });
        });
      });
    } catch {
      // 浏览器目标预设不可用时，保留本地回退选项。
    }
  });

  const syncRuntimeConfig = useEventCallback(async () => {
    try {
      const config = await fetchRuntimeConfig();
      setRuntimeConfig(config);
      setRuntimeConfigError("");
    } catch (error) {
      setRuntimeConfigError(
        error instanceof Error ? error.message : "读取连接器参数失败。"
      );
    }
  });

  const syncModelCatalog = useEventCallback(async () => {
    try {
      setModelCatalog(await fetchModelCatalog());
    } catch {
      // 模型库不可用时保留当前节点已有模型值，不阻断页面。
    }
  });

  const mutateState = useEventCallback(
    (recipe: (draft: PersistedState) => void) => {
      const draft = ensureState(deepClone(appStateRef.current), {
        preserveModal: true
      });
      recipe(draft);
      syncAndStore(draft);
    }
  );

  const clearConnectorTimers = useEventCallback(() => {
    connectorTimersRef.current.forEach((timerId) =>
      window.clearTimeout(timerId)
    );
    connectorTimersRef.current.clear();
  });

  const resetNodesFrom = useEventCallback(
    (targetProject: Project, queue: string[]) => {
      const queueIds = new Set(queue);
      targetProject.workflowNodes.forEach((node) => {
        if (!queueIds.has(node.id)) {
          return;
        }
        if (node.enabled === false) {
          node.status = "idle";
          node.summary = `已停用“${node.title}”，运行时会跳过。`;
          node.output = "该节点当前处于停用状态。";
          return;
        }
        node.status = "idle";
        node.summary = `已准备重新执行“${node.title}”。`;
        node.output = "本次重跑尚未生成新结果。";
      });
    }
  );

  const {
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
  } = useWorkflowExecution({
    appStateRef,
    browserTargets,
    mutateState,
    pushToast,
    resetNodesFrom
  });
  const isCurrentProjectExecuting =
    executionSnapshot?.projectId === project?.id;
  const activeRun =
    appState.data.runs.find((run) => run.id === executionSnapshot?.runId) || null;

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const response = await fetch("/api/state");
        if (cancelled) {
          return;
        }

        if (response.ok) {
          const payload = ensureState(await response.json());
          recoverInterruptedState(payload);
          appStateRef.current = payload;
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
          startTransition(() => setAppState(payload));
          setBackendStatus("ready");
          void syncConnectorRuntime();
          void syncBrowserTargets();
          void syncRuntimeConfig();
          void syncModelCatalog();
          return;
        }

        if (response.status === 404) {
          setBackendStatus("ready");
          try {
            await persistStateToServer(appStateRef.current);
          } catch {
            setBackendStatus("offline");
          }
          void syncConnectorRuntime();
          void syncBrowserTargets();
          void syncRuntimeConfig();
          void syncModelCatalog();
          return;
        }

        setBackendStatus("offline");
        pushToast("后端状态接口响应异常，当前改用浏览器缓存。", "warn");
      } catch {
        if (!cancelled) {
          setBackendStatus("offline");
          pushToast("后端存储不可用，当前仅使用浏览器缓存。", "warn");
        }
      }
    }

    void initialize();

    const toastTimers = toastTimersRef.current;

    return () => {
      cancelled = true;
      clearExecutionTimers();
      clearConnectorTimers();
      if (persistTimerRef.current) {
        window.clearTimeout(persistTimerRef.current);
      }
      toastTimers.forEach((timerId) => window.clearTimeout(timerId));
    };
  }, [
    clearConnectorTimers,
    clearExecutionTimers,
    pushToast,
    syncBrowserTargets,
    syncConnectorRuntime,
    syncModelCatalog,
    syncRuntimeConfig
  ]);

  const approveCurrentDraft = useEventCallback((content: string) => {
    const modal = appStateRef.current.ui.modal as ApprovalFormModal | null;
    if (!modal || modal.type !== "approval-form") {
      return;
    }

    mutateState((draft) => {
      const projectDraft = getProjectById(draft, modal.projectId);
      const runDraft = draft.data.runs.find((item) => item.id === modal.runId);
      const nodeDraft = projectDraft?.workflowNodes.find(
        (item) => item.id === modal.nodeId
      );
      const stepDraft = runDraft?.steps.find(
        (item) => item.nodeId === modal.nodeId
      );
      if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
        return;
      }

      const version = bumpPromptVersion(
        projectDraft,
        "审核通过提示词包",
        "最新人工审核通过版本。"
      );
      const outputArtifact = createOutputArtifact({
        title: `审核通过提示词包 v${version}`,
        type: "text",
        node: modal.nodeId,
        run: modal.runId,
        createdAt: formatDateTime(),
        provider: "人工审核",
        model: "内联编辑器",
        preferred: true,
        summary: "人工确认通过的提示词包。",
        content
      });

      projectDraft.outputs.unshift(outputArtifact);
      markOutputPreferred(projectDraft, outputArtifact.id);
      nodeDraft.status = "complete";
      nodeDraft.summary = "审核节点已完成。";
      nodeDraft.output = content;
      stepDraft.status = "completed";
      stepDraft.note = "人工审核已通过。";
      runDraft.status = "running";
      runDraft.summary = "审核已完成，继续执行后续节点。";
      draft.ui.selectedOutputId = outputArtifact.id;
      draft.ui.modal = null;
      addLog(projectDraft, "info", "审核节点已完成，审核通过提示词包已保存。");
      addActivity(projectDraft, "审核已完成", "人工已确认通过合并提示词包。");
    });

    continueExecution();
  });

  const rejectCurrentDraft = useEventCallback(() => {
    const modal = appStateRef.current.ui.modal as ApprovalFormModal | null;
    if (!modal || modal.type !== "approval-form") {
      return;
    }

    mutateState((draft) => {
      const projectDraft = getProjectById(draft, modal.projectId);
      const runDraft = draft.data.runs.find((item) => item.id === modal.runId);
      const nodeDraft = projectDraft?.workflowNodes.find(
        (item) => item.id === modal.nodeId
      );
      const stepDraft = runDraft?.steps.find(
        (item) => item.nodeId === modal.nodeId
      );
      if (!projectDraft || !runDraft || !nodeDraft || !stepDraft) {
        return;
      }

      nodeDraft.status = "blocked";
      nodeDraft.summary = "审核未通过，需要修改后重试。";
      stepDraft.status = "failed";
      stepDraft.note = "人工审核退回了当前草稿。";
      runDraft.status = "failed";
      runDraft.summary = "人工审核未通过，流程已停止。";
      draft.ui.modal = null;
      addLog(projectDraft, "warn", "人工审核退回了当前草稿，流程已停止。");
      addActivity(projectDraft, "审核未通过", "需要先修改提示词包后才能继续。");
    });

    resetExecution();
    pushToast("审核未通过，流程已停止并等待修改。", "warn");
  });

  const testConnector = useEventCallback(
    (connectorId: string, targetId?: string | null) => {
      if (connectorTimersRef.current.has(connectorId)) {
        return;
      }

      const resolvedTargetId =
        connectorId === "browser"
          ? targetId ||
            getCurrentProject(appStateRef.current)?.browserTargetId ||
            appStateRef.current.data.settings.defaultBrowserTargetId
          : undefined;

      connectorTimersRef.current.set(connectorId, -1);
      mutateState((draft) => {
        const connector = getConnectorById(draft, connectorId);
        if (!connector) {
          return;
        }
        connector.status = "running";
        connector.diagnostics.unshift(`${formatTime()} 正在执行健康检查...`);
        connector.diagnostics = connector.diagnostics.slice(0, 6);
      });

      void (async () => {
        try {
          const runtimeConnector = await testConnectorApi(
            connectorId,
            resolvedTargetId
          );
          mutateState((draft) => {
            const connector = getConnectorById(draft, connectorId);
            if (!connector) {
              return;
            }
            applyConnectorRuntime(connector, runtimeConnector);
            connector.lastTest = formatDateTime();
          });
          pushToast(
            `${getConnectorById(appStateRef.current, connectorId)?.name || "连接器"} 测试成功${resolvedTargetId ? `（${resolvedTargetId}）` : ""}。`
          );
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "连接器测试失败";
          mutateState((draft) => {
            const connector = getConnectorById(draft, connectorId);
            if (!connector) {
              return;
            }
            connector.status = "warning";
            connector.lastTest = formatDateTime();
            connector.diagnostics.unshift(
              `${formatTime()} 健康检查失败：${message}`
            );
            connector.diagnostics = connector.diagnostics.slice(0, 6);
          });
          pushToast(message, "warn");
        } finally {
          connectorTimersRef.current.delete(connectorId);
        }
      })();
    }
  );

  const resetDemoDataAction = useEventCallback(async () => {
    clearExecutionTimers();
    clearConnectorTimers();
    resetExecution();
    try {
      await resetServerState();
    } catch {
      pushToast("重置服务端状态失败，但已恢复浏览器默认状态。", "warn");
    }

    const resetState = ensureState(createDefaultState());
    appStateRef.current = resetState;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resetState));
    startTransition(() => setAppState(resetState));
    setToasts([]);
    if (backendStatusRef.current !== "offline") {
      setBackendStatus("ready");
    }
  });

  const updateProjectBrowserTarget = useEventCallback(
    (projectId: string, targetId: string) => {
      const target = resolvedBrowserTargets.find(
        (item) => item.id === targetId
      );
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        if (!projectDraft) {
          return;
        }
        projectDraft.browserTargetId = targetId;
        const videoNode = projectDraft.workflowNodes.find(
          (node) => node.id === "video_generation"
        );
        if (videoNode && target) {
          videoNode.browserTargetId = targetId;
          videoNode.model = target.model || target.name;
          videoNode.summary = `已切换到 ${target.name} 浏览器目标。`;
        }
        addLog(
          projectDraft,
          "info",
          `浏览器目标已切换到 ${target?.name || targetId}。`
        );
        addActivity(
          projectDraft,
          "浏览器目标已更新",
          target ? `${target.name} 已设为当前视频生成目标。` : targetId
        );
      });
    }
  );

  const updateProjectWorkflowStart = useEventCallback(
    (projectId: string, nodeId: string) => {
      const currentProject = getProjectById(appStateRef.current, projectId);
      const currentNode = currentProject?.workflowNodes.find(
        (node) => node.id === nodeId
      );
      if (!currentProject || !currentNode) {
        return;
      }
      if (currentNode.enabled === false) {
        pushToast("停用节点不能设为流程起点。", "warn");
        return;
      }

      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        const nodeDraft = projectDraft?.workflowNodes.find(
          (node) => node.id === nodeId
        );
        if (!projectDraft || !nodeDraft) {
          return;
        }
        projectDraft.workflowStartNodeId = nodeId;
        draft.ui.selectedNodeId = nodeId;
        addLog(projectDraft, "info", `流程起点已改为“${nodeDraft.title}”。`);
        addActivity(projectDraft, "流程起点已更新", nodeDraft.title);
      });
    }
  );

  const updateWorkflowNodeConfig = useEventCallback(
    (
      projectId: string,
      nodeId: string,
      recipe: (node: WorkflowNode, project: Project) => void,
      options?: { announce?: boolean; activityNote?: string }
    ) => {
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        const nodeDraft = projectDraft?.workflowNodes.find(
          (node) => node.id === nodeId
        );
        if (!projectDraft || !nodeDraft) {
          return;
        }

        recipe(nodeDraft, projectDraft);
        projectDraft.workflowStartNodeId = resolveWorkflowStartNodeId(
          projectDraft.workflowNodes,
          projectDraft.workflowStartNodeId
        );
        if (options?.announce) {
          addLog(projectDraft, "info", `节点“${nodeDraft.title}”配置已更新。`);
          addActivity(
            projectDraft,
            "节点配置已更新",
            options.activityNote || nodeDraft.title
          );
        }
      });
    }
  );

  const updateWorkflowNodeConnector = useEventCallback(
    (projectId: string, nodeId: string, connectorId: string) => {
      updateWorkflowNodeConfig(
        projectId,
        nodeId,
        (node, projectDraft) => {
          const previousModel = node.model;
          node.model = "";
          node.browserTargetId =
            connectorId === "browser"
              ? node.browserTargetId ||
                (node.id === "video_generation"
                  ? projectDraft.browserTargetId
                  : "nano-banana-pro")
              : null;
          applyNodeConnectorPreset(
            node,
            connectorId,
            projectDraft.browserTargetId || null
          );
          if (
            connectorId === "openai" ||
            connectorId === "gemini" ||
            connectorId === "image"
          ) {
            const defaultModel = resolveDefaultModelForConnector(
              node.id,
              connectorId as "openai" | "gemini" | "image"
            );
            const canReusePreviousModel = unifiedModelCatalog.some(
              (item) =>
                item.connectorId === connectorId &&
                item.nodeIds.includes(node.id) &&
                (item.id === previousModel || item.modelId === previousModel) &&
                (connectorId !== "image" ||
                  item.providerId === imageCatalogProviderId)
            );
            if (previousModel && previousModel !== node.model) {
              node.model =
                connectorId === "openai" &&
                previousModel.toLowerCase().includes("gpt")
                  ? previousModel
                  : connectorId === "gemini" &&
                      previousModel.toLowerCase().includes("gemini")
                    ? previousModel
                    : connectorId === "image" && canReusePreviousModel
                      ? previousModel
                    : defaultModel;
            } else {
              node.model = defaultModel;
            }
          }
          node.summary = `当前节点已切换到 ${node.provider}。`;
        },
        { announce: true, activityNote: connectorId }
      );
    }
  );

  const updateWorkflowNodeModelFromCatalog = useEventCallback(
    (projectId: string, nodeId: string, catalogId: string) => {
      const currentProject = getProjectById(appStateRef.current, projectId);
      const currentNode = currentProject?.workflowNodes.find(
        (node) => node.id === nodeId
      );
      if (!currentProject || !currentNode) {
        return;
      }

      const nodeModelOptions = getModelOptionsForNode(currentNode);
      const nextModel = nodeModelOptions.find((item) => item.id === catalogId);
      if (!nextModel) {
        return;
      }

      updateWorkflowNodeConfig(
        projectId,
        nodeId,
        (node) => {
          if (node.connectorId === "browser" && nextModel.browserTargetId) {
            const target = resolvedBrowserTargets.find(
              (item) => item.id === nextModel.browserTargetId
            );
            node.browserTargetId = nextModel.browserTargetId;
            node.model =
              nextModel.modelId ||
              target?.model ||
              target?.name ||
              nextModel.label;
            node.summary = `当前节点已切换到 ${target?.name || nextModel.label}。`;
            return;
          }

          node.model = nextModel.modelId || nextModel.id;
          node.summary = `当前节点已切换到 ${nextModel.label}。`;
        },
        {
          announce: true,
          activityNote: `模型已切换到 ${nextModel.modelId || nextModel.label}`
        }
      );
    }
  );

  const updateWorkflowNodeBrowserTarget = useEventCallback(
    (projectId: string, nodeId: string, targetId: string) => {
      const target = resolvedBrowserTargets.find(
        (item) => item.id === targetId
      );
      updateWorkflowNodeConfig(
        projectId,
        nodeId,
        (node) => {
          node.browserTargetId = targetId;
          if (target) {
            node.model = target.model || target.name;
            node.summary = `当前节点已切换到 ${target.name}。`;
          }
        },
        {
          announce: true,
          activityNote: target ? `${target.name} 已绑定到节点。` : targetId
        }
      );
    }
  );

  const moveWorkflowNode = useEventCallback(
    (projectId: string, nodeId: string, direction: "up" | "down") => {
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        if (!projectDraft) {
          return;
        }
        const currentIndex = projectDraft.workflowNodes.findIndex(
          (node) => node.id === nodeId
        );
        if (currentIndex < 0) {
          return;
        }
        const nextIndex =
          direction === "up" ? currentIndex - 1 : currentIndex + 1;
        if (nextIndex < 0 || nextIndex >= projectDraft.workflowNodes.length) {
          return;
        }
        const [node] = projectDraft.workflowNodes.splice(currentIndex, 1);
        projectDraft.workflowNodes.splice(nextIndex, 0, node);
        projectDraft.workflowStartNodeId = resolveWorkflowStartNodeId(
          projectDraft.workflowNodes,
          projectDraft.workflowStartNodeId
        );
        draft.ui.selectedNodeId = node.id;
        addLog(
          projectDraft,
          "info",
          `节点“${node.title}”已${direction === "up" ? "上移" : "下移"}。`
        );
        addActivity(projectDraft, "流程顺序已更新", node.title);
      });
    }
  );

  const updateWorkflowNodePosition = useEventCallback(
    (projectId: string, nodeId: string, position: WorkflowNodePosition) => {
      updateWorkflowNodeConfig(projectId, nodeId, (node) => {
        node.position = {
          x: Math.max(24, Math.round(position.x)),
          y: Math.max(24, Math.round(position.y))
        };
      });
    }
  );

  const createWorkflowEdge = useEventCallback(
    (projectId: string, sourceId: string, targetId: string) => {
      const currentProject = getProjectById(appStateRef.current, projectId);
      if (!currentProject) {
        return;
      }

      if (sourceId === targetId) {
        pushToast("节点不能连回自己。", "warn");
        return;
      }

      if (
        currentProject.workflowEdges.some(
          (edge) => edge.source === sourceId && edge.target === targetId
        )
      ) {
        pushToast("这两个节点之间已经存在连线。", "warn");
        return;
      }

      if (wouldCreateWorkflowCycle(currentProject, sourceId, targetId)) {
        pushToast("当前连线会形成循环，DAG 画布不允许闭环。", "warn");
        return;
      }

      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        const sourceNode = projectDraft?.workflowNodes.find(
          (node) => node.id === sourceId
        );
        const targetNode = projectDraft?.workflowNodes.find(
          (node) => node.id === targetId
        );
        if (!projectDraft || !sourceNode || !targetNode) {
          return;
        }

        projectDraft.workflowEdges.push({
          id: resolveWorkflowEdgeId(sourceId, targetId),
          source: sourceId,
          target: targetId
        });
        addLog(
          projectDraft,
          "info",
          `已建立连线：${sourceNode.title} -> ${targetNode.title}。`
        );
        addActivity(
          projectDraft,
          "连线已创建",
          `${sourceNode.title} -> ${targetNode.title}`
        );
      });

      pushToast("连线已创建。");
    }
  );

  const deleteWorkflowEdge = useEventCallback(
    (projectId: string, edgeId: string) => {
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        if (!projectDraft) {
          return;
        }
        const edgeIndex = projectDraft.workflowEdges.findIndex(
          (edge) => edge.id === edgeId
        );
        if (edgeIndex < 0) {
          return;
        }

        const [removedEdge] = projectDraft.workflowEdges.splice(edgeIndex, 1);
        const sourceNode = projectDraft.workflowNodes.find(
          (node) => node.id === removedEdge.source
        );
        const targetNode = projectDraft.workflowNodes.find(
          (node) => node.id === removedEdge.target
        );
        addLog(
          projectDraft,
          "warn",
          `已删除连线：${sourceNode?.title || removedEdge.source} -> ${targetNode?.title || removedEdge.target}。`
        );
        addActivity(
          projectDraft,
          "连线已删除",
          `${sourceNode?.title || removedEdge.source} -> ${targetNode?.title || removedEdge.target}`
        );
      });

      pushToast("连线已删除。");
    }
  );

  const deleteWorkflowNodeEdges = useEventCallback(
    (projectId: string, nodeId: string) => {
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        const nodeDraft = projectDraft?.workflowNodes.find(
          (node) => node.id === nodeId
        );
        if (!projectDraft || !nodeDraft) {
          return;
        }

        const removedCount = projectDraft.workflowEdges.filter(
          (edge) => edge.source === nodeId || edge.target === nodeId
        ).length;
        if (!removedCount) {
          return;
        }
        projectDraft.workflowEdges = projectDraft.workflowEdges.filter(
          (edge) => edge.source !== nodeId && edge.target !== nodeId
        );
        addLog(
          projectDraft,
          "warn",
          `已清除“${nodeDraft.title}”关联的 ${removedCount} 条连线。`
        );
        addActivity(projectDraft, "节点连线已清除", nodeDraft.title);
      });

      pushToast("节点关联连线已清除。");
    }
  );

  const toggleWorkflowNodeEnabled = useEventCallback(
    (projectId: string, nodeId: string) => {
      updateWorkflowNodeConfig(
        projectId,
        nodeId,
        (node) => {
          node.enabled = node.enabled === false;
          node.status = "idle";
          node.summary =
            node.enabled === false
              ? `已停用“${node.title}”，运行时会跳过。`
              : `已重新启用“${node.title}”。`;
          node.output =
            node.enabled === false
              ? "该节点已停用。"
              : "节点已重新启用，等待下一次执行。";
        },
        { announce: true, activityNote: "启停状态已修改" }
      );
    }
  );

  const deleteWorkflowNode = useEventCallback(
    (projectId: string, nodeId: string) => {
      if (executionSnapshot?.projectId === projectId) {
        pushToast("项目正在运行，暂时不能删除节点。", "warn");
        return;
      }

      const currentProject = getProjectById(appStateRef.current, projectId);
      if (currentProject && currentProject.workflowNodes.length <= 1) {
        pushToast("至少保留一个节点。", "warn");
        return;
      }

      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        if (!projectDraft || projectDraft.workflowNodes.length <= 1) {
          return;
        }

        const nodeIndex = projectDraft.workflowNodes.findIndex(
          (node) => node.id === nodeId
        );
        if (nodeIndex < 0) {
          return;
        }

        const [removedNode] = projectDraft.workflowNodes.splice(nodeIndex, 1);
        projectDraft.workflowEdges = projectDraft.workflowEdges.filter(
          (edge) => edge.source !== nodeId && edge.target !== nodeId
        );
        const deletedNodeIds = new Set(
          Array.isArray(projectDraft.deletedNodeIds)
            ? projectDraft.deletedNodeIds
            : []
        );
        deletedNodeIds.add(nodeId);
        projectDraft.deletedNodeIds = Array.from(deletedNodeIds);
        projectDraft.workflowStartNodeId = resolveWorkflowStartNodeId(
          projectDraft.workflowNodes,
          projectDraft.workflowStartNodeId
        );

        draft.data.runs.forEach((run) => {
          if (run.projectId !== projectId) {
            return;
          }
          run.steps = run.steps.filter((step) => step.nodeId !== nodeId);
          if (run.currentNodeId === nodeId) {
            run.currentNodeId =
              run.steps.find((step) => step.status !== "completed")?.nodeId ||
              null;
          }
        });

        if (draft.ui.selectedNodeId === nodeId) {
          const fallbackNode =
            projectDraft.workflowNodes[nodeIndex] ||
            projectDraft.workflowNodes[nodeIndex - 1] ||
            projectDraft.workflowNodes[0] ||
            null;
          draft.ui.selectedNodeId = fallbackNode?.id || null;
        }

        addLog(
          projectDraft,
          "warn",
          `节点“${removedNode.title}”已从当前项目删除。`
        );
        addActivity(projectDraft, "节点已删除", removedNode.title);
      });

      pushToast("节点已删除。");
    }
  );

  const toggleNodeAssetSelection = useEventCallback(
    (projectId: string, nodeId: string, assetId: string) => {
      updateWorkflowNodeConfig(projectId, nodeId, (node) => {
        const currentIds = new Set(
          Array.isArray(node.assetIds) ? node.assetIds : []
        );
        if (currentIds.has(assetId)) {
          currentIds.delete(assetId);
        } else {
          currentIds.add(assetId);
        }
        node.assetIds = Array.from(currentIds);
      });
    }
  );

  const syncEditableNodeOutput = useEventCallback(
    (projectId: string, nodeId: string, content: string) => {
      mutateState((draft) => {
        const projectDraft = getProjectById(draft, projectId);
        if (!projectDraft) {
          return;
        }

        const nextArtifact = syncEditableNodeOutputInProject(
          projectDraft,
          nodeId,
          content
        );
        if (nextArtifact) {
          draft.ui.selectedOutputId = nextArtifact.id;
        }
      });
    }
  );

  const openConnectorProfileEditor = useEventCallback(
    (connectorId: "openai" | "gemini" | "image") => {
      const source =
        runtimeConfig?.profiles.find(
          (item) => item.connectorId === connectorId
        ) || defaultProfileForConnector(connectorId);
      setConnectorProfileEditor(
        createConnectorProfileEditorState(source, connectorId)
      );
      setConnectorProfileEditorError("");
      setConnectorProfileEditorLoading(false);
      mutateState((draft) => {
        draft.ui.modal = {
          type: "connector-profile-form",
          connectorId
        };
      });
    }
  );

  const closeConnectorProfileEditor = useEventCallback(() => {
    setConnectorProfileEditor(null);
    setConnectorProfileEditorError("");
    setConnectorProfileEditorLoading(false);
    mutateState((draft) => {
      if (draft.ui.modal?.type === "connector-profile-form") {
        draft.ui.modal = null;
      }
    });
  });

  const detectModelsForConnectorProfile = useEventCallback(async () => {
    if (!connectorProfileEditor) {
      return;
    }
    setConnectorProfileEditorLoading(true);
    setConnectorProfileEditorError("");
    try {
      const result = await detectConnectorModelsApi({
        ...connectorProfileEditor,
        apiStyle: resolveConnectorApiStyle(connectorProfileEditor)
      });
      setConnectorProfileEditor((current) => {
        if (!current) {
          return current;
        }
        const nextModel =
          current.model && result.models.includes(current.model)
            ? current.model
            : result.models[0] || current.model;
        return {
          ...current,
          apiStyle: resolveConnectorApiStyle(current),
          model: nextModel,
          detectedModels: result.models,
          detectionSource: result.detectionSource,
          hasStoredApiKey: current.hasStoredApiKey || Boolean(current.apiKey)
        };
      });
      pushToast(
        result.detectionSource === "remote" ||
          result.detectionSource === "probe"
          ? `模型检测完成，找到 ${result.models.length} 个可用模型。`
          : result.warning ||
              `未能直接读取模型列表，当前展示的是 ${result.models.length} 个目录推荐模型。`,
        result.detectionSource === "catalog" ? "warn" : "info"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "模型检测失败。";
      setConnectorProfileEditorError(message);
      pushToast(message, "warn");
    } finally {
      setConnectorProfileEditorLoading(false);
    }
  });

  const saveConnectorProfileAction = useEventCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!connectorProfileEditor || !runtimeConfig) {
        return;
      }

      const formData = new FormData(event.currentTarget);
      const preparedProfile = prepareConnectorProfileForSave(
        connectorProfileEditor,
        {
          name: String(formData.get("name") || ""),
          productType: String(
            formData.get("productType") || connectorProfileEditor.productType
          ).trim() as ConnectorProfileEditorState["productType"],
          baseUrl: String(formData.get("baseUrl") || ""),
          apiKey: String(formData.get("apiKey") || ""),
          apiStyle: String(
            formData.get("apiStyle") || connectorProfileEditor.apiStyle
          ),
          model: String(formData.get("model") || "")
        }
      );

      if ("error" in preparedProfile) {
        setConnectorProfileEditorError(preparedProfile.error);
        return;
      }

      const nextProfile = preparedProfile.profile;
      setConnectorProfileEditorLoading(true);
      setConnectorProfileEditorError("");
      try {
        if (
          nextProfile.baseUrl &&
          (nextProfile.apiKey || nextProfile.hasStoredApiKey)
        ) {
          try {
            const detected = await detectConnectorModelsApi(nextProfile);
            nextProfile.detectedModels = detected.models;
            nextProfile.detectionSource = detected.detectionSource;
            if (
              !nextProfile.model ||
              !detected.models.includes(nextProfile.model)
            ) {
              nextProfile.model = detected.models[0] || nextProfile.model;
            }
            if (detected.detectionSource === "catalog" && detected.warning) {
              pushToast(detected.warning, "warn");
            }
            if (detected.detectionSource === "probe" && detected.warning) {
              pushToast(detected.warning);
            }
          } catch (error) {
            pushToast(
              error instanceof Error
                ? `${error.message}，已保留当前模型列表。`
                : "模型检测失败，已保留当前模型列表。",
              "warn"
            );
          }
        }

        const nextRuntimeConfig = upsertRuntimeConfigProfile(
          runtimeConfig,
          nextProfile
        );
        const saved = await saveRuntimeConfig(nextRuntimeConfig);
        setRuntimeConfig(saved);
        await syncConnectorRuntime();
        closeConnectorProfileEditor();
        pushToast(
          nextProfile.detectedModels.length
            ? nextProfile.detectionSource === "remote" ||
              nextProfile.detectionSource === "probe"
              ? `连接器参数已更新，已同步 ${nextProfile.detectedModels.length} 个实测模型。`
              : `连接器参数已更新，已保留 ${nextProfile.detectedModels.length} 个目录推荐模型。`
            : "连接器参数已更新。",
          nextProfile.detectionSource === "catalog" ? "warn" : "info"
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "保存连接器参数失败。";
        setConnectorProfileEditorError(message);
        pushToast(message, "warn");
      } finally {
        setConnectorProfileEditorLoading(false);
      }
    }
  );

  const saveBrowserSettingsAction = useEventCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!runtimeConfig) {
        return;
      }
      const formData = new FormData(event.currentTarget);
      const nextRuntimeConfig: RuntimeConfigPayload = {
        ...runtimeConfig,
        browserSettings: {
          ...runtimeConfig.browserSettings,
          configPath: String(formData.get("configPath") || "").trim(),
          targetsDir: String(formData.get("targetsDir") || "").trim(),
          defaultTargetId: String(formData.get("defaultTargetId") || "").trim(),
          headless: String(formData.get("headless") || "").trim(),
          browserChannel: String(formData.get("browserChannel") || "").trim(),
          executablePath: String(formData.get("executablePath") || "").trim(),
          userDataDir: String(formData.get("userDataDir") || "").trim(),
          timeoutMs: String(formData.get("timeoutMs") || "").trim(),
          command: String(formData.get("command") || "").trim()
        }
      };

      setRuntimeConfigSaving(true);
      try {
        const next = await saveRuntimeConfig(nextRuntimeConfig);
        setRuntimeConfig(next);
        setRuntimeConfigError("");
        await syncConnectorRuntime();
        await syncBrowserTargets();
        pushToast("浏览器执行配置已更新。");
      } catch (error) {
        setRuntimeConfigError(
          error instanceof Error ? error.message : "保存浏览器执行配置失败。"
        );
        pushToast("保存浏览器执行配置失败。", "warn");
      } finally {
        setRuntimeConfigSaving(false);
      }
    }
  );

  const refreshBrowserTargetsState = useEventCallback(async () => {
    try {
      const result = await fetchBrowserTargets();
      setBrowserTargets(result.targets);
      mutateState((draft) => {
        const availableIds = new Set(result.targets.map((target) => target.id));
        const targetMap = new Map(
          result.targets.map((target) => [target.id, target])
        );
        const fallbackDefault =
          result.defaultTargetId ||
          result.targets[0]?.id ||
          draft.data.settings.defaultBrowserTargetId ||
          "seedance-2";
        if (!availableIds.has(draft.data.settings.defaultBrowserTargetId)) {
          draft.data.settings.defaultBrowserTargetId = fallbackDefault;
        }
        draft.data.projects.forEach((projectDraft) => {
          if (
            !projectDraft.browserTargetId ||
            !availableIds.has(projectDraft.browserTargetId)
          ) {
            projectDraft.browserTargetId =
              projectDraft.templateId === "tpl-prompt-stack"
                ? availableIds.has("nano-banana-pro")
                  ? "nano-banana-pro"
                  : fallbackDefault
                : fallbackDefault;
          }

          projectDraft.workflowNodes.forEach((nodeDraft) => {
            if (nodeDraft.connectorId !== "browser") {
              return;
            }
            const nodeTargets = getBrowserTargetsForNode(
              nodeDraft.id,
              result.targets
            );
            const nodeTargetIds = new Set(
              nodeTargets.map((target) => target.id)
            );
            const nodeFallbackTargetId =
              nodeTargets[0]?.id ||
              (nodeDraft.id === "video_generation"
                ? projectDraft.browserTargetId
                : draft.data.settings.defaultBrowserTargetId);
            const resolvedTargetId =
              nodeDraft.browserTargetId &&
              nodeTargetIds.has(nodeDraft.browserTargetId)
                ? nodeDraft.browserTargetId
                : nodeFallbackTargetId;
            const resolvedTarget = resolvedTargetId
              ? targetMap.get(resolvedTargetId)
              : null;
            if (resolvedTargetId) {
              nodeDraft.browserTargetId = resolvedTargetId;
            }
            if (resolvedTarget) {
              nodeDraft.model = resolvedTarget.model || resolvedTarget.name;
              nodeDraft.summary = `当前节点已切换到 ${resolvedTarget.name}。`;
            }
          });
        });
      });
    } catch {
      pushToast("浏览器目标列表刷新失败。", "warn");
    }
  });

  const openBrowserTargetEditor = useEventCallback(
    async (mode: "create" | "edit" | "duplicate", targetId?: string | null) => {
      setBrowserTargetEditorLoading(true);
      setBrowserTargetEditorError("");
      try {
        let config = createBrowserTargetTemplate(
          `target-${Math.random().toString(36).slice(2, 8)}`
        );
        let nextId = config.id;

        if (mode === "edit" || mode === "duplicate") {
          if (!targetId) {
            throw new Error("缺少要编辑的浏览器目标 ID。");
          }
          const detail = await fetchBrowserTargetDetail(targetId);
          config = detail.target.config as typeof config;
          if (mode === "duplicate") {
            nextId = `${config.id || targetId}-copy`;
            config = {
              ...config,
              id: nextId,
              name: `${String(config.name || targetId)}（副本）`,
              isTemplate: false
            };
          } else {
            nextId = String(config.id || targetId);
          }
        }

        setBrowserTargetEditor({
          id: nextId,
          json: `${JSON.stringify(config, null, 2)}\n`,
          mode,
          sourceTargetId: mode === "edit" ? targetId || null : null
        });
        mutateState((draft) => {
          draft.ui.modal = {
            type: "browser-target-form",
            mode,
            targetId: targetId || null
          };
        });
      } catch (error) {
        pushToast(
          error instanceof Error ? error.message : "浏览器目标编辑器打开失败。",
          "warn"
        );
      } finally {
        setBrowserTargetEditorLoading(false);
      }
    }
  );

  const closeBrowserTargetEditor = useEventCallback(() => {
    setBrowserTargetEditor(null);
    setBrowserTargetEditorError("");
    setBrowserTargetEditorLoading(false);
    mutateState((draft) => {
      if (draft.ui.modal?.type === "browser-target-form") {
        draft.ui.modal = null;
      }
    });
  });

  const handleBrowserTargetSubmit = useEventCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!browserTargetEditor) {
        return;
      }

      const formData = new FormData(event.currentTarget);
      const targetId = String(formData.get("targetId") || "").trim();
      const configText = String(formData.get("config") || "").trim();

      if (!targetId || !configText) {
        setBrowserTargetEditorError("目标 ID 和配置内容不能为空。");
        return;
      }

      let config;
      try {
        config = JSON.parse(configText);
      } catch (error) {
        setBrowserTargetEditorError(
          `JSON 解析失败：${error instanceof Error ? error.message : "未知错误"}`
        );
        return;
      }

      if (!config || typeof config !== "object" || Array.isArray(config)) {
        setBrowserTargetEditorError("配置内容必须是 JSON 对象。");
        return;
      }

      config.id = targetId;
      setBrowserTargetEditorError("");
      setBrowserTargetEditorLoading(true);

      try {
        if (
          browserTargetEditor.mode === "edit" &&
          browserTargetEditor.sourceTargetId
        ) {
          await updateBrowserTargetApi(
            browserTargetEditor.sourceTargetId,
            config as Record<string, unknown>
          );
        } else {
          await createBrowserTargetApi(config as Record<string, unknown>);
        }
        await refreshBrowserTargetsState();
        closeBrowserTargetEditor();
        pushToast(
          browserTargetEditor.mode === "edit"
            ? "浏览器目标已更新。"
            : "浏览器目标已创建。"
        );
      } catch (error) {
        setBrowserTargetEditorError(
          error instanceof Error ? error.message : "保存浏览器目标失败。"
        );
      } finally {
        setBrowserTargetEditorLoading(false);
      }
    }
  );

  const handleBrowserTargetDelete = useEventCallback(
    async (targetId: string) => {
      if (!window.confirm(`要删除浏览器目标“${targetId}”吗？`)) {
        return;
      }

      try {
        await deleteBrowserTargetApi(targetId);
        await refreshBrowserTargetsState();
        if (
          browserTargetEditor?.sourceTargetId === targetId ||
          browserTargetEditor?.id === targetId
        ) {
          closeBrowserTargetEditor();
        }
        pushToast("浏览器目标已删除。");
      } catch (error) {
        pushToast(
          error instanceof Error ? error.message : "删除浏览器目标失败。",
          "warn"
        );
      }
    }
  );

  const handleProjectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const modal = appStateRef.current.ui.modal as ProjectFormModal | null;
    const payload = {
      name: String(formData.get("name") || "").trim(),
      templateId: String(formData.get("templateId") || "").trim(),
      brief: {
        goal: String(formData.get("goal") || "").trim(),
        audience: String(formData.get("audience") || "").trim(),
        channel: String(formData.get("channel") || "").trim(),
        direction: String(formData.get("direction") || "").trim()
      } as Brief
    };

    if (!payload.name) {
      pushToast("项目名称不能为空。", "warn");
      return;
    }

    mutateState((draft) => {
      applyProjectFormToState(draft, modal, payload);
    });

    pushToast(modal?.mode === "edit" ? "项目已更新。" : "已在本地创建新项目。");
  };

  const handleProjectDelete = useEventCallback((projectId: string) => {
    const currentProject = getProjectById(appStateRef.current, projectId);
    if (!currentProject) {
      return;
    }

    if (
      !window.confirm(
        `要删除项目“${currentProject.name}”吗？此操作会同时移除项目下的运行记录。`
      )
    ) {
      return;
    }

    mutateState((draft) => {
      deleteProjectFromState(draft, projectId);
    });

    pushToast("项目已删除。");
  });

  const handleAssetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const current = appStateRef.current;
    const modal =
      current.ui.modal?.type === "asset-form" ? current.ui.modal : null;
    const targetProject = modal?.projectId
      ? getProjectById(current, modal.projectId)
      : getCurrentProject(current);
    if (!targetProject || !modal) {
      return;
    }

    const assetName = String(formData.get("name") || "").trim();
    const assetType = String(formData.get("type") || "IMG");
    const assetNote = String(formData.get("note") || "").trim();
    const file = formData.get("file");

    let asset: Asset;

    if (file instanceof File && file.size > 0) {
      try {
        const contentBase64 = await fileToBase64(file);
        const uploaded = await uploadAssetFile(targetProject.id, {
          fileName: assetName || file.name,
          assetId: `asset-${Math.random().toString(36).slice(2, 8)}`,
          type: assetType,
          note: assetNote,
          mimeType: file.type || "application/octet-stream",
          contentBase64
        });
        asset = uploaded;
      } catch {
        pushToast("素材上传失败，请检查本地服务后重试。", "warn");
        return;
      }
    } else {
      asset = {
        id: `asset-${Math.random().toString(36).slice(2, 8)}`,
        name: assetName,
        type: assetType,
        note: assetNote
      };
    }

    mutateState((draft) => {
      const projectDraft = modal.projectId
        ? getProjectById(draft, modal.projectId)
        : getCurrentProject(draft);
      if (!projectDraft) {
        return;
      }
      projectDraft.assets.unshift(asset);
      if (modal.nodeId) {
        const nodeDraft = projectDraft.workflowNodes.find(
          (node) => node.id === modal.nodeId
        );
        if (nodeDraft) {
          const nextIds = new Set(
            Array.isArray(nodeDraft.assetIds) ? nodeDraft.assetIds : []
          );
          nextIds.add(asset.id);
          nodeDraft.assetIds = Array.from(nextIds);
        }
      }
      addLog(
        projectDraft,
        "info",
        asset.publicUrl
          ? `素材“${asset.name}”已上传到本地存储。`
          : `素材“${asset.name}”已写入本地元数据。`
      );
      addActivity(
        projectDraft,
        asset.publicUrl ? "素材已上传" : "素材已添加",
        modal.nodeId ? `${asset.name} 已绑定到节点。` : asset.name
      );
      draft.ui.modal = null;
    });

    pushToast(
      modal.nodeId ? "素材已保存并绑定到当前节点。" : "素材已保存到本地。"
    );
  };

  const handleTemplateSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    mutateState((draft) => {
      const projectDraft = getCurrentProject(draft);
      if (!projectDraft) {
        return;
      }

      const template: TemplateDefinition = {
        id: `tpl-${Math.random().toString(36).slice(2, 8)}`,
        name: String(formData.get("name") || "").trim(),
        description: String(formData.get("description") || "").trim(),
        recommendedFor: String(formData.get("recommendedFor") || "").trim(),
        connectors: deriveConnectorsForProject(projectDraft),
        stages: projectDraft.workflowNodes.map((node) => node.title)
      };

      draft.data.templates.unshift(template);
      draft.ui.modal = null;
      draft.ui.page = "templates";
    });

    pushToast("当前流程已保存为新模板。");
  };

  const handleManualNodeCompletion = useEventCallback(
    async (nodeId: string, payload: {
      summary: string;
      output: string;
      file?: File | null;
    }) => {
      if (!project) {
        return;
      }
      const node = project.workflowNodes.find((item) => item.id === nodeId);
      if (!node) {
        return;
      }

      let outputArtifact: OutputArtifact | null = null;
      const summary =
        payload.summary.trim() ||
        `已在外部工具完成“${node.title}”，并回填到工作台。`;
      const output = payload.output.trim() || summary;

      if (payload.file && payload.file.size > 0) {
        try {
          const contentBase64 = await fileToBase64(payload.file);
          const uploaded = await uploadAssetFile(project.id, {
            fileName: payload.file.name,
            type: inferOutputTypeFromArtifact(
              payload.file.type,
              payload.file.name
            ).toUpperCase(),
            note: `${node.title} 手动回填结果`,
            mimeType: payload.file.type || "application/octet-stream",
            contentBase64
          });
          outputArtifact = createOutputArtifact({
            title: `${node.title} 手动回填结果`,
            type: inferOutputTypeFromArtifact(
              uploaded.mimeType,
              uploaded.publicUrl
            ),
            node: node.id,
            run: "manual-fillback",
            createdAt: formatDateTime(),
            provider: node.provider,
            model: node.model,
            preferred: true,
            summary,
            content: output,
            publicUrl: uploaded.publicUrl || null,
            storedPath: uploaded.storedPath || null,
            sizeBytes: uploaded.sizeBytes || null,
            mimeType: uploaded.mimeType || null
          });
        } catch {
          pushToast("手动结果文件上传失败，请检查本地服务后重试。", "warn");
          return;
        }
      } else {
        outputArtifact = createOutputArtifact({
          title: `${node.title} 手动回填记录`,
          type: "text",
          node: node.id,
          run: "manual-fillback",
          createdAt: formatDateTime(),
          provider: node.provider,
          model: node.model,
          preferred: true,
          summary,
          content: output
        });
      }

      completeManualNode(project.id, nodeId, {
        summary,
        output,
        outputArtifact
      });
    }
  );

  const navigateToPage = useEventCallback((page: PageId) => {
    mutateState((draft) => {
      draft.ui.page = page;
    });
    setSidebarOpen(false);
  });

  const openCurrentProjectWorkflow = useEventCallback(() => {
    const currentProject = getCurrentProject(appStateRef.current);
    if (!currentProject) {
      navigateToPage("projects");
      return;
    }
    mutateState((draft) => {
      openProjectWorkflowPage(draft, currentProject.id);
    });
    setSidebarOpen(false);
  });

  const commandPaletteItems = buildCommandPaletteItems({
    project,
    onNavigateToPage: navigateToPage,
    onOpenCurrentProjectWorkflow: openCurrentProjectWorkflow,
    onOpenCreateProject: () =>
      mutateState((draft) => {
        openCreateProjectModal(draft);
      }),
    onRunWorkflow: () => {
      if (project) {
        runWorkflow(project.id, { scope: "all" });
      }
    },
    onOpenSettings: () => navigateToPage("settings"),
    onWarnNoProject: () => pushToast("当前没有可运行的项目。", "warn")
  });

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const handleChange = () => {
      if (media.matches) {
        setSidebarOpen(false);
      }
    };
    handleChange();
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const withModifier = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (withModifier && key === "k") {
        event.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (withModifier && event.shiftKey && key === "r") {
        if (isEditableTarget(event.target)) {
          return;
        }
        event.preventDefault();
        if (project) {
          runWorkflow(project.id, { scope: "all" });
        }
        return;
      }

      if (withModifier && !event.shiftKey && !event.altKey) {
        if (key === "1") {
          event.preventDefault();
          navigateToPage("projects");
          return;
        }
        if (key === "2") {
          event.preventDefault();
          openCurrentProjectWorkflow();
          return;
        }
        if (key === "3") {
          event.preventDefault();
          navigateToPage("assets");
          return;
        }
        if (key === "4") {
          event.preventDefault();
          navigateToPage("outputs");
          return;
        }
        if (key === "5") {
          event.preventDefault();
          navigateToPage("connectors");
          return;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigateToPage, openCurrentProjectWorkflow, project, runWorkflow]);

  const projectsPageProps = {
    projects: appState.data.projects,
    templates: appState.data.templates,
    onCreateProject: (templateId?: string) =>
      mutateState((draft) => {
        openCreateProjectModal(draft, templateId);
      }),
    onOpenProjectWorkflow: (projectId: string) =>
      mutateState((draft) => {
        openProjectWorkflowPage(draft, projectId);
      }),
    onDuplicateProject: (projectId: string) =>
      mutateState((draft) => {
        duplicateProjectInState(draft, projectId);
      }),
    onDeleteProject: handleProjectDelete,
    statusTone,
    labelForStatus
  };

  const overviewPageProps = {
    project,
    statusTone,
    labelForStatus,
    onEditProject: () =>
      mutateState((draft) => {
        if (!project) {
          return;
        }
        draft.ui.modal = {
          type: "project-form",
          mode: "edit",
          projectId: project.id,
          templateId: project.templateId
        };
      }),
    onOpenAssets: () =>
      mutateState((draft) => {
        draft.ui.page = "assets";
      }),
    onRunWorkflow: () => {
      if (project) {
        runWorkflow(project.id, { scope: "all" });
      }
    },
    onOpenWorkflow: () =>
      mutateState((draft) => {
        draft.ui.page = "workflow";
      }),
    onSelectWorkflowNode: (nodeId: string) =>
      mutateState((draft) => {
        draft.ui.selectedNodeId = nodeId;
        draft.ui.page = "workflow";
      })
  };

  const assetsPageProps = {
    project,
    onOpenAssetModal: () =>
      mutateState((draft) => {
        if (!project) {
          return;
        }
        draft.ui.modal = {
          type: "asset-form",
          projectId: project.id
        };
      })
  };

  const workflowPageProps = {
    project,
    selectedNodeId: appState.ui.selectedNodeId,
    executionSnapshot,
    activeRun,
    isCurrentProjectExecuting,
    currentStartNode,
    currentBrowserTargetId,
    currentBrowserTarget,
    resolvedBrowserTargets,
    recentLogs: project ? getCurrentLogs(project).slice(0, 6) : [],
    statusTone,
    labelForStatus,
    labelForLevel,
    browserTargetVerificationTone,
    browserTargetVerificationLabel,
    canEditNodeOutput: (node: WorkflowNode) =>
      node.id === "project_input" ||
      node.id === "review_and_edit" ||
      TEXT_WORKFLOW_NODE_IDS.includes(
        node.id as (typeof TEXT_WORKFLOW_NODE_IDS)[number]
      ),
    getModelOptionsForNode,
    buildSearchableModelOptions,
    getModelSelectionValueForNode,
    getConfiguredBaseUrl: (connectorId: WorkflowNode["connectorId"]) =>
      connectorId === "openai"
        ? openaiProfile.baseUrl
        : connectorId === "gemini"
          ? geminiProfile.baseUrl
          : connectorId === "image"
            ? imageProfile.baseUrl
          : "",
    buildBrowserNodePrompt,
    buildBrowserManualTask,
    getNodeConnectorOptions,
    getBrowserTargetsForNode,
    onOpenProjectsPage: () => navigateToPage("projects"),
    onOpenAssetsPage: () =>
      mutateState((draft) => {
        draft.ui.page = "assets";
      }),
    onOpenTemplateSave: () =>
      mutateState((draft) => {
        if (!project) {
          return;
        }
        draft.ui.modal = {
          type: "template-form",
          projectId: project.id
        };
      }),
    onOpenImageConnectorEditor: () => openConnectorProfileEditor("image"),
    workflowMode: appState.ui.workflowMode,
    onChangeWorkflowMode: (mode: "pipeline" | "canvas") =>
      mutateState((draft) => {
        draft.ui.workflowMode = mode;
      }),
    onRunWorkflow: (options?: {
      scope?: "all" | "single";
      startNodeId?: string;
    }) => runWorkflow(project?.id, options),
    onPauseExecution: pauseExecution,
    onResumeExecution: resumeExecution,
    onCancelExecution: cancelExecution,
    onTestBrowserTarget: (targetId?: string) => testConnector("browser", targetId),
    onOpenLogsPage: () =>
      mutateState((draft) => {
        draft.ui.page = "logs";
      }),
    onSelectNode: (nodeId: string) =>
      mutateState((draft) => {
        draft.ui.selectedNodeId = nodeId;
      }),
    onDeleteNode: (nodeId: string) => {
      if (project) {
        deleteWorkflowNode(project.id, nodeId);
      }
    },
    onConnectorChange: (nodeId: string, connectorId: string) => {
      if (project) {
        updateWorkflowNodeConnector(project.id, nodeId, connectorId);
      }
    },
    onBrowserTargetChange: (nodeId: string, targetId: string) => {
      if (project) {
        updateWorkflowNodeBrowserTarget(project.id, nodeId, targetId);
      }
    },
    onCatalogModelChange: (nodeId: string, catalogId: string) => {
      if (project) {
        updateWorkflowNodeModelFromCatalog(project.id, nodeId, catalogId);
      }
    },
    onManualModelChange: (nodeId: string, value: string) => {
      if (!project) {
        return;
      }
      updateWorkflowNodeConfig(project.id, nodeId, (draftNode) => {
        draftNode.model = value;
      });
    },
    onSetStart: (nodeId: string) => {
      if (project) {
        updateProjectWorkflowStart(project.id, nodeId);
      }
    },
    onRunFollowing: (nodeId: string) =>
      runWorkflow(project?.id, { scope: "all", startNodeId: nodeId }),
    onRunSingle: (nodeId: string) =>
      runWorkflow(project?.id, { scope: "single", startNodeId: nodeId }),
    onToggleEnabled: (nodeId: string) => {
      if (project) {
        toggleWorkflowNodeEnabled(project.id, nodeId);
      }
    },
    onOpenAssetUpload: (nodeId: string) =>
      mutateState((draft) => {
        if (!project) {
          return;
        }
        draft.ui.modal = {
          type: "asset-form",
          projectId: project.id,
          nodeId
        };
      }),
    onToggleAssetSelection: (nodeId: string, assetId: string) => {
      if (project) {
        toggleNodeAssetSelection(project.id, nodeId, assetId);
      }
    },
    onNodePositionCommit: (nodeId: string, position: WorkflowNodePosition) => {
      if (project) {
        updateWorkflowNodePosition(project.id, nodeId, position);
      }
    },
    onCreateEdge: (sourceId: string, targetId: string) => {
      if (project) {
        createWorkflowEdge(project.id, sourceId, targetId);
      }
    },
    onDeleteEdge: (edgeId: string) => {
      if (project) {
        deleteWorkflowEdge(project.id, edgeId);
      }
    },
    onDeleteNodeEdges: (nodeId: string) => {
      if (project) {
        deleteWorkflowNodeEdges(project.id, nodeId);
      }
    },
    onCopyText: (value: string, successMessage: string) =>
      void copyTextToClipboard(value, successMessage),
    onPromptChange: (nodeId: string, value: string) => {
      if (!project) {
        return;
      }
      updateWorkflowNodeConfig(project.id, nodeId, (draftNode) => {
        draftNode.prompt = value;
      });
    },
    onOutputChange: (nodeId: string, value: string) => {
      if (!project) {
        return;
      }
      updateWorkflowNodeConfig(project.id, nodeId, (draftNode) => {
        draftNode.output = value;
      });
    },
    onOutputBlur: (nodeId: string, value: string) => {
      const targetNode = project?.workflowNodes.find((node) => node.id === nodeId);
      const canEdit =
        targetNode &&
        (targetNode.id === "project_input" ||
          targetNode.id === "review_and_edit" ||
          TEXT_WORKFLOW_NODE_IDS.includes(
            targetNode.id as (typeof TEXT_WORKFLOW_NODE_IDS)[number]
          ));
      if (project && canEdit) {
        syncEditableNodeOutput(project.id, nodeId, value);
      }
    },
    onSubmissionElementChange: (
      nodeId: string,
      key: keyof ReturnType<typeof ensureVideoSubmissionElements>,
      checked: boolean
    ) => {
      if (!project) {
        return;
      }
      updateWorkflowNodeConfig(project.id, nodeId, (draftNode) => {
        const next = ensureVideoSubmissionElements(draftNode.submissionElements);
        next[key] = checked;
        draftNode.submissionElements = next;
      });
    },
    onMoveNode: (nodeId: string, direction: "up" | "down") => {
      if (project) {
        moveWorkflowNode(project.id, nodeId, direction);
      }
    },
    onOpenOutputs: () =>
      mutateState((draft) => {
        draft.ui.page = "outputs";
      }),
    onResumeApproval: (nodeId: string) => {
      const execution = activeExecutionRef.current;
      if (execution && project) {
        mutateState((draft) => {
          draft.ui.modal = {
            type: "approval-form",
            projectId: execution.projectId,
            runId: execution.runId,
            nodeId,
            draft:
              findLatestOutput(project, "review_and_edit")?.content ||
              buildApprovalDraft(project)
          };
        });
      }
    },
    onCompleteManualNode: (nodeId: string, payload: {
      summary: string;
      output: string;
      file?: File | null;
    }) => handleManualNodeCompletion(nodeId, payload)
  };

  const outputsPageProps = {
    project,
    outputFilter: appState.ui.outputFilter,
    visibleOutputs,
    selectedOutput,
    compareOutput,
    renderOutputPreview,
    outputTypeLabel,
    getNodeTitle,
    onChangeFilter: (filter: "all" | "text" | "image" | "video" | "file") =>
      mutateState((draft) => {
        draft.ui.outputFilter = filter;
        draft.ui.selectedOutputId =
          getVisibleOutputs(draft, getCurrentProject(draft))[0]?.id || null;
      }),
    onRunFromStart: () => {
      if (project) {
        runWorkflow(project.id, { scope: "all" });
      }
    },
    onSelectOutput: (outputId: string) =>
      mutateState((draft) => {
        draft.ui.selectedOutputId = outputId;
      }),
    onToggleCompare: (outputId: string) =>
      mutateState((draft) => {
        draft.ui.compareOutputId =
          draft.ui.compareOutputId === outputId ? null : outputId;
      }),
    onOpenOutputNode: (nodeId: string) =>
      mutateState((draft) => {
        draft.ui.selectedNodeId = nodeId;
        draft.ui.page = "workflow";
      }),
    onMarkPreferred: (outputId: string) =>
      mutateState((draft) => {
        const projectDraft = getCurrentProject(draft);
        if (projectDraft) {
          markOutputPreferred(projectDraft, outputId);
        }
      }),
    onRerunSourceNode: (nodeId: string) => {
      if (project) {
        runWorkflow(project.id, { scope: "single", startNodeId: nodeId });
      }
    }
  };

  const logsPageProps = {
    project,
    logFilter: appState.ui.logFilter,
    visibleLogs,
    statusTone,
    labelForLevel,
    onChangeFilter: (filter: "all" | "info" | "warn") =>
      mutateState((draft) => {
        draft.ui.logFilter = filter;
      })
  };

  const templatesPageProps = {
    templates: appState.data.templates,
    onCreateProjectFromTemplate: (templateId: string) =>
      mutateState((draft) => {
        openCreateProjectModal(draft, templateId);
      })
  };

  const runsPageProps = {
    appState,
    selectedRun,
    statusTone,
    labelForStatus,
    getNodeTitle: (runProject: Project | null, nodeId?: string | null) =>
      getNodeTitle(
        runProject || getProjectById(appState, selectedRun?.projectId),
        nodeId
      ),
    getRunOutput: (run: RunRecord, nodeId?: string | null) => {
      const runProject = getProjectById(appState, run.projectId);
      const output = getLatestRunOutput(runProject, run.id, nodeId);
      return output ? { id: output.id, title: output.title } : null;
    },
    onSelectRun: (runId: string) =>
      mutateState((draft) => {
        draft.ui.selectedRunId = runId;
      }),
    onOpenRunProject: (projectId: string) =>
      mutateState((draft) => {
        openProjectWorkflowPage(draft, projectId);
      }),
    onOpenRunNode: (projectId: string, nodeId: string) =>
      mutateState((draft) => {
        openProjectWorkflowPage(draft, projectId);
        draft.ui.selectedNodeId = nodeId;
      }),
    onOpenRunOutput: (projectId: string, outputId: string) =>
      mutateState((draft) => {
        draft.ui.currentProjectId = projectId;
        draft.ui.page = "outputs";
        draft.ui.selectedOutputId = outputId;
        draft.ui.compareOutputId = null;
      })
  };

  const connectorsPageProps = {
    connectors: appState.data.connectors,
    selectedConnector,
    selectedConnectorModelOptions,
    currentBrowserTargetId,
    currentBrowserTarget,
    resolvedBrowserTargets,
    project,
    connectorBaseUrls,
    connectorApiStyles,
    runtimeConfigReady: Boolean(runtimeConfig),
    onSelectConnector: (connectorId: string) =>
      mutateState((draft) => {
        draft.ui.selectedConnectorId = connectorId;
      }),
    onTestConnector: testConnector,
    onUpdateProjectBrowserTarget: updateProjectBrowserTarget,
    onOpenBrowserTargetEditor: (
      mode: "create" | "edit",
      targetId?: string | null
    ) => void openBrowserTargetEditor(mode, targetId ?? undefined),
    onOpenConnectorProfileEditor: openConnectorProfileEditor,
    onOpenSettingsPage: () =>
      mutateState((draft) => {
        draft.ui.page = "settings";
      }),
    onOpenRunsPage: () =>
      mutateState((draft) => {
        draft.ui.page = "runs";
      }),
    statusTone,
    labelForStatus,
    browserTargetVerificationTone,
    browserTargetVerificationLabel
  };

  const settingsPageProps = {
    settings: appState.data.settings,
    project,
    backendStatus,
    connectors: appState.data.connectors,
    resolvedBrowserTargets,
    runtimeConfig,
    runtimeConfigError,
    runtimeConfigSaving,
    unifiedModelCatalog,
    currentBrowserTarget,
    connectorApiStyles,
    openaiProfile,
    geminiProfile,
    imageProfile,
    onToggleLayoutSetting: (key: "compactNavigation" | "densePanels") =>
      mutateState((draft) => {
        draft.data.settings[key] = !draft.data.settings[key];
      }),
    onToggleRememberLastProject: () =>
      mutateState((draft) => {
        draft.data.settings.rememberLastProject =
          !draft.data.settings.rememberLastProject;
      }),
    onResetDemoData: () => {
      if (
        window.confirm("要重置全部本地演示数据，并恢复到初始原型状态吗？")
      ) {
        void resetDemoDataAction();
      }
    },
    onOpenConnectorProfileEditor: openConnectorProfileEditor,
    onRedetectConnectorModels: async (profile: ConnectorProfileConfig) => {
      setConnectorProfileEditor({
        connectorId: profile.connectorId,
        name: profile.name,
        productType: profile.productType,
        baseUrl: profile.baseUrl,
        apiKey: "",
        hasStoredApiKey: profile.hasStoredApiKey,
        apiStyle: profile.apiStyle,
        model: profile.model,
        detectedModels: profile.detectedModels || [],
        detectionSource: profile.detectionSource || "none"
      });
      try {
        const result = await detectConnectorModelsApi({
          connectorId: profile.connectorId,
          name: profile.name,
          productType: profile.productType,
          baseUrl: profile.baseUrl,
          apiKey: "",
          hasStoredApiKey: profile.hasStoredApiKey,
          apiStyle: resolveConnectorApiStyle(profile),
          model: profile.model,
          detectedModels: profile.detectedModels || [],
          detectionSource: profile.detectionSource || "none"
        });
        if (!runtimeConfig) {
          return;
        }
        const nextRuntimeConfig = upsertRuntimeConfigProfile(runtimeConfig, {
          ...profile,
          detectedModels: result.models,
          detectionSource: result.detectionSource,
          model: result.models.includes(profile.model)
            ? profile.model
            : result.models[0] || profile.model
        });
        const saved = await saveRuntimeConfig(nextRuntimeConfig);
        setRuntimeConfig(saved);
        pushToast(
          result.detectionSource === "remote" || result.detectionSource === "probe"
            ? `模型检测完成，找到 ${result.models.length} 个可用模型。`
            : result.warning ||
                `未能直接读取模型列表，当前展示的是 ${result.models.length} 个目录推荐模型。`,
          result.detectionSource === "catalog" ? "warn" : "info"
        );
      } catch (error) {
        pushToast(error instanceof Error ? error.message : "模型检测失败。", "warn");
      } finally {
        setConnectorProfileEditor(null);
      }
    },
    onSaveBrowserSettings: saveBrowserSettingsAction,
    onOpenBrowserTargetEditor: (mode: "create" | "edit" | "duplicate", targetId?: string) =>
      void openBrowserTargetEditor(mode, targetId),
    onSetDefaultBrowserTarget: (targetId: string) =>
      mutateState((draft) => {
        draft.data.settings.defaultBrowserTargetId = targetId;
      }),
    onUseBrowserTargetForProject: (targetId: string) => {
      if (project) {
        updateProjectBrowserTarget(project.id, targetId);
      }
    },
    onEditBrowserTarget: (targetId: string) =>
      void openBrowserTargetEditor("edit", targetId),
    onDuplicateBrowserTarget: (targetId: string) =>
      void openBrowserTargetEditor("duplicate", targetId),
    onTestBrowserTarget: (targetId?: string) => testConnector("browser", targetId),
    onDeleteBrowserTarget: (targetId: string) =>
      void handleBrowserTargetDelete(targetId),
    statusTone,
    labelForStatus,
    browserTargetVerificationTone,
    browserTargetVerificationLabel
  };

  return (
    <>
      <AppChrome
        page={appState.ui.page}
        project={project}
        globalNav={GLOBAL_NAV}
        primaryProjectPages={PRIMARY_PROJECT_PAGES}
        projectPageSet={PROJECT_PAGE_SET}
        sidebarOpen={sidebarOpen}
        sidebarCollapsed={sidebarCollapsed}
        backendStatus={backendStatus}
        themeMode={appState.data.settings.themeMode}
        projectsCount={appState.data.projects.length}
        runsAttentionCount={
          appState.data.runs.filter((run) =>
            ["running", "pending", "blocked", "failed", "manual"].includes(
              run.status
            )
          ).length
        }
        connectorWarningsCount={
          appState.data.connectors.filter(
            (connector) => connector.status !== "healthy"
          ).length
        }
        onCloseSidebar={() => setSidebarOpen(false)}
        onToggleSidebarOpen={() => setSidebarOpen((current) => !current)}
        onToggleSidebarCollapsed={() =>
          setSidebarCollapsed((current) => !current)
        }
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onNavigateToPage={navigateToPage}
        onThemeChange={(mode) =>
          mutateState((draft) => {
            draft.data.settings.themeMode = mode;
          })
        }
        onOpenProjectEditor={() =>
          mutateState((draft) => {
            if (!project) {
              return;
            }
            draft.ui.modal = {
              type: "project-form",
              mode: "edit",
              projectId: project.id,
              templateId: project.templateId
            };
          })
        }
        onDeleteProject={() => {
          if (project) {
            handleProjectDelete(project.id);
          }
        }}
        onRunProject={() => {
          if (project) {
            runWorkflow(project.id, { scope: "all" });
          }
        }}
        statusTone={statusTone}
        labelForStatus={labelForStatus}
        toneForBackendStatus={toneForBackendStatus}
        backendStatusLabel={backendStatusLabel}
      >
        <AppPageRouter
          page={appState.ui.page}
          projectsPageProps={projectsPageProps}
          overviewPageProps={overviewPageProps}
          assetsPageProps={assetsPageProps}
          workflowPageProps={workflowPageProps}
          outputsPageProps={outputsPageProps}
          logsPageProps={logsPageProps}
          templatesPageProps={templatesPageProps}
          runsPageProps={runsPageProps}
          connectorsPageProps={connectorsPageProps}
          settingsPageProps={settingsPageProps}
        />
      </AppChrome>

      <ProjectFormDialog
        modal={projectFormModal}
        templates={appState.data.templates}
        editingProject={editingProject}
        onClose={() =>
          mutateState((draft) => {
            draft.ui.modal = null;
          })
        }
        onSubmit={handleProjectSubmit}
      />

      <AssetFormDialog
        modal={appState.ui.modal?.type === "asset-form" ? appState.ui.modal : null}
        onClose={() =>
          mutateState((draft) => {
            draft.ui.modal = null;
          })
        }
        onSubmit={handleAssetSubmit}
      />

      <TemplateFormDialog
        open={Boolean(
          appState.ui.modal && appState.ui.modal.type === "template-form"
        )}
        project={project}
        onClose={() =>
          mutateState((draft) => {
            draft.ui.modal = null;
          })
        }
        onSubmit={handleTemplateSubmit}
      />

      <ConnectorProfileModal
        open={Boolean(connectorProfileModal)}
        editor={connectorProfileEditor}
        error={connectorProfileEditorError}
        loading={connectorProfileEditorLoading}
        onClose={closeConnectorProfileEditor}
        onSubmit={saveConnectorProfileAction}
        onDetectModels={() => void detectModelsForConnectorProfile()}
        onChange={(updater) =>
          setConnectorProfileEditor((current) =>
            current ? updater(current) : current
          )
        }
      />

      <BrowserTargetEditorDialog
        open={Boolean(
          appState.ui.modal && appState.ui.modal.type === "browser-target-form"
        )}
        editor={browserTargetEditor}
        loading={browserTargetEditorLoading}
        error={browserTargetEditorError}
        onClose={closeBrowserTargetEditor}
        onSubmit={handleBrowserTargetSubmit}
        onChange={(updater) =>
          setBrowserTargetEditor((current) =>
            current ? updater(current) : current
          )
        }
      />

      <ApprovalDialog
        open={Boolean(
          appState.ui.modal && appState.ui.modal.type === "approval-form"
        )}
        draft={
          appState.ui.modal?.type === "approval-form" ? appState.ui.modal.draft : ""
        }
        onClose={() => {
          mutateState((draft) => {
            draft.ui.modal = null;
          });
          pushToast("审核仍处于待处理状态，可从审核节点重新打开。", "warn");
        }}
        onApprove={approveCurrentDraft}
        onReject={rejectCurrentDraft}
      />

      <CommandPalette
        open={commandPaletteOpen}
        items={commandPaletteItems}
        onClose={() => setCommandPaletteOpen(false)}
      />

      <ToastStack toasts={toasts} />
    </>
  );
}

function renderOutputPreview(output: OutputArtifact) {
  if (output.type === "text" || output.type === "file") {
    return (
      <div className="sub-window whitespace-pre-wrap rounded-[1.75rem] p-5 text-sm leading-6 text-slate-700 dark:text-slate-300">
        {output.content}
        {output.publicUrl ? `\n\n打开本地文件：${output.publicUrl}` : ""}
      </div>
    );
  }

  if (output.publicUrl && looksLikeImage(output.mimeType, output.publicUrl)) {
    return (
      <div className="space-y-4">
        <img
          className="w-full overflow-hidden rounded-[1.9rem] border border-dashboard-200 bg-slate-950 shadow-card"
          src={output.publicUrl}
          alt={output.title}
        />
        <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-600 dark:text-slate-300">
          {output.summary}
          {output.storedPath ? `\n\n本地路径：${output.storedPath}` : ""}
        </div>
      </div>
    );
  }

  if (output.publicUrl && looksLikeVideo(output.mimeType, output.publicUrl)) {
    return (
      <div className="space-y-4">
        <video
          className="w-full overflow-hidden rounded-[1.9rem] border border-dashboard-200 bg-slate-950 shadow-card"
          controls
          preload="metadata"
          src={output.publicUrl}
        />
        <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-600 dark:text-slate-300">
          {output.summary}
          {output.storedPath ? `\n\n本地路径：${output.storedPath}` : ""}
        </div>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-[1.9rem] border border-dashboard-200 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.34),_transparent_42%),linear-gradient(135deg,_rgba(15,23,42,0.92),_rgba(8,145,178,0.55))] p-10 text-white shadow-card">
      <div className="text-xs font-semibold uppercase tracking-[0.28em] text-dashboard-100">
        视频预览
      </div>
      <div className="mt-8 flex h-24 w-24 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xl font-black">
        播放
      </div>
      <div className="mt-8 max-w-xl whitespace-pre-wrap text-sm text-white/80">
        {output.summary || `这里是 ${output.title} 的原型预览区域。`}
      </div>
    </div>
  );
}

export default App;
