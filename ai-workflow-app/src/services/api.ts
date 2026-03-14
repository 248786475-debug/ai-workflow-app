import type {
  Asset,
  ImageExecutionResult,
  PersistedState,
  TextExecutionResult,
  VideoExecutionResult
} from "../lib/dashboard-data";

export type UploadResponse = {
  id: string;
  name: string;
  type: string;
  note: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  storedPath?: string | null;
  publicUrl?: string | null;
};

export type ConnectorRuntimePayload = {
  id: string;
  status: string;
  keyState: string;
  summary: string;
  detail: string;
  diagnostics: string[];
  executionMode?: "live" | "simulation" | "manual";
  requiredEnv?: string[];
};

export type BrowserTarget = {
  id: string;
  name: string;
  category: string;
  configPath?: string;
  description: string;
  docsUrl?: string;
  isTemplate?: boolean;
  loginRequired?: boolean;
  model: string;
  available: boolean;
  provider: string;
  selectors: string[];
  setupNotes?: string[];
  tags: string[];
  targetUrl?: string;
  manualFallback?: boolean;
  manualPortalName?: string;
  manualSteps?: string[];
  verificationState?: "estimated" | "template" | "verified" | string;
  verificationMode?: "automatic" | "assisted" | "manual" | string;
};

export type BrowserTargetDetail = {
  defaultTargetId: string | null;
  target: {
    id: string;
    configPath: string;
    config: Record<string, unknown>;
  };
};

export type ConnectorProfileConfig = {
  id: "openai" | "gemini" | "image";
  connectorId: "openai" | "gemini" | "image";
  name: string;
  productType: "official_openai" | "official_gemini" | "third_party_api";
  baseUrl: string;
  apiKey: string;
  hasStoredApiKey: boolean;
  apiStyle:
    | "openai-responses"
    | "openai-chat-completions"
    | "openai-images"
    | "gemini-generate-content"
    | string;
  model: string;
  detectedModels: string[];
  detectionSource?: "remote" | "probe" | "catalog" | "none" | string;
};

export type BrowserSettingsConfig = {
  configPath: string;
  targetsDir: string;
  defaultTargetId: string;
  headless: string;
  browserChannel: string;
  executablePath: string;
  userDataDir: string;
  timeoutMs: string;
  command: string;
};

export type RuntimeConfigPayload = {
  storageMode: string;
  storagePath: string;
  secretStorageMode?: string;
  secretStorageLabel?: string;
  secretStorageLocation?: string;
  profiles: ConnectorProfileConfig[];
  browserSettings: BrowserSettingsConfig;
};

export type ConnectorProfileEditorState = {
  connectorId: "openai" | "gemini" | "image";
  name: string;
  productType: "official_openai" | "official_gemini" | "third_party_api";
  baseUrl: string;
  apiKey: string;
  hasStoredApiKey: boolean;
  apiStyle: string;
  model: string;
  detectedModels: string[];
  detectionSource?: "remote" | "probe" | "catalog" | "none" | string;
};

export type ModelCatalogItem = {
  id: string;
  label: string;
  providerId: "openai" | "gemini" | "browser";
  connectorId: "openai" | "gemini" | "image" | "browser";
  category: string;
  latest: boolean;
  nodeIds: string[];
  description: string;
  defaultBaseUrl?: string;
  baseUrlEnvKey?: string;
  apiStyle: string;
  aliasOf?: string;
  browserTargetId?: string;
  endpointLabel?: string;
  endpointValue?: string;
  modelId?: string;
  note?: string;
};

async function requestJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(input, init);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof result?.message === "string" ? result.message : "REQUEST_FAILED";
    throw new Error(message);
  }
  return result as T;
}

export async function saveState(state: PersistedState) {
  await requestJson<{ ok: true }>("/api/state", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state)
  });
}

export async function resetState() {
  await requestJson<{ ok: true }>("/api/reset", { method: "POST" });
}

export async function uploadAssetFile(
  projectId: string,
  payload: Record<string, unknown>
): Promise<UploadResponse> {
  const result = await requestJson<{ asset: UploadResponse }>("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, ...payload })
  });
  return result.asset;
}

