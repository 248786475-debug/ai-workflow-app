export const STORAGE_KEY = "ai-workflow-hub-state-v3";
export const APP_VERSION = 3;
export const RUN_STEP_DELAY = 750;

export const GLOBAL_NAV = [
  { id: "projects", label: "项目", icon: "项目" },
  { id: "templates", label: "模板", icon: "模板" },
  { id: "runs", label: "运行", icon: "运行" },
  { id: "connectors", label: "连接器", icon: "连接" },
  { id: "settings", label: "设置", icon: "设置" }
] as const;

export const PROJECT_PAGES = [
  { id: "overview", label: "概览" },
  { id: "assets", label: "素材" },
  { id: "workflow", label: "流程" },
  { id: "outputs", label: "产出" },
  { id: "logs", label: "日志" }
] as const;

export const STATUS_LABELS: Record<string, string> = {
  active: "进行中",
  cancelled: "已取消",
  complete: "完成",
  completed: "已完成",
  blocked: "阻塞",
  failed: "失败",
  idle: "未开始",
  pending: "待审核",
  queued: "排队中",
  ready: "就绪",
  running: "运行中",
  "needs-fix": "待处理",
  manual: "待手动",
  draft: "草稿",
  healthy: "正常",
  warning: "警告",
  "waiting-approval": "等待审核",
  "waiting-manual": "等待手动处理"
};

export const LEVEL_LABELS: Record<string, string> = {
  info: "信息",
  warn: "警告",
  error: "错误"
};

export const OUTPUT_FILTER_LABELS: Record<string, string> = {
  all: "全部",
  image: "图片",
  text: "文本",
  video: "视频",
  file: "文件"
};

export type PageId =
  | (typeof GLOBAL_NAV)[number]["id"]
  | (typeof PROJECT_PAGES)[number]["id"];
export type ThemeMode = "light" | "dark" | "system";
export type LogLevel = "info" | "warn" | "error";
export type RuntimeStatus = "loading" | "ready" | "offline";
export type NodeStatus =
  | "idle"
  | "pending"
  | "running"
  | "blocked"
  | "manual"
  | "complete";
export type ProjectStatus = "draft" | "active" | "needs-fix";
export type ConnectorStatus = "healthy" | "warning" | "running";
export type RunStatus =
  | "running"
  | "waiting-approval"
  | "waiting-manual"
  | "blocked"
  | "failed"
  | "completed"
  | "cancelled";
export type OutputType = "text" | "image" | "video" | "file";

export type Brief = {
  goal: string;
  audience: string;
  channel: string;
  direction: string;
};

export type Asset = {
  id: string;
  name: string;
  type: string;
  note: string;
  publicUrl?: string | null;
  storedPath?: string | null;
  sizeBytes?: number | null;
  mimeType?: string | null;
};

export type PromptVersion = {
  name: string;
  version: number;
  note: string;
};

export type OutputArtifact = {
  id: string;
  title: string;
  type: OutputType;
  node: string;
  run: string;
  createdAt: string;
  provider: string;
  model: string;
  preferred: boolean;
  summary: string;
  content: string;
  publicUrl?: string | null;
  storedPath?: string | null;
  sizeBytes?: number | null;
  mimeType?: string | null;
};

export type RecentActivity = {
  time: string;
  title: string;
  note: string;
};

export type ProjectLog = {
  id: string;
  time: string;
  level: LogLevel;
  message: string;
};

export type WorkflowNode = {
  id: string;
  title: string;
  type: string;
  connectorId?: string | null;
  browserTargetId?: string | null;
  assetIds?: string[];
  submissionElements?: VideoSubmissionElements;
  position?: WorkflowNodePosition;
  enabled?: boolean;
  provider: string;
  model: string;
  status: NodeStatus;
  summary: string;
  output: string;
  prompt: string;
  retry: string;
  approval: string;
};

export type WorkflowNodePosition = {
  x: number;
  y: number;
};

export type WorkflowEdge = {
  id: string;
  source: string;
  target: string;
};

export type VideoSubmissionElements = {
  includeApprovedPrompt: boolean;
  includeVideoPrompt: boolean;
  includeReferencePrompt: boolean;
  includeStoryboardText: boolean;
  includeReferenceImage: boolean;
  includeStoryboardImage: boolean;
  includeProjectAssets: boolean;
  includeNodeAssets: boolean;
};

export type Project = {
  id: string;
  name: string;
  templateId: string;
  templateName: string;
  browserTargetId?: string | null;
  workflowStartNodeId?: string | null;
  deletedNodeIds?: string[];
  createdAt: string;
  updatedAt: string;
  status: ProjectStatus;
  lastRun: string;
  nextAction: string;
  brief: Brief;
  assets: Asset[];
  promptVersions: PromptVersion[];
  outputs: OutputArtifact[];
  recentActivity: RecentActivity[];
  logs: ProjectLog[];
  workflowNodes: WorkflowNode[];
  workflowEdges: WorkflowEdge[];
};

export type TemplateDefinition = {
  id: string;
  name: string;
  description: string;
  recommendedFor: string;
  connectors: string[];
  stages: string[];
};

export type Connector = {
  id: string;
  name: string;
  icon: string;
  type: string;
  status: ConnectorStatus;
  keyState: string;
  lastTest: string;
  summary: string;
  detail: string;
  capabilities: string[];
  diagnostics: string[];
  executionMode?: "live" | "simulation" | "manual";
  requiredEnv?: string[];
};

export type RunStep = {
  nodeId: string;
  status: "queued" | "running" | "completed" | "blocked" | "failed" | "pending";
  note: string;
};

export type RunRecord = {
  id: string;
  projectId: string;
  projectName: string;
  scope: string;
  status: RunStatus;
  startedAt: string;
  finishedAt: string | null;
  currentNodeId: string | null;
  summary: string;
  steps: RunStep[];
};

export type ProjectFormModal = {
  type: "project-form";
  mode: "create" | "edit";
  templateId: string;
  projectId: string | null;
};

export type AssetFormModal = {
  type: "asset-form";
  projectId: string | null;
  nodeId?: string | null;
};

export type TemplateFormModal = {
  type: "template-form";
  projectId: string | null;
};

export type BrowserTargetFormModal = {
  type: "browser-target-form";
  mode: "create" | "edit" | "duplicate";
  targetId: string | null;
};

export type ConnectorProfileFormModal = {
  type: "connector-profile-form";
  connectorId: "openai" | "gemini" | "image";
};

export type ApprovalFormModal = {
  type: "approval-form";
  projectId: string;
  runId: string;
  nodeId: string;
  draft: string;
};

export type ModalState =
  | ProjectFormModal
  | AssetFormModal
  | TemplateFormModal
  | BrowserTargetFormModal
  | ConnectorProfileFormModal
  | ApprovalFormModal
  | null;

export type UIState = {
  page: PageId;
  currentProjectId: string | null;
  selectedNodeId: string | null;
  selectedOutputId: string | null;
  compareOutputId: string | null;
  selectedConnectorId: string | null;
  selectedRunId: string | null;
  outputFilter: "all" | OutputType;
  logFilter: "all" | "info" | "warn";
  workflowMode: "pipeline" | "canvas";
  modal: ModalState;
};

export type SettingsState = {
  compactNavigation: boolean;
  densePanels: boolean;
  rememberLastProject: boolean;
  defaultBrowserTargetId: string;
  themeMode: ThemeMode;
};

export type PersistedState = {
  version: number;
  ui: UIState;
  data: {
    projects: Project[];
    templates: TemplateDefinition[];
    connectors: Connector[];
    runs: RunRecord[];
    settings: SettingsState;
  };
};

type OutputSeed = Omit<OutputArtifact, "id"> & { id?: string };

export type TextExecutionResult = {
  mode: "live" | "simulation";
  provider: string;
  model: string;
  text: string | null;
  diagnostic?: string | null;
};

export type TextNodeExecutor = (input: {
  connectorId: "openai" | "gemini";
  model: string;
  prompt: string;
  instructions?: string;
  maxOutputTokens?: number;
}) => Promise<TextExecutionResult | null>;

export type MediaExecutionResult = {
  mode: "live" | "simulation" | "manual";
  provider: string;
  model: string;
  summary: string;
  output: string;
  diagnostics?: string[];
  manualPlan?: {
    targetName?: string | null;
    portalName?: string | null;
    targetUrl?: string | null;
    docsUrl?: string | null;
    prompt?: string | null;
    assetLines?: string[];
    steps?: string[];
  } | null;
  artifactFile?: {
    fileName?: string | null;
    mimeType?: string | null;
    publicUrl?: string | null;
    sizeBytes?: number | null;
    storedPath?: string | null;
  } | null;
};

export type ImageExecutionResult = MediaExecutionResult;
export type VideoExecutionResult = MediaExecutionResult;

export type ImageNodeExecutor = (input: {
  connectorId: "image" | "browser";
  assets: Asset[];
  model: string;
  projectId: string;
  projectName: string;
  prompt: string;
  referencePrompt: string;
  runId: string;
  storyboard: string;
  targetId?: string | null;
}) => Promise<ImageExecutionResult | null>;

export type VideoNodeExecutor = (input: {
  approvedPrompt: string;
  assets: Asset[];
  model: string;
  projectId: string;
  projectName: string;
  prompt: string;
  referencePrompt: string;
  runId: string;
  storyboard: string;
  targetId?: string | null;
  videoPrompt: string;
}) => Promise<VideoExecutionResult | null>;

