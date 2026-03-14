const TEXT_NODE_IDS = [
  "reference_prompt_generation",
  "script_storyboard_generation",
  "video_prompt_generation"
];
const IMAGE_NODE_IDS = [
  "reference_image_generation",
  "storyboard_image_generation"
];

const OFFICIAL_OPENAI_BASE_URL = "https://api.openai.com/v1";
const OFFICIAL_GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta";

const MODEL_CATALOG = [
  {
    id: "gpt-5.2",
    label: "GPT-5.2",
    providerId: "openai",
    connectorId: "openai",
    category: "旗舰",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "OpenAI 当前旗舰文本模型，适合高质量提示词、分镜和整合生成。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses"
  },
  {
    id: "gpt-5.2-chat-latest",
    label: "GPT-5.2 Chat Latest",
    providerId: "openai",
    connectorId: "openai",
    category: "对话",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "面向对话式生成和改写的最新 ChatGPT 风格模型。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses"
  },
  {
    id: "gpt-5-chat-latest",
    label: "GPT-5 Chat Latest",
    providerId: "openai",
    connectorId: "openai",
    category: "兼容别名",
    latest: false,
    nodeIds: TEXT_NODE_IDS,
    description: "旧模型名兼容条目，会自动映射到 gpt-5.2-chat-latest。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses",
    requestModel: "gpt-5.2-chat-latest",
    aliasOf: "gpt-5.2-chat-latest",
    note: "旧项目如果仍保存 gpt-5-chat-latest，会自动改走 gpt-5.2-chat-latest。"
  },
  {
    id: "gpt-5.2-pro",
    label: "GPT-5.2 Pro",
    providerId: "openai",
    connectorId: "openai",
    category: "高强度推理",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "更偏复杂推理和长链路一致性，适合难度更高的脚本规划。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses"
  },
  {
    id: "gpt-5-mini",
    label: "GPT-5 Mini",
    providerId: "openai",
    connectorId: "openai",
    category: "高性价比",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "成本和速度更均衡，适合批量提示词迭代。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses"
  },
  {
    id: "gpt-5-nano",
    label: "GPT-5 Nano",
    providerId: "openai",
    connectorId: "openai",
    category: "极速",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "响应最快，适合轻量改写和快速预览。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "OPENAI_BASE_URL",
    apiStyle: "openai-responses"
  },
  {
    id: "gpt-image-1.5",
    label: "GPT Image 1.5",
    providerId: "openai",
    connectorId: "image",
    category: "图像旗舰",
    latest: true,
    nodeIds: IMAGE_NODE_IDS,
    description: "OpenAI 当前图像生成主模型，适合参考图和分镜图生成。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "IMAGE_BASE_URL",
    apiStyle: "openai-images"
  },
  {
    id: "gpt-image-1",
    label: "GPT Image 1",
    providerId: "openai",
    connectorId: "image",
    category: "图像兼容",
    latest: false,
    nodeIds: IMAGE_NODE_IDS,
    description: "OpenAI 图像模型兼容条目，适合已有项目延续使用。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "IMAGE_BASE_URL",
    apiStyle: "openai-images"
  },
  {
    id: "gpt-image-1-mini",
    label: "GPT Image 1 Mini",
    providerId: "openai",
    connectorId: "image",
    category: "图像高速",
    latest: false,
    nodeIds: IMAGE_NODE_IDS,
    description: "更偏速度的 OpenAI 图像模型，适合快速草图和多次迭代。",
    defaultBaseUrl: OFFICIAL_OPENAI_BASE_URL,
    baseUrlEnvKey: "IMAGE_BASE_URL",
    apiStyle: "openai-images"
  },
  {
    id: "gemini-3.1-pro-preview",
    label: "Gemini 3.1 Pro Preview",
    providerId: "gemini",
    connectorId: "gemini",
    category: "旗舰",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description:
      "Google 当前公开的 Gemini 3.1 Pro 预览模型，适合长上下文、脚本规划和分镜拆解。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "GEMINI_BASE_URL",
    apiStyle: "gemini-generate-content"
  },
  {
    id: "gemini-3-pro-preview",
    label: "Gemini 3 Pro Preview",
    providerId: "gemini",
    connectorId: "gemini",
    category: "兼容别名",
    latest: false,
    nodeIds: TEXT_NODE_IDS,
    description: "旧模型名兼容条目，会自动映射到 gemini-3.1-pro-preview。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "GEMINI_BASE_URL",
    apiStyle: "gemini-generate-content",
    requestModel: "gemini-3.1-pro-preview",
    aliasOf: "gemini-3.1-pro-preview",
    note: "Google 官方文档已将 gemini-3-pro-preview 标记为升级到 gemini-3.1-pro-preview。"
  },
  {
    id: "gemini-3.1-pro-preview-thinking",
    label: "Gemini 3.1 Pro Preview Thinking",
    providerId: "gemini",
    connectorId: "gemini",
    category: "Thinking",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description:
      "按你的要求加入的 Thinking 入口；默认官方 Gemini baseURL 下会走 gemini-3.1-pro-preview。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "GEMINI_BASE_URL",
    apiStyle: "gemini-generate-content",
    requestModel: "gemini-3.1-pro-preview",
    aliasOf: "gemini-3.1-pro-preview",
    note: "Google 官方当前公开入口仍以 gemini-3.1-pro-preview 为主；此条目在官方 Base URL 下会映射到它执行。若你使用兼容网关并支持 gemini-3.1-pro-preview-thinking，也可以直接走该模型名。"
  },
  {
    id: "gemini-3-flash-preview",
    label: "Gemini 3 Flash Preview",
    providerId: "gemini",
    connectorId: "gemini",
    category: "高速",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description: "更偏速度与成本的 Gemini 3 预览模型，适合快速草拟和批量变体。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "GEMINI_BASE_URL",
    apiStyle: "gemini-generate-content"
  },
  {
    id: "gemini-3-pro-image-preview",
    label: "Gemini 3 Pro Image Preview",
    providerId: "gemini",
    connectorId: "image",
    category: "图像旗舰",
    latest: true,
    nodeIds: IMAGE_NODE_IDS,
    description:
      "Gemini 图像生成预览模型，适合参考图、分镜图和多模态图像生成。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "IMAGE_BASE_URL",
    apiStyle: "gemini-generate-content"
  },
  {
    id: "gemini-3.1-flash-image-preview",
    label: "Gemini 3.1 Flash Image Preview",
    providerId: "gemini",
    connectorId: "image",
    category: "图像高速",
    latest: false,
    nodeIds: IMAGE_NODE_IDS,
    description: "更偏速度的 Gemini 图像模型，适合快速预览和轻量出图。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "IMAGE_BASE_URL",
    apiStyle: "gemini-generate-content"
  },
  {
    id: "gemini-3.1-flash-lite-preview",
    label: "Gemini 3.1 Flash-Lite Preview",
    providerId: "gemini",
    connectorId: "gemini",
    category: "轻量高速",
    latest: true,
    nodeIds: TEXT_NODE_IDS,
    description:
      "面向更低延迟和轻量成本的 Gemini 3.1 预览模型，适合快速草稿和批量改写。",
    defaultBaseUrl: OFFICIAL_GEMINI_BASE_URL,
    baseUrlEnvKey: "GEMINI_BASE_URL",
    apiStyle: "gemini-generate-content"
  }
];