export async function exportBundleFile(
  projectId: string,
  fileName: string,
  content: string
) {
  const result = await requestJson<{
    file?: { storedPath?: string | null; publicUrl?: string | null } | null;
  }>("/api/export-bundle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ projectId, fileName, content })
  });
  return result.file || null;
}

export async function fetchConnectorRuntime() {
  const result = await requestJson<{ connectors?: ConnectorRuntimePayload[] }>(
    "/api/connectors/runtime"
  );
  return Array.isArray(result.connectors) ? result.connectors : [];
}

export async function fetchModelCatalog() {
  const result = await requestJson<{ models?: ModelCatalogItem[] }>(
    "/api/model-catalog"
  );
  return Array.isArray(result.models) ? result.models : [];
}

export async function fetchRuntimeConfig() {
  return requestJson<RuntimeConfigPayload>("/api/runtime-config");
}

export async function saveRuntimeConfig(values: RuntimeConfigPayload) {
  return requestJson<RuntimeConfigPayload>("/api/runtime-config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values)
  });
}

export async function detectConnectorModelsApi(
  input: ConnectorProfileEditorState
) {
  const result = await requestJson<{
    models?: string[];
    detectionSource?: string;
    warning?: string;
  }>("/api/runtime-config/detect-models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      connectorId: input.connectorId,
      name: input.name,
      productType: input.productType,
      baseUrl: input.baseUrl,
      apiKey: input.apiKey,
      apiStyle: input.apiStyle,
      model: input.model,
      detectedModels: input.detectedModels
    })
  });
  return {
    models: Array.isArray(result.models)
      ? result.models.map((item) => String(item || "")).filter(Boolean)
      : [],
    detectionSource:
      typeof result.detectionSource === "string"
        ? result.detectionSource
        : "remote",
    warning: typeof result.warning === "string" ? result.warning : ""
  };
}

export async function testConnectorApi(
  connectorId: string,
  targetId?: string | null
) {
  const result = await requestJson<{ connector: ConnectorRuntimePayload }>(
    "/api/connectors/test",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectorId, targetId: targetId || undefined })
    }
  );
  return result.connector;
}

export async function fetchBrowserTargets() {
  const result = await requestJson<{
    defaultTargetId?: string | null;
    targets?: BrowserTarget[];
  }>("/api/browser-targets");
  return {
    defaultTargetId:
      typeof result.defaultTargetId === "string"
        ? result.defaultTargetId
        : null,
    targets: Array.isArray(result.targets) ? result.targets : []
  };
}

export async function fetchBrowserTargetDetail(targetId: string) {
  return requestJson<BrowserTargetDetail>(
    `/api/browser-targets/${encodeURIComponent(targetId)}`
  );
}

export async function createBrowserTargetApi(config: Record<string, unknown>) {
  return requestJson<BrowserTargetDetail>("/api/browser-targets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ config })
  });
}

export async function updateBrowserTargetApi(
  targetId: string,
  config: Record<string, unknown>
) {
  return requestJson<BrowserTargetDetail>(
    `/api/browser-targets/${encodeURIComponent(targetId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config })
    }
  );
}

export async function deleteBrowserTargetApi(targetId: string) {
  return requestJson<{ ok: true; target: { id: string } }>(
    `/api/browser-targets/${encodeURIComponent(targetId)}`,
    {
      method: "DELETE"
    }
  );
}

export async function executeTextNodeApi(input: {
  connectorId: "openai" | "gemini";
  model: string;
  prompt: string;
  instructions?: string;
  maxOutputTokens?: number;
}) {
  const result = await requestJson<{ result: TextExecutionResult }>(
    "/api/execute-text",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    }
  );
  return result.result;
}

export async function executeVideoNodeApi(input: {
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
}) {
  const result = await requestJson<{ result: VideoExecutionResult }>(
    "/api/execute-video",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    }
  );
  return result.result;
}

export async function executeImageNodeApi(input: {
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
}) {
  const result = await requestJson<{ result: ImageExecutionResult }>(
    "/api/execute-image",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input)
    }
  );
  return result.result;
}