export function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function formatDateTime(input: Date | string | number = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatTime(input: Date | string | number = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function uniqueId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

export function defaultBrowserTargetForTemplate(templateId?: string | null) {
  return templateId === "tpl-prompt-stack" ? "nano-banana-pro" : "seedance-2";
}

export function defaultVideoSubmissionElements(): VideoSubmissionElements {
  return {
    includeApprovedPrompt: true,
    includeVideoPrompt: true,
    includeReferencePrompt: true,
    includeStoryboardText: true,
    includeReferenceImage: true,
    includeStoryboardImage: true,
    includeProjectAssets: true,
    includeNodeAssets: true
  };
}

export function ensureVideoSubmissionElements(
  input?: Partial<VideoSubmissionElements> | null
): VideoSubmissionElements {
  return {
    ...defaultVideoSubmissionElements(),
    ...(input || {})
  };
}

function isImageBrowserNode(nodeId?: string | null) {
  return (
    nodeId === "reference_image_generation" ||
    nodeId === "storyboard_image_generation"
  );
}

function isBrowserWorkflowNode(nodeId?: string | null) {
  return isImageBrowserNode(nodeId) || nodeId === "video_generation";
}

function defaultBrowserTargetForNode(
  nodeId?: string | null,
  fallbackBrowserTargetId?: string | null
) {
  if (isImageBrowserNode(nodeId)) {
    return "nano-banana-pro";
  }
  if (nodeId === "video_generation") {
    return fallbackBrowserTargetId || "seedance-2";
  }
  return null;
}

const DEFAULT_WORKFLOW_POSITIONS: Record<string, WorkflowNodePosition> = {
  project_input: { x: 80, y: 220 },
  reference_prompt_generation: { x: 380, y: 80 },
  reference_image_generation: { x: 720, y: 80 },
  script_storyboard_generation: { x: 380, y: 360 },
  storyboard_image_generation: { x: 720, y: 360 },
  video_prompt_generation: { x: 1060, y: 220 },
  review_and_edit: { x: 1400, y: 220 },
  video_generation: { x: 1740, y: 220 },
  export_bundle: { x: 2080, y: 220 }
};

const DEFAULT_WORKFLOW_EDGE_PAIRS = [
  ["project_input", "reference_prompt_generation"],
  ["project_input", "script_storyboard_generation"],
  ["reference_prompt_generation", "reference_image_generation"],
  ["reference_prompt_generation", "video_prompt_generation"],
  ["script_storyboard_generation", "storyboard_image_generation"],
  ["script_storyboard_generation", "video_prompt_generation"],
  ["reference_image_generation", "video_generation"],
  ["script_storyboard_generation", "video_generation"],
  ["storyboard_image_generation", "video_generation"],
  ["video_prompt_generation", "review_and_edit"],
  ["review_and_edit", "video_generation"],
  ["video_generation", "export_bundle"]
] as const;

export function resolveWorkflowEdgeId(source: string, target: string) {
  return `edge-${source}-${target}`;
}

function getDefaultWorkflowNodePosition(
  nodeId?: string | null,
  index = 0
): WorkflowNodePosition {
  if (nodeId && DEFAULT_WORKFLOW_POSITIONS[nodeId]) {
    return { ...DEFAULT_WORKFLOW_POSITIONS[nodeId] };
  }

  return {
    x: 120 + (index % 4) * 320,
    y: 120 + Math.floor(index / 4) * 220
  };
}

function ensureWorkflowNodePosition(
  position: Partial<WorkflowNodePosition> | null | undefined,
  nodeId?: string | null,
  index = 0
) {
  const fallback = getDefaultWorkflowNodePosition(nodeId, index);
  return {
    x:
      typeof position?.x === "number" && Number.isFinite(position.x)
        ? position.x
        : fallback.x,
    y:
      typeof position?.y === "number" && Number.isFinite(position.y)
        ? position.y
        : fallback.y
  };
}

export function createWorkflowEdges(
  nodes: Array<Pick<WorkflowNode, "id">> = createWorkflowNodeSeeds()
): WorkflowEdge[] {
  const nodeIds = new Set(nodes.map((node) => node.id));
  return DEFAULT_WORKFLOW_EDGE_PAIRS.filter(
    ([source, target]) => nodeIds.has(source) && nodeIds.has(target)
  ).map(([source, target]) => ({
    id: resolveWorkflowEdgeId(source, target),
    source,
    target
  }));
}

function ensureWorkflowEdges(
  edges: unknown,
  nodes: WorkflowNode[]
): WorkflowEdge[] {
  const availableNodeIds = new Set(nodes.map((node) => node.id));
  const sourceEdges = Array.isArray(edges) && edges.length ? edges : createWorkflowEdges(nodes);
  const deduped = new Map<string, WorkflowEdge>();

  sourceEdges.forEach((edge, index) => {
    if (!edge || typeof edge !== "object") {
      return;
    }
    const source =
      typeof (edge as WorkflowEdge).source === "string"
        ? (edge as WorkflowEdge).source
        : "";
    const target =
      typeof (edge as WorkflowEdge).target === "string"
        ? (edge as WorkflowEdge).target
        : "";
    if (
      !source ||
      !target ||
      source === target ||
      !availableNodeIds.has(source) ||
      !availableNodeIds.has(target)
    ) {
      return;
    }
    const id =
      typeof (edge as WorkflowEdge).id === "string" &&
      (edge as WorkflowEdge).id.trim()
        ? (edge as WorkflowEdge).id
        : resolveWorkflowEdgeId(source, target) || `edge-${index}`;
    deduped.set(`${source}:${target}`, {
      id,
      source,
      target
    });
  });

  return Array.from(deduped.values());
}

export function resolveWorkflowStartNodeId(
  nodes: WorkflowNode[],
  preferredId?: string | null
) {
  if (
    preferredId &&
    nodes.some((node) => node.id === preferredId && node.enabled !== false)
  ) {
    return preferredId;
  }

  return (
    nodes.find((node) => node.enabled !== false)?.id || nodes[0]?.id || null
  );
}

export function getNodeConnectorOptions(nodeId: string) {
  if (isImageBrowserNode(nodeId)) {
    return [
      {
        id: "image",
        label: "图片生成",
        provider: "图片生成",
        defaultModel: "gpt-image-1.5"
      },
      {
        id: "browser",
        label: "浏览器自动化",
        provider: "浏览器自动化",
        defaultModel: "Nano Banana Pro"
      }
    ];
  }

  if (
    nodeId === "reference_prompt_generation" ||
    nodeId === "script_storyboard_generation" ||
    nodeId === "video_prompt_generation"
  ) {
    return [
      {
        id: "openai",
        label: "OpenAI",
        provider: "OpenAI",
        defaultModel: "gpt-5.2"
      },
      {
        id: "gemini",
        label: "Gemini",
        provider: "Gemini",
        defaultModel: "gemini-3.1-pro-preview"
      }
    ];
  }

  if (isBrowserWorkflowNode(nodeId)) {
    return [
      {
        id: "browser",
        label: "浏览器自动化",
        provider: "浏览器自动化",
        defaultModel: "浏览器目标"
      }
    ];
  }

  if (nodeId === "review_and_edit") {
    return [
      {
        id: "manual",
        label: "人工审核",
        provider: "人工审核",
        defaultModel: "内联编辑器"
      }
    ];
  }

  return [
    {
      id: "workspace",
      label: "本地工作区",
      provider: "本地工作区",
      defaultModel: "本地执行"
    }
  ];
}

export function defaultConnectorForNode(nodeId: string) {
  return getNodeConnectorOptions(nodeId)[0]?.id || "workspace";
}

export function applyNodeConnectorPreset(
  node: WorkflowNode,
  connectorId?: string | null,
  fallbackBrowserTargetId?: string | null
) {
  const normalizedConnectorId =
    String(connectorId || defaultConnectorForNode(node.id)).trim() ||
    defaultConnectorForNode(node.id);
  const option =
    getNodeConnectorOptions(node.id).find(
      (item) => item.id === normalizedConnectorId
    ) || getNodeConnectorOptions(node.id)[0];

  node.connectorId = option.id;
  node.assetIds = Array.isArray(node.assetIds) ? node.assetIds : [];
  node.provider = option.provider;
  if (!String(node.model || "").trim()) {
    node.model = option.defaultModel;
  }
  if (node.id === "video_generation") {
    node.submissionElements = ensureVideoSubmissionElements(
      node.submissionElements
    );
  } else {
    node.submissionElements = undefined;
  }

  if (isBrowserWorkflowNode(node.id)) {
    node.browserTargetId =
      typeof node.browserTargetId === "string" && node.browserTargetId
        ? node.browserTargetId
        : defaultBrowserTargetForNode(node.id, fallbackBrowserTargetId);
  } else {
    node.browserTargetId = null;
  }
}

function createWorkflowNodeSeeds(): WorkflowNode[] {
  const seeds: WorkflowNode[] = [
    {
      id: "project_input",
      title: "项目输入",
      type: "输入节点",
      connectorId: "workspace",
      browserTargetId: null,
      enabled: true,
      provider: "本地工作区",
      model: "素材库",
      status: "idle",
      summary: "等待整理项目需求和素材。",
      output: "尚未生成标准化变量。",
      prompt: "收集项目需求、整理上传素材，并生成下游提示词可复用的标准变量。",
      retry: "手动",
      approval: "否",
      position: getDefaultWorkflowNodePosition("project_input")
    },
    {
      id: "reference_prompt_generation",
      title: "参考图提示词",
      type: "提示词节点",
      connectorId: "openai",
      browserTargetId: null,
      enabled: true,
      provider: "OpenAI",
      model: "gpt-5.2",
      status: "idle",
      summary: "尚未生成参考图提示词。",
      output: "这里会显示参考图提示词。",
      prompt:
        "根据需求和上传素材生成简洁但视觉细节充足的参考图提示词，保留高级感、材质细节和镜头意图。",
      retry: "自动重试 2 次",
      approval: "可选",
      position: getDefaultWorkflowNodePosition("reference_prompt_generation")
    },
    {
      id: "reference_image_generation",
      title: "参考图生成",
      type: "生成节点",
      connectorId: "image",
      browserTargetId: null,
      enabled: true,
      provider: "图片生成",
      model: "gpt-image-1.5",
      status: "idle",
      summary: "尚未生成参考图。",
      output: "这里会显示参考图结果或手动任务单。",
      prompt:
        "根据参考图提示词和上传素材生成一张高质量参考图，用于锁定风格、材质、构图和主体细节。",
      retry: "手动或连接器恢复后重试",
      approval: "可选",
      position: getDefaultWorkflowNodePosition("reference_image_generation")
    },
    {
      id: "script_storyboard_generation",
      title: "脚本与分镜",
      type: "脚本节点",
      connectorId: "gemini",
      browserTargetId: null,
      enabled: true,
      provider: "Gemini",
      model: "gemini-3.1-pro-preview",
      status: "idle",
      summary: "尚未生成分镜草稿。",
      output: "这里会显示分镜结构。",
      prompt:
        "生成简短的场景结构，包含镜头意图、节奏、机位运动以及旁白或字幕节拍。",
      retry: "自动重试 1 次",
      approval: "是",
      position: getDefaultWorkflowNodePosition("script_storyboard_generation")
    },
    {
      id: "storyboard_image_generation",
      title: "分镜图生成",
      type: "生成节点",
      connectorId: "image",
      browserTargetId: null,
      enabled: true,
      provider: "图片生成",
      model: "gpt-image-1.5",
      status: "idle",
      summary: "尚未生成分镜图。",
      output: "这里会显示关键分镜图结果或手动任务单。",
      prompt:
        "根据分镜描述生成关键镜头分镜图，要求风格统一、镜头意图明确，并能作为后续视频生成的视觉参考。",
      retry: "手动或连接器恢复后重试",
      approval: "可选",
      position: getDefaultWorkflowNodePosition("storyboard_image_generation")
    },
    {
      id: "video_prompt_generation",
      title: "视频提示词",
      type: "提示词节点",
      connectorId: "openai",
      browserTargetId: null,
      enabled: true,
      provider: "OpenAI",
      model: "gpt-5.2",
      status: "idle",
      summary: "尚未生成合并后的视频提示词。",
      output: "这里会显示合并后的提示词包。",
      prompt:
        "将参考图提示词和分镜结构合并成一个完整的视频生成提示词，包含镜头、光线、运动、氛围和产品细节描述。",
      retry: "自动重试 2 次",
      approval: "是",
      position: getDefaultWorkflowNodePosition("video_prompt_generation")
    },
    {
      id: "review_and_edit",
      title: "审核与修改",
      type: "审核节点",
      connectorId: "manual",
      browserTargetId: null,
      enabled: true,
      provider: "人工审核",
      model: "内联编辑器",
      status: "idle",
      summary: "当前没有待审核内容。",
      output: "这里会显示审核通过的提示词包。",
      prompt: "在这里暂停执行，等待操作者审核、修改并确认合并后的提示词包。",
      retry: "手动",
      approval: "必需",
      position: getDefaultWorkflowNodePosition("review_and_edit")
    },
    {
      id: "video_generation",
      title: "视频生成",
      type: "生成节点",
      connectorId: "browser",
      browserTargetId: null,
      enabled: true,
      provider: "浏览器自动化",
      model: "Seedance 2.0",
      status: "idle",
      summary: "尚未提交视频渲染任务。",
      output: "这里会显示视频生成结果。",
      prompt:
        "将审核通过的提示词包和参考素材上传到目标视频工具，提交任务，等待完成后下载结果。",
      retry: "手动或连接器恢复后重试",
      approval: "否",
      position: getDefaultWorkflowNodePosition("video_generation")
    },
    {
      id: "export_bundle",
      title: "导出包",
      type: "导出节点",
      connectorId: "workspace",
      browserTargetId: null,
      enabled: true,
      provider: "本地工作区",
      model: "打包器",
      status: "idle",
      summary: "尚未导出可移植项目包。",
      output: "这里会显示导出清单。",
      prompt:
        "将选中的产出、提示词版本链路、连接器诊断和运行元数据打包成一个可移植项目包。",
      retry: "自动重试 1 次",
      approval: "否",
      position: getDefaultWorkflowNodePosition("export_bundle")
    }
  ];

  return seeds.map<WorkflowNode>((node) => ({
    assetIds: [],
    submissionElements:
      node.id === "video_generation"
        ? defaultVideoSubmissionElements()
        : undefined,
    ...node
  }));
}

export function createWorkflowNodes(): WorkflowNode[] {
  return createWorkflowNodeSeeds().map((node) => ({ ...node }));
}

export function ensureWorkflowNodeShape(
  node?: Partial<WorkflowNode> | null,
  fallbackBrowserTargetId?: string | null
): WorkflowNode {
  const defaults = createWorkflowNodeSeeds();
  const fallbackIndex = defaults.findIndex((item) => item.id === node?.id);
  const fallback =
    defaults.find((item) => item.id === node?.id) || defaults[0];
  const next = {
    ...fallback,
    ...(node || {})
  } as WorkflowNode;

  next.enabled = node?.enabled !== false;
  next.assetIds = Array.isArray(node?.assetIds)
    ? node!.assetIds!.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0
      )
    : [];
  next.connectorId =
    typeof node?.connectorId === "string" && node.connectorId
      ? node.connectorId
      : defaultConnectorForNode(next.id);
  if (
    isImageBrowserNode(next.id) &&
    (next.connectorId === "openai" || next.connectorId === "gemini")
  ) {
    next.connectorId = "image";
  }
  next.browserTargetId =
    typeof node?.browserTargetId === "string" && node.browserTargetId
      ? node.browserTargetId
      : isBrowserWorkflowNode(next.id)
        ? defaultBrowserTargetForNode(next.id, fallbackBrowserTargetId)
        : null;

  applyNodeConnectorPreset(
    next,
    next.connectorId,
    fallbackBrowserTargetId || null
  );
  next.position = ensureWorkflowNodePosition(
    node?.position,
    next.id,
    fallbackIndex >= 0 ? fallbackIndex : defaults.length
  );

  return next;
}

export function createOutputArtifact(seed: OutputSeed): OutputArtifact {
  return {
    id: seed.id || uniqueId("out"),
    publicUrl: null,
    storedPath: null,
    sizeBytes: null,
    mimeType: null,
    ...seed
  };
}

function createDemoImageDataUrl(title: string, accent: string) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#0f172a" />
          <stop offset="100%" stop-color="${accent}" />
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)" />
      <rect x="72" y="72" width="1136" height="576" rx="36" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" />
      <text x="96" y="170" fill="#e2e8f0" font-size="34" font-family="Inter, PingFang SC, sans-serif">AI Workflow Hub Demo</text>
      <text x="96" y="260" fill="#ffffff" font-size="66" font-weight="700" font-family="Inter, PingFang SC, sans-serif">${title}</text>
      <text x="96" y="332" fill="#cbd5e1" font-size="28" font-family="Inter, PingFang SC, sans-serif">本地示例图，仅用于预览流程结构。</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function inferOutputTypeFromMimeType(
  mimeType?: string | null,
  fallback: OutputType = "video"
): OutputType {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized.startsWith("image/")) {
    return "image";
  }
  if (normalized.startsWith("video/")) {
    return "video";
  }
  if (normalized) {
    return "file";
  }
  return fallback;
}

