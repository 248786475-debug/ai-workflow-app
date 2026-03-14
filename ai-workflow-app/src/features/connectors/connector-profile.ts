import type {
  ConnectorProfileConfig,
  ConnectorProfileEditorState
} from "../../services/api";

export function connectorProductTypeLabel(
  value: ConnectorProfileConfig["productType"]
) {
  if (value === "official_openai") {
    return "OpenAI 官方 API";
  }
  if (value === "official_gemini") {
    return "Gemini 官方 API";
  }
  return "第三方 API";
}

export function connectorDetectionSourceLabel(value?: string) {
  if (value === "remote") {
    return "已从当前 Base URL 实测";
  }
  if (value === "probe") {
    return "已通过真实执行探针验证";
  }
  if (value === "catalog") {
    return "当前是目录推荐，未实测";
  }
  return "尚未检测";
}

export function defaultProfileForConnector(
  connectorId: "openai" | "gemini" | "image"
): ConnectorProfileConfig {
  return {
    id: connectorId,
    connectorId,
    name:
      connectorId === "openai"
        ? "OpenAI 连接器"
        : connectorId === "gemini"
          ? "Gemini 连接器"
          : "图片生成连接器",
    productType:
      connectorId === "gemini" ? "official_gemini" : "official_openai",
    baseUrl:
      connectorId === "openai"
        ? "https://api.openai.com/v1"
        : connectorId === "gemini"
          ? "https://generativelanguage.googleapis.com/v1beta"
          : "https://api.openai.com/v1",
    apiKey: "",
    hasStoredApiKey: false,
    apiStyle:
      connectorId === "openai"
        ? "openai-responses"
        : connectorId === "gemini"
          ? "gemini-generate-content"
          : "openai-images",
    model:
      connectorId === "openai"
        ? "gpt-5.2"
        : connectorId === "gemini"
          ? "gemini-3.1-pro-preview"
          : "gpt-image-1.5",
    detectedModels: [],
    detectionSource: "none"
  };
}

export function getConnectorProductOptions(
  connectorId: "openai" | "gemini" | "image"
) {
  if (connectorId === "openai") {
    return [
      { value: "official_openai", label: "OpenAI 官方 API" },
      { value: "third_party_api", label: "第三方 API" }
    ];
  }

  if (connectorId === "gemini") {
    return [
      { value: "official_gemini", label: "Gemini 官方 API" },
      { value: "third_party_api", label: "第三方 API" }
    ];
  }

  return [
    { value: "official_openai", label: "OpenAI 图像 API" },
    { value: "official_gemini", label: "Gemini 图像 API" },
    { value: "third_party_api", label: "第三方图像 API" }
  ];
}

export function resolveConnectorApiStyle(
  profile: ConnectorProfileEditorState | ConnectorProfileConfig
) {
  if (profile.productType === "official_openai") {
    return profile.connectorId === "image"
      ? "openai-images"
      : "openai-responses";
  }
  if (profile.productType === "official_gemini") {
    return "gemini-generate-content";
  }
  return String(
    profile.apiStyle ||
      (profile.connectorId === "image"
        ? "openai-images"
        : "openai-chat-completions")
  );
}

export function applyConnectorProductTypePreset(
  current: ConnectorProfileEditorState,
  productType: ConnectorProfileEditorState["productType"]
): ConnectorProfileEditorState {
  if (productType === "official_openai") {
    return {
      ...current,
      productType,
      baseUrl: "https://api.openai.com/v1",
      apiStyle:
        current.connectorId === "image" ? "openai-images" : "openai-responses",
      model:
        current.model ||
        (current.connectorId === "image" ? "gpt-image-1.5" : "gpt-5.2")
    };
  }

  if (productType === "official_gemini") {
    return {
      ...current,
      productType,
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      apiStyle: "gemini-generate-content",
      model:
        current.model ||
        (current.connectorId === "image"
          ? "gemini-3-pro-image-preview"
          : "gemini-3.1-pro-preview")
    };
  }

  return {
    ...current,
    productType,
    apiStyle:
      current.apiStyle === "gemini-generate-content"
        ? current.connectorId === "image"
          ? "openai-images"
          : "openai-chat-completions"
        : current.apiStyle ||
          (current.connectorId === "image"
            ? "openai-images"
            : "openai-chat-completions")
  };
}

export function createConnectorProfileEditorState(
  source: ConnectorProfileConfig,
  connectorId: "openai" | "gemini" | "image"
): ConnectorProfileEditorState {
  return {
    connectorId,
    name: source.name,
    productType: source.productType,
    baseUrl: source.baseUrl,
    apiKey: "",
    hasStoredApiKey: source.hasStoredApiKey,
    apiStyle: source.apiStyle,
    model: source.model,
    detectedModels: source.detectedModels?.length
      ? [...source.detectedModels]
      : [],
    detectionSource: source.detectionSource || "none"
  };
}

export function prepareConnectorProfileForSave(
  current: ConnectorProfileEditorState,
  formValues: {
    name: string;
    productType: ConnectorProfileEditorState["productType"];
    baseUrl: string;
    apiKey: string;
    apiStyle: string;
    model: string;
  }
):
  | { ok: true; profile: ConnectorProfileEditorState }
  | { ok: false; error: string } {
  const nextProfile: ConnectorProfileEditorState = {
    ...current,
    name: formValues.name.trim(),
    productType: formValues.productType,
    baseUrl: formValues.baseUrl.trim(),
    apiKey: formValues.apiKey.trim(),
    apiStyle: formValues.apiStyle.trim(),
    model: formValues.model.trim(),
    detectedModels: current.detectedModels,
    detectionSource: current.detectionSource || "none",
    hasStoredApiKey: current.hasStoredApiKey
  };

  if (!nextProfile.name || !nextProfile.baseUrl || !nextProfile.model) {
    return {
      ok: false,
      error: "名称、Base URL 和模型不能为空。"
    };
  }

  if (!nextProfile.apiKey && !nextProfile.hasStoredApiKey) {
    return {
      ok: false,
      error: "请填写 API Key，或先保存一把可复用的密钥。"
    };
  }

  nextProfile.apiStyle = resolveConnectorApiStyle(nextProfile);
  nextProfile.hasStoredApiKey =
    nextProfile.hasStoredApiKey || Boolean(nextProfile.apiKey);

  return {
    ok: true,
    profile: nextProfile
  };
}
