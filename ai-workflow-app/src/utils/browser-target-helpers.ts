/**
 * 浏览器目标辅助函数
 * 从 App.tsx 提取的纯函数
 */

import type {
  BrowserTarget,
  ConnectorProfileConfig,
  ModelCatalogItem
} from "../services/api";
import {
  browserTargetVerificationLabel
} from "./status-helpers";

// 工作流程节点 ID 常量
export const TEXT_WORKFLOW_NODE_IDS = [
  "reference_prompt_generation",
  "script_storyboard_generation",
  "video_prompt_generation"
] as const;

export const IMAGE_WORKFLOW_NODE_IDS = [
  "reference_image_generation",
  "storyboard_image_generation"
] as const;

/**
 * 创建浏览器目标模板
 */
export function createBrowserTargetTemplate(id = "new-browser-target") {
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

/**
 * 根据浏览器目标解析适用的节点 ID
 */
export function resolveBrowserTargetNodeIds(target: BrowserTarget): string[] {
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

/**
 * 获取适用于指定节点的浏览器目标列表
 */
export function getBrowserTargetsForNode(
  nodeId: string,
  targets: BrowserTarget[]
): BrowserTarget[] {
  const filtered = targets.filter((target) =>
    resolveBrowserTargetNodeIds(target).includes(nodeId)
  );
  return filtered.length ? filtered : targets;
}

/**
 * 将浏览器目标转换为模型目录项
 */
export function browserTargetToModelCatalogItem(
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

/**
 * 根据连接器配置构建检测到的模型目录
 */
export function buildDetectedModelCatalog(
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

/**
 * 合并模型目录项，去重并合并属性
 */
export function mergeModelCatalogItems(
  items: ModelCatalogItem[]
): ModelCatalogItem[] {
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