export function mutateNode(
  nodes: WorkflowNode[],
  nodeId: string,
  patch: Partial<WorkflowNode>
) {
  const node = nodes.find((item) => item.id === nodeId);
  if (node) {
    Object.assign(node, patch);
  }
}

function createPerfumeProject(): Project {
  const workflowNodes = createWorkflowNodes();
  const workflowEdges = createWorkflowEdges(workflowNodes);
  mutateNode(workflowNodes, "project_input", {
    status: "complete",
    summary: "已完成需求标准化。",
    output: "已从 4 个素材中提取目标、受众、渠道、方向和 CTA 变量。"
  });
  mutateNode(workflowNodes, "reference_prompt_generation", {
    status: "complete",
    summary: "参考图提示词 v3 已生成并保存。",
    output: "暖金属高光、高级香氛广告构图、克制镜头调度。"
  });
  mutateNode(workflowNodes, "reference_image_generation", {
    status: "complete",
    summary: "参考图已生成。",
    output: "已输出一张锁定光线与材质方向的参考图。"
  });
  mutateNode(workflowNodes, "script_storyboard_generation", {
    status: "complete",
    summary: "分镜 v2 已通过审核。",
    output: "3 段式分镜：钩子开场、材质特写、品牌收束。"
  });
  mutateNode(workflowNodes, "storyboard_image_generation", {
    status: "complete",
    summary: "分镜图已生成。",
    output: "已输出关键镜头分镜图，可直接用于后续视频生成参考。"
  });
  mutateNode(workflowNodes, "video_prompt_generation", {
    status: "complete",
    summary: "合并提示词包已生成。",
    output: "已整合视觉提示词、镜头语法与品牌语气。"
  });
  mutateNode(workflowNodes, "review_and_edit", {
    status: "complete",
    summary: "人工审核已完成。",
    output: "CTA 文案已收紧，并保留高级感镜头语言。"
  });
  mutateNode(workflowNodes, "video_generation", {
    status: "blocked",
    summary: "浏览器连接器待修复。",
    output: "上次执行发现上传选择器发生变化。"
  });

  return {
    id: "proj-01",
    name: "香水故事发布片",
    templateId: "tpl-video-launch",
    templateName: "视频发布流程",
    browserTargetId: "seedance-2",
    createdAt: "2026-03-11 17:42",
    updatedAt: "2026-03-12 10:18",
    status: "needs-fix",
    lastRun: "2026-03-12 10:18",
    nextAction: "先修复“视频生成”，再继续重跑。",
    brief: {
      goal: "产出一支用于新品香水发布的高级质感短片，强调材质、光影和品牌收束。",
      audience: "关注审美和质感表达的高端消费人群。",
      channel: "小红书 / Instagram Reels",
      direction: "暖金属、玻璃折射、克制而有张力的电影化语气。"
    },
    assets: [
      {
        id: uniqueId("asset"),
        type: "PDF",
        name: "brand-brief.pdf",
        note: "目标、定位和 CTA"
      },
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "bottle-reference-01.png",
        note: "主视觉瓶身角度参考"
      },
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "moodboard-metal-texture.jpg",
        note: "暖金属高光质感参考"
      },
      {
        id: uniqueId("asset"),
        type: "TXT",
        name: "voiceover-notes.txt",
        note: "节奏和情绪备注"
      }
    ],
    promptVersions: [
      { name: "参考图提示词", version: 3, note: "已根据最新需求更新。" },
      { name: "分镜草稿", version: 2, note: "开头钩子已加强。" },
      { name: "审核通过提示词包", version: 1, note: "人工确认通过。" }
    ],
    outputs: [
      createOutputArtifact({
        id: "out-001",
        title: "参考图提示词 v3",
        type: "text",
        node: "reference_prompt_generation",
        run: "run-204",
        createdAt: "2026-03-12 09:58",
        provider: "OpenAI",
        model: "gpt-5.2",
        preferred: true,
        summary: "用于生成香水参考视觉的高质感提示词。",
        content:
          "高端香水广告，暖金属高光，玻璃折射，微距材质，深色背景中的克制镜头运动。"
      }),
      createOutputArtifact({
        id: "out-002",
        title: "参考图结果 #1",
        type: "image",
        node: "reference_image_generation",
        run: "run-204",
        createdAt: "2026-03-12 10:01",
        provider: "浏览器自动化",
        model: "Nano Banana Pro",
        preferred: true,
        summary: "锁定暖金属高光与瓶身构图的参考图。",
        content: createDemoImageDataUrl("香水参考图", "#b45309"),
        publicUrl: createDemoImageDataUrl("香水参考图", "#b45309"),
        mimeType: "image/png"
      }),
      createOutputArtifact({
        id: "out-003",
        title: "分镜草稿 v2",
        type: "text",
        node: "script_storyboard_generation",
        run: "run-204",
        createdAt: "2026-03-12 10:05",
        provider: "Gemini",
        model: "gemini-3.1-pro-preview",
        preferred: true,
        summary: "三段式分镜结构，节奏明确。",
        content:
          "镜头 1: 钩子开场；镜头 2: 材质与瓶身细节；镜头 3: 品牌落版与 CTA。"
      }),
      createOutputArtifact({
        id: "out-004",
        title: "分镜图结果 #1",
        type: "image",
        node: "storyboard_image_generation",
        run: "run-204",
        createdAt: "2026-03-12 10:08",
        provider: "浏览器自动化",
        model: "Nano Banana Pro",
        preferred: true,
        summary: "关键镜头分镜图，已锁定镜头节奏与主体位置。",
        content: createDemoImageDataUrl("香水分镜图", "#1d4ed8"),
        publicUrl: createDemoImageDataUrl("香水分镜图", "#1d4ed8"),
        mimeType: "image/png"
      }),
      createOutputArtifact({
        id: "out-005",
        title: "审核通过提示词包 v1",
        type: "text",
        node: "review_and_edit",
        run: "run-204",
        createdAt: "2026-03-12 10:12",
        provider: "人工审核",
        model: "内联编辑器",
        preferred: true,
        summary: "已确认通过的合并提示词包。",
        content: "保留高级电影感，减少冗余形容词，强化结尾品牌 CTA 的清晰度。"
      }),
      createOutputArtifact({
        id: "out-006",
        title: "视频产出 #2",
        type: "video",
        node: "video_generation",
        run: "run-203",
        createdAt: "2026-03-12 09:14",
        provider: "浏览器自动化",
        model: "Seedance 2.0",
        preferred: true,
        summary: "上一版视频已下载，可继续比较。",
        content: "video://perfume-story-02"
      })
    ],
    recentActivity: [
      {
        time: "10:18",
        title: "流程被阻塞",
        note: "浏览器连接器待人工检查上传选择器。"
      },
      { time: "10:12", title: "审核已完成", note: "CTA 文案已由人工收紧。" },
      { time: "10:05", title: "分镜更新", note: "第二版开场镜头已增强吸引力。" }
    ],
    logs: [
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:18",
        level: "warn",
        message: "浏览器自动化健康检查发现上传选择器发生变化。"
      },
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:12",
        level: "info",
        message: "审核节点完成，已保存审核通过的提示词包。"
      },
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:05",
        level: "info",
        message: "分镜草稿 v2 已生成并标记为通过。"
      }
    ],
    workflowNodes,
    workflowEdges
  };
}