function normalizeBaseUrl(value, fallback) {
  const resolved = String(value || fallback || "").trim();
  return resolved.replace(/\/+$/, "");
}

function listModelCatalog(filters = {}) {
  return MODEL_CATALOG.filter((entry) => {
    if (filters.connectorId && entry.connectorId !== filters.connectorId) {
      return false;
    }
    if (
      filters.nodeId &&
      Array.isArray(entry.nodeIds) &&
      !entry.nodeIds.includes(filters.nodeId)
    ) {
      return false;
    }
    return true;
  }).map((entry) => ({ ...entry, nodeIds: [...entry.nodeIds] }));
}

function getModelCatalogEntry(modelId) {
  return MODEL_CATALOG.find((entry) => entry.id === modelId) || null;
}

function resolveModelExecutionConfig({
  connectorId,
  modelId,
  configuredBaseUrl,
  configuredApiStyle
}) {
  const entry = getModelCatalogEntry(modelId);
  const providerId =
    entry?.providerId === "gemini" || connectorId === "gemini"
      ? "gemini"
      : "openai";
  const defaultBaseUrl =
    providerId === "gemini"
      ? OFFICIAL_GEMINI_BASE_URL
      : OFFICIAL_OPENAI_BASE_URL;
  const baseUrl = normalizeBaseUrl(
    configuredBaseUrl,
    entry?.defaultBaseUrl || defaultBaseUrl
  );
  const apiModel = entry?.requestModel || modelId;

  return {
    apiModel,
    apiStyle: String(
      configuredApiStyle ||
        entry?.apiStyle ||
        (providerId === "gemini"
          ? "gemini-generate-content"
          : "openai-responses")
    ).trim(),
    baseUrl,
    baseUrlEnvKey:
      entry?.baseUrlEnvKey ||
      (providerId === "gemini" ? "GEMINI_BASE_URL" : "OPENAI_BASE_URL"),
    catalogEntry: entry,
    displayModel: modelId
  };
}

module.exports = {
  OFFICIAL_GEMINI_BASE_URL,
  OFFICIAL_OPENAI_BASE_URL,
  getModelCatalogEntry,
  listModelCatalog,
  normalizeBaseUrl,
  resolveModelExecutionConfig
};