function createWinterProject(): Project {
  const workflowNodes = createWorkflowNodes();
  const workflowEdges = createWorkflowEdges(workflowNodes);
  mutateNode(workflowNodes, "project_input", {
    status: "complete",
    summary: "已完成冬季活动需求梳理。",
    output: "已提取优惠信息、活动时间和竖屏投放要求。"
  });
  mutateNode(workflowNodes, "reference_prompt_generation", {
    status: "complete",
    summary: "参考图提示词 v1 已生成。",
    output: "热饮蒸汽、冬季氛围与价格信息结合。"
  });
  mutateNode(workflowNodes, "reference_image_generation", {
    status: "complete",
    summary: "参考图已生成。",
    output: "已输出首版热饮氛围参考图。"
  });
  mutateNode(workflowNodes, "script_storyboard_generation", {
    status: "blocked",
    summary: "分镜在审核中被退回。",
    output: "开场钩子不够强，需要更快进入产品利益点。"
  });
  mutateNode(workflowNodes, "video_generation", {
    enabled: false,
    summary: "当前模板默认跳过最终媒体生成。",
    output: "如需视频生成，可在流程页重新启用该节点。"
  });

  return {
    id: "proj-02",
    name: "冬季饮品短片",
    templateId: "tpl-social-ad",
    templateName: "社媒广告流程",
    browserTargetId: "seedance-2",
    createdAt: "2026-03-10 15:06",
    updatedAt: "2026-03-11 18:22",
    status: "needs-fix",
    lastRun: "2026-03-11 18:22",
    nextAction: "先修改“脚本与分镜”，再继续执行。",
    brief: {
      goal: "为冬季热饮活动生成一支竖屏广告，突出折扣、温暖氛围和快速转化。",
      audience: "18-30 岁、追求即时消费和社媒优惠信息的人群。",
      channel: "抖音 / Reels",
      direction: "温暖蒸汽、快速切镜、价格利益点清晰前置。"
    },
    assets: [
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "drink-reference.jpg",
        note: "主产品构图参考"
      },
      {
        id: uniqueId("asset"),
        type: "TXT",
        name: "campaign-notes.txt",
        note: "活动优惠与季节文案"
      }
    ],
    promptVersions: [
      { name: "参考图提示词", version: 1, note: "首版已生成。" }
    ],
    outputs: [
      createOutputArtifact({
        id: "out-101",
        title: "参考图提示词 v1",
        type: "text",
        node: "reference_prompt_generation",
        run: "run-180",
        createdAt: "2026-03-11 18:05",
        provider: "OpenAI",
        model: "gpt-5.2",
        preferred: true,
        summary: "首版活动画面提示词。",
        content: "冬季热饮、蒸汽特写、红棕暖调、价格角标提前露出。"
      }),
      createOutputArtifact({
        id: "out-102",
        title: "参考图结果 #1",
        type: "image",
        node: "reference_image_generation",
        run: "run-180",
        createdAt: "2026-03-11 18:09",
        provider: "浏览器自动化",
        model: "Nano Banana Pro",
        preferred: true,
        summary: "用于广告首屏的热饮氛围参考图。",
        content: createDemoImageDataUrl("冬季热饮参考图", "#b91c1c"),
        publicUrl: createDemoImageDataUrl("冬季热饮参考图", "#b91c1c"),
        mimeType: "image/png"
      })
    ],
    recentActivity: [
      {
        time: "18:22",
        title: "审核退回",
        note: "开场镜头吸引力不足，需要改写。"
      }
    ],
    logs: [
      {
        id: uniqueId("log"),
        time: "2026-03-11 18:22",
        level: "warn",
        message: "人工审核退回了分镜草稿，指出开场镜头不够有吸引力。"
      }
    ],
    workflowNodes,
    workflowEdges
  };
}

function createPromptLabProject(): Project {
  const workflowNodes = createWorkflowNodes();
  const workflowEdges = createWorkflowEdges(workflowNodes);
  mutateNode(workflowNodes, "video_generation", {
    enabled: false,
    summary: "当前模板默认聚焦提示词研究。",
    output: "如需最终媒体生成，可在流程页重新启用该节点。"
  });

  return {
    id: "proj-03",
    name: "角色提示词实验室",
    templateId: "tpl-prompt-stack",
    templateName: "提示词堆栈",
    browserTargetId: "nano-banana-pro",
    createdAt: "2026-03-12 08:20",
    updatedAt: "2026-03-12 08:20",
    status: "draft",
    lastRun: "仅草稿",
    nextAction: "先补充素材，再启动第一次运行。",
    brief: {
      goal: "沉淀角色、场景和风格词块，供后续多个项目复用。",
      audience: "内部创意团队。",
      channel: "内部工作台",
      direction: "可扩展、可版本化、便于复用和对比。"
    },
    assets: [],
    promptVersions: [],
    outputs: [],
    recentActivity: [],
    logs: [],
    workflowNodes,
    workflowEdges
  };
}

export function createTemplates(): TemplateDefinition[] {
  return [
    {
      id: "tpl-video-launch",
      name: "视频发布流程",
      description: "适合从参考素材一路推进到最终宣传视频的产品或品牌发布流程。",
      recommendedFor: "高端产品宣传和品牌发布内容",
      connectors: ["openai", "gemini", "image", "browser"],
      stages: [
        "项目输入",
        "参考图提示词",
        "参考图生成",
        "分镜",
        "分镜图生成",
        "视频提示词",
        "审核",
        "视频生成",
        "导出"
      ]
    },
    {
      id: "tpl-social-ad",
      name: "社媒广告流程",
      description: "强调开头吸引力、节奏和 CTA 清晰度的短视频广告流程。",
      recommendedFor: "快速竖屏广告和社媒投放变体",
      connectors: ["openai", "gemini", "image", "browser"],
      stages: [
        "项目输入",
        "参考图提示词",
        "参考图生成",
        "分镜",
        "分镜图生成",
        "审核",
        "导出"
      ]
    },
    {
      id: "tpl-prompt-stack",
      name: "提示词堆栈",
      description:
        "偏研究导向的模板，用于构建分层提示词资产，不强依赖最终视频渲染。",
      recommendedFor: "提示词探索、风格系统和角色实验室",
      connectors: ["openai", "gemini", "image", "browser"],
      stages: [
        "项目输入",
        "参考图提示词",
        "参考图生成",
        "分镜",
        "分镜图生成",
        "视频提示词",
        "审核"
      ]
    }
  ];
}

export function createConnectors(): Connector[] {
  return [
    {
      id: "openai",
      name: "OpenAI 接口",
      icon: "OA",
      type: "API 连接器",
      status: "healthy",
      keyState: "已配置",
      lastTest: "2026-03-12 10:12",
      summary: "适合接入需要 OpenAI 兼容协议的文本节点。",
      detail:
        "当前任何文本节点都可以切换到这个连接器。支持多个 OpenAI 最新文本模型，以及自定义 OpenAI 兼容 Base URL。",
      capabilities: ["文本生成", "结构化输出", "长任务执行", "提示词改写"],
      diagnostics: ["凭据检查通过", "首选模型可用", "当前无节流告警"],
      executionMode: "simulation",
      requiredEnv: ["OPENAI_API_KEY", "OPENAI_BASE_URL", "OPENAI_MODEL"]
    },
    {
      id: "gemini",
      name: "Gemini 接口",
      icon: "GM",
      type: "API 连接器",
      status: "healthy",
      keyState: "已配置",
      lastTest: "2026-03-12 10:11",
      summary: "适合接入需要 Gemini 或兼容网关的文本节点。",
      detail:
        "当前任何文本节点都可以切换到这个连接器。支持多个 Gemini 最新文本模型，以及自定义 Gemini / 兼容网关 Base URL。",
      capabilities: ["长上下文草拟", "场景拆解", "多轮修订", "多模态输入"],
      diagnostics: ["凭据检查通过", "首选模型可用", "长上下文模式可用"],
      executionMode: "simulation",
      requiredEnv: ["GEMINI_API_KEY", "GEMINI_BASE_URL", "GEMINI_MODEL"]
    },
    {
      id: "image",
      name: "图片生成",
      icon: "IG",
      type: "图像 API 连接器",
      status: "warning",
      keyState: "未配置",
      lastTest: "尚未测试",
      summary: "为参考图和分镜图节点提供专用的图片 API 连接器。",
      detail:
        "在设置页单独配置图片生成的 Base URL、API Key、协议和模型。图片节点可在图片生成与浏览器自动化之间切换。",
      capabilities: ["图像生成", "参考图生成", "分镜图生成", "多模态输入"],
      diagnostics: ["可独立于文本连接器配置图片 API。"],
      executionMode: "simulation",
      requiredEnv: ["IMAGE_API_KEY", "IMAGE_BASE_URL", "IMAGE_MODEL"]
    },
    {
      id: "browser",
      name: "浏览器自动化",
      icon: "BA",
      type: "兜底连接器",
      status: "warning",
      keyState: "会话已附加",
      lastTest: "2026-03-12 09:42",
      summary: "为没有稳定公开 API 的工具提供兜底接入方式。",
      detail:
        "通过已登录浏览器配置文件执行上传、点击、等待和下载自动化。由于第三方 UI 可能变化，这类连接器应保持隔离。",
      capabilities: [
        "上传文件",
        "执行脚本化界面操作",
        "采集截图",
        "下载产出文件"
      ],
      diagnostics: [
        "登录会话仍然有效",
        "已支持多目标预设切换",
        "下一批任务前建议先执行健康检查"
      ],
      executionMode: "manual",
      requiredEnv: [
        "PLAYWRIGHT_TARGETS_DIR",
        "PLAYWRIGHT_DEFAULT_TARGET_ID",
        "BROWSER_AUTOMATION_COMMAND"
      ]
    }
  ];
}

export function createRuns(): RunRecord[] {
  return [
    {
      id: "run-204",
      projectId: "proj-01",
      projectName: "香水故事发布片",
      scope: "整条流程",
      status: "blocked",
      startedAt: "2026-03-12 09:56",
      finishedAt: "2026-03-12 10:18",
      currentNodeId: "video_generation",
      summary: "浏览器连接器未校验，流程在视频生成前被阻塞。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词 v3 已保存。"
        },
        {
          nodeId: "reference_image_generation",
          status: "completed",
          note: "参考图结果已生成。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "completed",
          note: "分镜 v2 已通过。"
        },
        {
          nodeId: "storyboard_image_generation",
          status: "completed",
          note: "关键分镜图已生成。"
        },
        {
          nodeId: "video_prompt_generation",
          status: "completed",
          note: "合并提示词包已生成。"
        },
        {
          nodeId: "review_and_edit",
          status: "completed",
          note: "人工审核已保存。"
        },
        {
          nodeId: "video_generation",
          status: "blocked",
          note: "连接器健康检查失败。"
        }
      ]
    },
    {
      id: "run-203",
      projectId: "proj-01",
      projectName: "香水故事发布片",
      scope: "整条流程",
      status: "completed",
      startedAt: "2026-03-12 08:58",
      finishedAt: "2026-03-12 09:14",
      currentNodeId: "export_bundle",
      summary: "上一版渲染已完成，产出可用但还不是最终版本。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词已生成。"
        },
        {
          nodeId: "reference_image_generation",
          status: "completed",
          note: "参考图结果已生成。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "completed",
          note: "分镜已生成。"
        },
        {
          nodeId: "storyboard_image_generation",
          status: "completed",
          note: "分镜图已生成。"
        },
        {
          nodeId: "video_prompt_generation",
          status: "completed",
          note: "视频提示词已合并。"
        },
        {
          nodeId: "review_and_edit",
          status: "completed",
          note: "人工审核已保存。"
        },
        {
          nodeId: "video_generation",
          status: "completed",
          note: "视频产出 #2 已下载。"
        }
      ]
    },
    {
      id: "run-180",
      projectId: "proj-02",
      projectName: "冬季饮品短片",
      scope: "整条流程",
      status: "failed",
      startedAt: "2026-03-11 17:58",
      finishedAt: "2026-03-11 18:22",
      currentNodeId: "script_storyboard_generation",
      summary: "首版分镜因开头钩子过弱而在人工审核中被退回。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词 v1 已保存。"
        },
        {
          nodeId: "reference_image_generation",
          status: "completed",
          note: "参考图结果已生成。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "failed",
          note: "分镜在审核中被退回。"
        }
      ]
    }
  ];
}

export function createDefaultState(): PersistedState {
  const projects = [
    createPerfumeProject(),
    createWinterProject(),
    createPromptLabProject()
  ];
  const templates = createTemplates();
  const connectors = createConnectors();
  const runs = createRuns();

  return {
    version: APP_VERSION,
    ui: {
      page: "projects",
      currentProjectId: projects[0].id,
      selectedNodeId: "video_generation",
      selectedOutputId: projects[0].outputs[0]?.id || null,
      compareOutputId: null,
      selectedConnectorId: connectors[2].id,
      selectedRunId: runs[0].id,
      outputFilter: "all",
      logFilter: "all",
      workflowMode: "canvas",
      modal: null
    },
    data: {
      projects,
      templates,
      connectors,
      runs,
      settings: {
        compactNavigation: false,
        densePanels: false,
        rememberLastProject: true,
        defaultBrowserTargetId: "seedance-2",
        themeMode: "system"
      }
    }
  };
}

export function ensureProjectShape(project?: Partial<Project> | null): Project {
  const fallback = createPromptLabProject();
  if (!project || typeof project !== "object") {
    return fallback;
  }

  const next = { ...fallback, ...project } as Project;
  next.browserTargetId =
    typeof project.browserTargetId === "string"
      ? project.browserTargetId
      : defaultBrowserTargetForTemplate(
          project.templateId || fallback.templateId
        );
  next.deletedNodeIds = Array.isArray(project.deletedNodeIds)
    ? project.deletedNodeIds.filter(
        (item): item is string =>
          typeof item === "string" && item.trim().length > 0
      )
    : [];
  next.assets = Array.isArray(project.assets) ? project.assets : [];
  next.promptVersions = Array.isArray(project.promptVersions)
    ? project.promptVersions
    : [];
  next.outputs = Array.isArray(project.outputs) ? project.outputs : [];
  next.recentActivity = Array.isArray(project.recentActivity)
    ? project.recentActivity
    : [];
  next.logs = Array.isArray(project.logs) ? project.logs : [];
  const deletedNodeIds = new Set(next.deletedNodeIds);
  const seededNodes = createWorkflowNodes().filter(
    (node) => !deletedNodeIds.has(node.id)
  );
  const existingNodes = Array.isArray(project.workflowNodes)
    ? project.workflowNodes
    : [];
  const seededNodeIds = new Set(seededNodes.map((node) => node.id));
  const existingNodeMap = new Map(existingNodes.map((node) => [node.id, node]));
  next.workflowNodes = [
    ...seededNodes.map((seed) =>
      ensureWorkflowNodeShape(
        {
          ...seed,
          ...(existingNodeMap.get(seed.id) || {})
        },
        next.browserTargetId
      )
    ),
    ...existingNodes
      .filter(
        (node) =>
          node && !seededNodeIds.has(node.id) && !deletedNodeIds.has(node.id)
      )
      .map((node) => ensureWorkflowNodeShape(node, next.browserTargetId))
  ];
  next.workflowEdges = ensureWorkflowEdges(project.workflowEdges, next.workflowNodes);
  next.workflowStartNodeId = resolveWorkflowStartNodeId(
    next.workflowNodes,
    project.workflowStartNodeId || fallback.workflowStartNodeId
  );
  return next;
}

export function getLatestRunForProject(
  state: PersistedState,
  projectId: string
) {
  return state.data.runs.find((run) => run.projectId === projectId) || null;
}

export function deriveProjectStatus(project: Project): ProjectStatus {
  const activeNodes = project.workflowNodes.filter(
    (node) => node.enabled !== false
  );
  if (activeNodes.some((node) => node.status === "blocked")) {
    return "needs-fix";
  }
  if (
    project.outputs.length === 0 &&
    activeNodes.every((node) => node.status === "idle")
  ) {
    return "draft";
  }
  return "active";
}

export function deriveNextAction(project: Project) {
  const activeNodes = project.workflowNodes.filter(
    (node) => node.enabled !== false
  );
  const blocked = activeNodes.find((node) => node.status === "blocked");
  if (blocked) {
    return `先处理“${blocked.title}”，再继续重跑。`;
  }

  const manual = activeNodes.find((node) => node.status === "manual");
  if (manual) {
    return `先在外部工具完成“${manual.title}”，再回到工作台继续。`;
  }

  const pending = activeNodes.find((node) => node.status === "pending");
  if (pending) {
    return `先审核“${pending.title}”，再继续执行。`;
  }

  const idle = activeNodes.find((node) => node.status === "idle");
  if (idle) {
    return `开始执行“${idle.title}”。`;
  }

  return "检查产出结果，或继续导出项目包。";
}

export function syncAllProjects(state: PersistedState) {
  state.data.projects = state.data.projects.map((project) => {
    const next = ensureProjectShape(project);
    const latestRun = getLatestRunForProject(state, next.id);
    next.lastRun = latestRun
      ? latestRun.finishedAt || latestRun.startedAt || "仅草稿"
      : next.lastRun || "仅草稿";
    next.status = deriveProjectStatus(next);
    next.nextAction = deriveNextAction(next);
    next.updatedAt = latestRun
      ? latestRun.finishedAt || latestRun.startedAt || next.updatedAt
      : next.updatedAt;
    return next;
  });
}

export function ensureState(
  input?: Partial<PersistedState> | null,
  options?: { preserveModal?: boolean }
): PersistedState {
  const fallback = createDefaultState();
  const next = deepClone(fallback);

  if (input?.version) {
    next.version = input.version;
  }

  next.data.projects = Array.isArray(input?.data?.projects)
    ? input!.data!.projects!.map((project) => ensureProjectShape(project))
    : fallback.data.projects;
  next.data.templates = Array.isArray(input?.data?.templates)
    ? input!.data!.templates!
    : fallback.data.templates;
  next.data.connectors = Array.isArray(input?.data?.connectors)
    ? input!.data!.connectors!
    : fallback.data.connectors;
  next.data.runs = Array.isArray(input?.data?.runs)
    ? input!.data!.runs!
    : fallback.data.runs;
  next.data.settings = {
    ...fallback.data.settings,
    ...(input?.data?.settings || {})
  };

  next.ui = {
    ...fallback.ui,
    ...(input?.ui || {}),
    modal: options?.preserveModal ? input?.ui?.modal || null : null
  };

  syncAllProjects(next);

  if (
    !next.data.projects.some(
      (project) => project.id === next.ui.currentProjectId
    )
  ) {
    next.ui.currentProjectId = next.data.projects[0]?.id || null;
  }

  const currentProject = getCurrentProject(next);
  if (currentProject) {
    if (
      !currentProject.workflowNodes.some(
        (node) => node.id === next.ui.selectedNodeId
      )
    ) {
      next.ui.selectedNodeId = currentProject.workflowNodes[0]?.id || null;
    }
    if (
      !currentProject.outputs.some(
        (output) => output.id === next.ui.selectedOutputId
      )
    ) {
      next.ui.selectedOutputId = currentProject.outputs[0]?.id || null;
    }
  }

  if (
    !next.data.connectors.some(
      (connector) => connector.id === next.ui.selectedConnectorId
    )
  ) {
    next.ui.selectedConnectorId = next.data.connectors[0]?.id || null;
  }

  if (!next.data.runs.some((run) => run.id === next.ui.selectedRunId)) {
    next.ui.selectedRunId = next.data.runs[0]?.id || null;
  }

  if (!next.data.settings.rememberLastProject) {
    next.ui.currentProjectId = fallback.ui.currentProjectId;
  }

  return next;
}

export function recoverInterruptedState(state: PersistedState) {
  state.data.projects.forEach((project) => {
    project.workflowNodes.forEach((node) => {
      if (node.enabled === false) {
        node.status = "idle";
        return;
      }
      if (node.status === "running") {
        node.status = "idle";
        node.summary = `已准备重新执行“${node.title}”。`;
        node.output = "本次重跑尚未生成新结果。";
      }
    });
  });

  state.data.runs.forEach((run) => {
    if (run.status === "running" || run.status === "waiting-approval") {
      run.status = "blocked";
      run.summary = "页面刷新后中断执行，需要重新运行。";
    }
  });
}

export function getCurrentProject(state: PersistedState) {
  return (
    state.data.projects.find(
      (project) => project.id === state.ui.currentProjectId
    ) || null
  );
}

export function getProjectById(
  state: PersistedState,
  projectId?: string | null
) {
  return (
    state.data.projects.find((project) => project.id === projectId) || null
  );
}

export function getConnectorById(
  state: PersistedState,
  connectorId?: string | null
) {
  return (
    state.data.connectors.find((connector) => connector.id === connectorId) ||
    null
  );
}

export function getTemplateById(
  state: PersistedState,
  templateId?: string | null
) {
  return (
    state.data.templates.find((template) => template.id === templateId) || null
  );
}

export function findLatestOutput(project: Project, nodeId: string) {
  return project.outputs.find((output) => output.node === nodeId) || null;
}

export function bumpPromptVersion(
  project: Project,
  name: string,
  note: string
) {
  const existing = project.promptVersions.find((item) => item.name === name);
  if (existing) {
    existing.version += 1;
    existing.note = note;
    return existing.version;
  }

  project.promptVersions.unshift({
    name,
    version: 1,
    note
  });
  return 1;
}

export function addLog(project: Project, level: LogLevel, message: string) {
  project.logs.unshift({
    id: uniqueId("log"),
    time: formatDateTime(),
    level,
    message
  });
  project.logs = project.logs.slice(0, 60);
}

export function addActivity(project: Project, title: string, note: string) {
  project.recentActivity.unshift({
    time: formatTime(),
    title,
    note
  });
  project.recentActivity = project.recentActivity.slice(0, 10);
}

export function markOutputPreferred(project: Project, outputId: string) {
  const selected = project.outputs.find((output) => output.id === outputId);
  if (!selected) {
    return;
  }
  project.outputs.forEach((output) => {
    if (output.type === selected.type) {
      output.preferred = output.id === outputId;
    }
  });
}

export function deriveConnectorsForProject(project: Project) {
  const connectorIds = new Set<string>();
  project.workflowNodes.forEach((node) => {
    if (node.enabled === false) {
      return;
    }
    if (node.connectorId === "openai" || node.provider === "OpenAI") {
      connectorIds.add("openai");
    }
    if (node.connectorId === "gemini" || node.provider === "Gemini") {
      connectorIds.add("gemini");
    }
    if (node.connectorId === "image" || node.provider === "图片生成") {
      connectorIds.add("image");
    }
    if (node.connectorId === "browser" || node.provider === "浏览器自动化") {
      connectorIds.add("browser");
    }
  });
  return Array.from(connectorIds);
}

export function createProjectFromTemplate(
  state: PersistedState,
  input: { name: string; templateId: string; brief: Brief }
) {
  const template =
    getTemplateById(state, input.templateId) || state.data.templates[0];
  const workflowNodes = createWorkflowNodes();
  const workflowEdges = createWorkflowEdges(workflowNodes);
  const defaultBrowserTargetId =
    state.data.settings.defaultBrowserTargetId ||
    defaultBrowserTargetForTemplate(template.id);

  if (template.id === "tpl-social-ad") {
    mutateNode(workflowNodes, "video_generation", {
      enabled: false,
      summary: "当前模板默认跳过最终媒体生成。",
      output: "如需视频生成，可在流程页重新启用该节点。",
      prompt: "为短视频广告流程预留的最终媒体生成节点，可在流程页按需重新启用。"
    });
  }

  if (template.id === "tpl-prompt-stack") {
    mutateNode(workflowNodes, "video_generation", {
      enabled: false,
      summary: "当前模板默认聚焦提示词研究。",
      output: "如需最终媒体生成，可在流程页重新启用该节点。",
      prompt: "可选的最终生成节点，该模板主要用于提示词研究和版本沉淀。"
    });
  }

  return ensureProjectShape({
    id: uniqueId("proj"),
    name: input.name,
    templateId: template.id,
    templateName: template.name,
    browserTargetId:
      template.id === "tpl-prompt-stack"
        ? "nano-banana-pro"
        : defaultBrowserTargetId,
    workflowStartNodeId: resolveWorkflowStartNodeId(workflowNodes),
    deletedNodeIds: [],
    createdAt: formatDateTime(),
    updatedAt: formatDateTime(),
    status: "draft",
    lastRun: "仅草稿",
    nextAction: "先补充素材，再启动第一次运行。",
    brief: input.brief,
    assets: [],
    promptVersions: [],
    outputs: [],
    recentActivity: [],
    logs: [],
    workflowNodes,
    workflowEdges
  });
}

export function buildApprovalDraft(project: Project) {
  const latestVideoPrompt = findLatestOutput(
    project,
    "video_prompt_generation"
  )?.content;
  const referenceImage = findLatestOutput(
    project,
    "reference_image_generation"
  );
  const storyboardImage = findLatestOutput(
    project,
    "storyboard_image_generation"
  );
  const referenceImageLine =
    referenceImage?.publicUrl ||
    referenceImage?.storedPath ||
    referenceImage?.summary ||
    "暂无参考图结果。";
  const storyboardImageLine =
    storyboardImage?.publicUrl ||
    storyboardImage?.storedPath ||
    storyboardImage?.summary ||
    "暂无分镜图结果。";
  if (latestVideoPrompt) {
    return latestVideoPrompt;
  }

  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content ||
    "暂无参考图提示词。";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content ||
    "暂无分镜内容。";

  return [
    "请在此审核并编辑提示词包：",
    "",
    "参考图提示词：",
    referencePrompt,
    "",
    "参考图结果：",
    referenceImageLine,
    "",
    "脚本与分镜：",
    storyboard,
    "",
    "分镜图结果：",
    storyboardImageLine
  ].join("\n");
}

function resolveProviderLabel(
  node: WorkflowNode,
  execution?: TextExecutionResult | VideoExecutionResult | null
) {
  if (typeof execution?.provider === "string" && execution.provider.trim()) {
    return execution.provider.trim();
  }
  if (node.connectorId === "openai") {
    return "OpenAI";
  }
  if (node.connectorId === "gemini") {
    return "Gemini";
  }
  return node.provider || "当前连接器";
}

function appendDiagnostic(base: string, diagnostic?: string | null) {
  const detail = String(diagnostic || "")
    .trim()
    .replace(/[。.\s]+$/g, "");
  return detail ? `${base} 原因：${detail}。` : base;
}

function buildTextNodeMessages(input: {
  live: boolean;
  provider: string;
  model: string;
  successTarget: string;
  fallbackTarget: string;
  successActivity: string;
  fallbackActivity: string;
  diagnostic?: string | null;
}) {
  const provider = input.provider || "当前连接器";
  if (input.live) {
    return {
      summary: `已通过 ${provider} · ${input.model} 生成${input.successTarget}。`,
      activityNote: input.successActivity,
      promptVersionNote: `已通过 ${input.model} 生成。`
    };
  }

  return {
    summary: appendDiagnostic(
      `${provider} 未进入真实执行，已使用本地模拟${input.fallbackTarget}。`,
      input.diagnostic
    ),
    activityNote: appendDiagnostic(input.fallbackActivity, input.diagnostic),
    promptVersionNote: appendDiagnostic(
      "未进入真实执行，已回退为本地模拟结果。",
      input.diagnostic
    )
  };
}

function outputToGeneratedAsset(
  output: OutputArtifact | null,
  fallbackName: string,
  note: string
): Asset | null {
  if (!output) {
    return null;
  }

  const publicUrl =
    output.publicUrl || (output.type === "image" ? output.content : null);
  const storedPath = output.storedPath || null;
  if (!publicUrl && !storedPath) {
    return null;
  }

  return {
    id: uniqueId("asset"),
    name: output.title || fallbackName,
    type: "IMG",
    note,
    publicUrl,
    storedPath,
    mimeType: output.mimeType || "image/png",
    sizeBytes: output.sizeBytes || null
  };
}

export function resolveNodeAssets(
  project: Project,
  node?: WorkflowNode | null
) {
  if (!node) {
    return project.assets;
  }
  const selectedIds = new Set(
    Array.isArray(node.assetIds) ? node.assetIds : []
  );
  if (!selectedIds.size) {
    return project.assets;
  }
  const selectedAssets = project.assets.filter((asset) =>
    selectedIds.has(asset.id)
  );
  return selectedAssets.length ? selectedAssets : project.assets;
}

function buildAssetReferenceLines(assets: Asset[]) {
  if (!assets.length) {
    return ["暂无参考文件。"];
  }
  return assets.map((asset, index) => {
    const location = asset.publicUrl || asset.storedPath || "";
    const base = `${index + 1}. ${asset.name}`;
    const note = asset.note ? `（${asset.note}）` : "";
    return location ? `${base}${note} -> ${location}` : `${base}${note}`;
  });
}

function buildNodeRequirementBlock(
  node: WorkflowNode,
  fallbackLabel = "节点要求"
) {
  const requirement = String(node.prompt || "").trim();
  if (!requirement) {
    return "";
  }
  return `${fallbackLabel}：\n${requirement}`;
}

function joinPromptSections(sections: Array<string | null | undefined>) {
  return sections
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .join("\n\n");
}

function mergeUniqueAssets(groups: Asset[][]) {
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

export async function generateNodeResult(
  project: Project,
  node: WorkflowNode,
  runId: string,
  exportBundle: (
    projectId: string,
    fileName: string,
    content: string
  ) => Promise<{
    storedPath?: string | null;
    publicUrl?: string | null;
  } | null>,
  executeText?: TextNodeExecutor,
  executeImage?: ImageNodeExecutor,
  executeVideo?: VideoNodeExecutor
) {
  const brief = project.brief;
  const nodeAssets = resolveNodeAssets(project, node);
  const nodeAssetLines = buildAssetReferenceLines(nodeAssets);
  const nodeRequirement = String(node.prompt || "").trim();
  const videoSubmission = ensureVideoSubmissionElements(
    node.submissionElements
  );
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const referenceImageOutput = findLatestOutput(
    project,
    "reference_image_generation"
  );
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const storyboardImageOutput = findLatestOutput(
    project,
    "storyboard_image_generation"
  );
  const approved = findLatestOutput(project, "review_and_edit")?.content || "";
  const generatedReferenceImage = outputToGeneratedAsset(
    referenceImageOutput,
    "参考图结果",
    "由参考图生成节点产出，可作为后续视频生成的视觉参考。"
  );
  const generatedStoryboardImage = outputToGeneratedAsset(
    storyboardImageOutput,
    "分镜图结果",
    "由分镜图生成节点产出，可作为后续视频生成的关键帧参考。"
  );
  const referenceImageLine =
    referenceImageOutput?.publicUrl ||
    referenceImageOutput?.storedPath ||
    referenceImageOutput?.summary ||
    "暂无参考图结果。";
  const storyboardImageLine =
    storyboardImageOutput?.publicUrl ||
    storyboardImageOutput?.storedPath ||
    storyboardImageOutput?.summary ||
    "暂无分镜图结果。";

  if (node.id === "project_input") {
    return {
      summary: "需求与素材已标准化。",
      activityNote: "已生成下游可复用变量。",
      output: joinPromptSections([
        `已从 ${project.assets.length || 0} 个项目素材中提取目标、受众、渠道与方向变量。`,
        buildNodeRequirementBlock(node, "项目补充要求"),
        nodeAssets.length
          ? `当前节点可用参考文件：\n${nodeAssetLines.join("\n")}`
          : ""
      ])
    };
  }

  if (node.id === "reference_prompt_generation") {
    const connectorId = node.connectorId === "gemini" ? "gemini" : "openai";
    const requestPrompt = joinPromptSections([
      `任务：请为“${brief.goal}”生成一段可直接用于参考图生成的高质量提示词。`,
      `受众：${brief.audience}\n渠道：${brief.channel}\n创意方向：${brief.direction}`,
      buildNodeRequirementBlock(node, "用户补充要求"),
      nodeAssets.length ? `参考文件：\n${nodeAssetLines.join("\n")}` : "",
      "输出要求：强调高级打光、材质细节、镜头意图和清晰品牌氛围，直接输出中文提示词，不要解释。"
    ]);
    const fallbackContent = joinPromptSections([
      `主体：${brief.goal}`,
      `受众：${brief.audience}`,
      `渠道：${brief.channel}`,
      `创意方向：${brief.direction}`,
      nodeRequirement ? `补充要求：${nodeRequirement}` : "",
      nodeAssets.length
        ? `参考文件：${nodeAssets.map((asset) => asset.name).join("，")}`
        : "",
      "画面要求：高级打光、材质细节、镜头意图明确、品牌氛围清晰。"
    ]);
    const execution = executeText
      ? await executeText({
          connectorId,
          model: node.model,
          prompt: requestPrompt,
          instructions:
            "你是高级视觉创意导演，请直接输出可用于图像生成的中文提示词，不要添加解释。",
          maxOutputTokens: 900
        })
      : null;
    const content = execution?.text?.trim() || fallbackContent;
    const live = execution?.mode === "live";
    const provider = resolveProviderLabel(node, execution);
    const model = execution?.model || node.model;
    const messages = buildTextNodeMessages({
      live,
      provider,
      model,
      successTarget: "新的参考图提示词",
      fallbackTarget: "提示词",
      successActivity: "参考图提示词已通过真实模型更新。",
      fallbackActivity: "参考图提示词已按本地模板生成。",
      diagnostic: execution?.diagnostic
    });

    return {
      summary: messages.summary,
      activityNote: messages.activityNote,
      output: content,
      outputArtifact: createOutputArtifact({
        title: "参考图提示词",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider,
        model,
        preferred: true,
        summary: "用于生成视觉参考图的提示词。",
        content
      }),
      promptVersionName: "参考图提示词",
      promptVersionNote: messages.promptVersionNote
    };
  }

  if (node.id === "reference_image_generation") {
    const promptText = joinPromptSections([
      referencePrompt ||
        [
          `请围绕“${brief.goal}”生成一张风格参考图。`,
          `受众：${brief.audience}`,
          `渠道：${brief.channel}`,
          `方向：${brief.direction}`
        ].join("\n"),
      buildNodeRequirementBlock(node, "参考图补充要求"),
      nodeAssets.length ? `参考文件：\n${nodeAssetLines.join("\n")}` : ""
    ]);
    const execution = executeImage
      ? await executeImage({
          connectorId: node.connectorId === "browser" ? "browser" : "image",
          assets: nodeAssets,
          model: node.model,
          projectId: project.id,
          projectName: project.name,
          prompt: promptText,
          referencePrompt,
          runId,
          storyboard,
          targetId: node.browserTargetId || "nano-banana-pro"
        })
      : null;

    if (execution?.mode === "live") {
      const artifactFile = execution.artifactFile || null;
      const artifactType = inferOutputTypeFromMimeType(
        artifactFile?.mimeType,
        "image"
      );
      const executionProvider = execution.provider || node.provider;
      const output =
        execution.output ||
        (artifactFile?.publicUrl
          ? `已生成结果文件：${artifactFile.publicUrl}`
          : "参考图已生成。");
      return {
        summary: execution.summary,
        activityNote:
          node.connectorId === "browser"
            ? "参考图已通过浏览器目标生成。"
            : `参考图已通过 ${executionProvider} API 生成。`,
        output,
        outputArtifact: createOutputArtifact({
          title: "参考图结果",
          type: artifactType,
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: executionProvider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: artifactFile?.publicUrl || output,
          mimeType: artifactFile?.mimeType || "image/png",
          publicUrl: artifactFile?.publicUrl || null,
          sizeBytes: artifactFile?.sizeBytes || null,
          storedPath: artifactFile?.storedPath || null
        })
      };
    }

    if (execution?.mode === "manual") {
      return {
        summary: execution.summary,
        activityNote:
          "已切换到半自动 / 手动执行，请在目标网页端完成参考图生成。",
        output: execution.output,
        outputArtifact: createOutputArtifact({
          title: "参考图任务单",
          type: "text",
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: execution.provider || node.provider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: execution.output
        }),
        requiresManualCompletion: true
      };
    }

    return {
      summary: execution?.summary || "参考图生成节点尚未进入真实执行。",
      activityNote:
        execution?.mode === "simulation"
          ? "参考图生成已回退为说明模式。"
          : "参考图生成节点已完成演示执行。",
      output:
        execution?.output ||
        "请先配置图像连接器，或在网页端手动完成参考图生成。",
      outputArtifact: createOutputArtifact({
        title: "参考图任务单",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: true,
        summary: execution?.summary || "当前仅保留参考图生成说明。",
        content: execution?.output || promptText
      })
    };
  }

  if (node.id === "script_storyboard_generation") {
    const connectorId = node.connectorId === "openai" ? "openai" : "gemini";
    const requestPrompt = joinPromptSections([
      `任务：请为“${brief.goal}”生成脚本与分镜描述。`,
      `受众：${brief.audience}\n渠道：${brief.channel}\n风格方向：${brief.direction}`,
      referencePrompt ? `参考图提示词：\n${referencePrompt}` : "",
      referenceImageOutput ? `参考图结果：\n${referenceImageLine}` : "",
      buildNodeRequirementBlock(node, "分镜补充要求"),
      nodeAssets.length ? `参考文件：\n${nodeAssetLines.join("\n")}` : "",
      "输出要求：请按镜头顺序输出，适合后续生成分镜图和视频提示词。"
    ]);
    const fallbackContent = joinPromptSections([
      "镜头 1：钩子开场，用 1-2 秒快速建立氛围与利益点。",
      "镜头 2：产品主体与材质细节，强调光线和触感。",
      "镜头 3：品牌落版，收束情绪并露出 CTA。",
      `风格方向：${brief.direction}`,
      nodeRequirement ? `补充要求：${nodeRequirement}` : "",
      nodeAssets.length
        ? `参考文件：${nodeAssets.map((asset) => asset.name).join("，")}`
        : ""
    ]);
    const execution = executeText
      ? await executeText({
          connectorId,
          model: node.model,
          prompt: requestPrompt,
          instructions:
            "你是分镜导演，请把内容组织成简洁、可执行的中文分镜草稿。",
          maxOutputTokens: 1000
        })
      : null;
    const content = execution?.text?.trim() || fallbackContent;
    const live = execution?.mode === "live";
    const provider = resolveProviderLabel(node, execution);
    const model = execution?.model || node.model;
    const messages = buildTextNodeMessages({
      live,
      provider,
      model,
      successTarget: "新的脚本与分镜",
      fallbackTarget: "分镜",
      successActivity: "分镜草稿已通过真实模型更新。",
      fallbackActivity: "分镜草稿已按本地模板生成。",
      diagnostic: execution?.diagnostic
    });

    return {
      summary: messages.summary,
      activityNote: messages.activityNote,
      output: content,
      outputArtifact: createOutputArtifact({
        title: "分镜草稿",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider,
        model,
        preferred: true,
        summary: "可供审核的场景结构和镜头节奏。",
        content
      }),
      promptVersionName: "分镜草稿",
      promptVersionNote: messages.promptVersionNote
    };
  }

  if (node.id === "storyboard_image_generation") {
    const promptText = joinPromptSections([
      storyboard || `请根据“${brief.goal}”生成关键分镜图。`,
      `整体方向：${brief.direction}`,
      `参考图结果：${referenceImageLine}`,
      buildNodeRequirementBlock(node, "分镜图补充要求"),
      nodeAssets.length ? `参考文件：\n${nodeAssetLines.join("\n")}` : ""
    ]);
    const execution = executeImage
      ? await executeImage({
          connectorId: node.connectorId === "browser" ? "browser" : "image",
          assets: mergeUniqueAssets([
            nodeAssets,
            generatedReferenceImage ? [generatedReferenceImage] : []
          ]),
          model: node.model,
          projectId: project.id,
          projectName: project.name,
          prompt: promptText,
          referencePrompt,
          runId,
          storyboard,
          targetId: node.browserTargetId || "nano-banana-pro"
        })
      : null;

    if (execution?.mode === "live") {
      const artifactFile = execution.artifactFile || null;
      const artifactType = inferOutputTypeFromMimeType(
        artifactFile?.mimeType,
        "image"
      );
      const executionProvider = execution.provider || node.provider;
      const output =
        execution.output ||
        (artifactFile?.publicUrl
          ? `已生成结果文件：${artifactFile.publicUrl}`
          : "分镜图已生成。");
      return {
        summary: execution.summary,
        activityNote:
          node.connectorId === "browser"
            ? "分镜图已通过浏览器目标生成。"
            : `分镜图已通过 ${executionProvider} API 生成。`,
        output,
        outputArtifact: createOutputArtifact({
          title: "分镜图结果",
          type: artifactType,
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: executionProvider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: artifactFile?.publicUrl || output,
          mimeType: artifactFile?.mimeType || "image/png",
          publicUrl: artifactFile?.publicUrl || null,
          sizeBytes: artifactFile?.sizeBytes || null,
          storedPath: artifactFile?.storedPath || null
        })
      };
    }

    if (execution?.mode === "manual") {
      return {
        summary: execution.summary,
        activityNote:
          "已切换到半自动 / 手动执行，请在目标网页端完成分镜图生成。",
        output: execution.output,
        outputArtifact: createOutputArtifact({
          title: "分镜图任务单",
          type: "text",
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: execution.provider || node.provider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: execution.output
        }),
        requiresManualCompletion: true
      };
    }

    return {
      summary: execution?.summary || "分镜图生成节点尚未进入真实执行。",
      activityNote:
        execution?.mode === "simulation"
          ? "分镜图生成已回退为说明模式。"
          : "分镜图生成节点已完成演示执行。",
      output:
        execution?.output ||
        "请先配置图像连接器，或在网页端手动完成分镜图生成。",
      outputArtifact: createOutputArtifact({
        title: "分镜图任务单",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: true,
        summary: execution?.summary || "当前仅保留分镜图生成说明。",
        content: execution?.output || promptText
      })
    };
  }

  if (node.id === "video_prompt_generation") {
    const connectorId = node.connectorId === "gemini" ? "gemini" : "openai";
    const requestPrompt = joinPromptSections([
      `任务：请生成一份可直接提交给视频模型的中文提示词包。`,
      `参考方向：${referencePrompt || "暂无"}`,
      `参考图结果：${referenceImageLine}`,
      `脚本与分镜：${storyboard || "暂无"}`,
      `分镜图结果：${storyboardImageLine}`,
      `目标渠道：${brief.channel}\n整体方向：${brief.direction}`,
      buildNodeRequirementBlock(node, "视频提示词补充要求"),
      nodeAssets.length ? `参考文件：\n${nodeAssetLines.join("\n")}` : ""
    ]);
    const fallbackContent = joinPromptSections([
      `参考方向：${referencePrompt}`,
      `参考图结果：${referenceImageLine}`,
      `脚本与分镜：${storyboard}`,
      `分镜图结果：${storyboardImageLine}`,
      `最终要求：生成一支用于${brief.channel}的作品，整体保持“${brief.direction}”的气质，同时确保节奏高级、产品识别清晰。`,
      nodeRequirement ? `补充要求：${nodeRequirement}` : "",
      nodeAssets.length
        ? `参考文件：${nodeAssets.map((asset) => asset.name).join("，")}`
        : ""
    ]);
    const execution = executeText
      ? await executeText({
          connectorId,
          model: node.model,
          prompt: requestPrompt,
          instructions:
            "你是视频生成提示词编辑器，请输出一份可直接提交给视频模型的中文提示词包，不要添加解释。",
          maxOutputTokens: 1200
        })
      : null;
    const content = execution?.text?.trim() || fallbackContent;
    const live = execution?.mode === "live";
    const provider = resolveProviderLabel(node, execution);
    const model = execution?.model || node.model;
    const messages = buildTextNodeMessages({
      live,
      provider,
      model,
      successTarget: "视频提示词包",
      fallbackTarget: "提示词包",
      successActivity: "视频提示词已通过真实模型合并。",
      fallbackActivity: "视频提示词已按本地模板合并。",
      diagnostic: execution?.diagnostic
    });

    return {
      summary: messages.summary,
      activityNote: messages.activityNote,
      output: content,
      outputArtifact: createOutputArtifact({
        title: "视频提示词",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider,
        model,
        preferred: true,
        summary: "合并参考图提示词和分镜后的最终视频提示词。",
        content
      }),
      promptVersionName: "视频提示词",
      promptVersionNote: messages.promptVersionNote
    };
  }

  if (node.id === "video_generation") {
    const videoPrompt =
      findLatestOutput(project, "video_prompt_generation")?.content || "";
    const promptSections = [
      videoSubmission.includeApprovedPrompt && approved
        ? `审核后提示词：\n${approved}`
        : "",
      videoSubmission.includeVideoPrompt && videoPrompt
        ? `视频提示词：\n${videoPrompt}`
        : "",
      videoSubmission.includeReferencePrompt && referencePrompt
        ? `参考图提示词：\n${referencePrompt}`
        : "",
      videoSubmission.includeStoryboardText && storyboard
        ? `分镜 / 脚本描述：\n${storyboard}`
        : "",
      videoSubmission.includeReferenceImage && referenceImageOutput
        ? `参考图结果：\n${referenceImageLine}`
        : "",
      videoSubmission.includeStoryboardImage && storyboardImageOutput
        ? `分镜图结果：\n${storyboardImageLine}`
        : "",
      buildNodeRequirementBlock(node, "视频生成补充要求")
    ];
    const submissionAssets = mergeUniqueAssets([
      videoSubmission.includeProjectAssets ? project.assets : [],
      videoSubmission.includeNodeAssets ? nodeAssets : [],
      videoSubmission.includeReferenceImage && generatedReferenceImage
        ? [generatedReferenceImage]
        : [],
      videoSubmission.includeStoryboardImage && generatedStoryboardImage
        ? [generatedStoryboardImage]
        : []
    ]);
    if (submissionAssets.length) {
      promptSections.push(
        `补充参考文件：\n${buildAssetReferenceLines(submissionAssets).join("\n")}`
      );
    }
    const mergedPrompt =
      joinPromptSections(promptSections) ||
      approved ||
      videoPrompt ||
      buildApprovalDraft(project);
    const execution = executeVideo
      ? await executeVideo({
          approvedPrompt: approved,
          assets: submissionAssets,
          model: node.model,
          projectId: project.id,
          projectName: project.name,
          prompt: mergedPrompt,
          referencePrompt,
          runId,
          storyboard,
          targetId:
            node.browserTargetId || project.browserTargetId || "seedance-2",
          videoPrompt
        })
      : null;

    if (execution?.mode === "live") {
      const artifactFile = execution.artifactFile || null;
      const artifactType = inferOutputTypeFromMimeType(
        artifactFile?.mimeType,
        "video"
      );
      const artifactTitle =
        artifactType === "image"
          ? "图片产出"
          : artifactType === "file"
            ? "文件产出"
            : "视频产出";
      const output =
        execution.output ||
        (artifactFile?.publicUrl
          ? `已生成结果文件：${artifactFile.publicUrl}`
          : "浏览器自动化已完成。");
      return {
        summary: execution.summary,
        activityNote: "结果文件已通过浏览器连接器返回。",
        output,
        outputArtifact: createOutputArtifact({
          title: artifactTitle,
          type: artifactType,
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: execution.provider || node.provider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: artifactFile?.publicUrl || output,
          mimeType: artifactFile?.mimeType || "video/mp4",
          publicUrl: artifactFile?.publicUrl || null,
          sizeBytes: artifactFile?.sizeBytes || null,
          storedPath: artifactFile?.storedPath || null
        })
      };
    }

    if (execution?.mode === "manual") {
      return {
        summary: execution.summary,
        activityNote: "已切换到半自动 / 手动执行，请在目标网页端完成生成。",
        output: execution.output,
        outputArtifact: createOutputArtifact({
          title: "视频生成任务单",
          type: "text",
          node: node.id,
          run: runId,
          createdAt: formatDateTime(),
          provider: execution.provider || node.provider,
          model: execution.model || node.model,
          preferred: true,
          summary: execution.summary,
          content: execution.output
        }),
        requiresManualCompletion: true
      };
    }

    return {
      summary: execution?.summary || "视频任务已提交并生成演示产出。",
      activityNote:
        execution?.mode === "simulation"
          ? "浏览器连接器未配置，已回退到演示产出。"
          : "视频演示产出已生成。",
      output: execution?.output || "演示视频已生成，可在产出页查看。",
      outputArtifact: createOutputArtifact({
        title: "视频产出",
        type: "video",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: true,
        summary: "当前运行生成的视频演示产出。",
        content: "video://latest-output"
      })
    };
  }

  if (node.id === "export_bundle") {
    const content = JSON.stringify(
      {
        project: project.name,
        runId,
        goal: brief.goal,
        approvedPrompt: approved || "暂无",
        outputs: project.outputs.map((output) => ({
          title: output.title,
          type: output.type,
          run: output.run
        }))
      },
      null,
      2
    );

    const fileName = `${project.name.replace(/\s+/g, "-").toLowerCase()}-bundle.json`;
    const exported = await exportBundle(project.id, fileName, content);

    return {
      summary: "导出包已写入本地。",
      activityNote: "项目导出包已生成。",
      output: `导出内容包含提示词版本、运行记录和产出清单。`,
      outputArtifact: createOutputArtifact({
        title: "导出包",
        type: "file",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: true,
        summary: "包含提示词、运行记录与产出信息的可移植项目包。",
        content,
        publicUrl: exported?.publicUrl || null,
        storedPath: exported?.storedPath || null,
        mimeType: "application/json"
      })
    };
  }

  return {
    summary: "节点已执行完成。",
    activityNote: "节点产出已更新。",
    output: "已生成新内容。"
  };
}
