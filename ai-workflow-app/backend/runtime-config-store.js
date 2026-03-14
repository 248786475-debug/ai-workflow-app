const fs = require("fs");
const path = require("path");
const {
  OFFICIAL_GEMINI_BASE_URL,
  OFFICIAL_OPENAI_BASE_URL,
  normalizeBaseUrl
} = require("./model-catalog");
const { listBrowserTargets } = require("./browser-executor");
const {
  getSecret,
  getSecretStoreInfo,
  hasSecret,
  setSecret
} = require("./secret-store");

const projectRoot =
  String(process.env.AI_WORKFLOW_PROJECT_ROOT || "").trim() ||
  path.join(__dirname, "..");
const envFiles = String(process.env.AI_WORKFLOW_ENV_FILES || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);
if (!envFiles.length) {
  envFiles.push(path.join(projectRoot, ".env.local"));
  envFiles.push(path.join(projectRoot, ".env"));
}
const runtimeConfigFile =
  String(process.env.AI_WORKFLOW_RUNTIME_CONFIG_FILE || "").trim() ||
  path.join(projectRoot, "data", "runtime-config.json");
const editableEnvKeys = [
  "OPENAI_BASE_URL",
  "OPENAI_API_STYLE",
  "OPENAI_MODEL",
  "GEMINI_BASE_URL",
  "GEMINI_API_STYLE",
  "GEMINI_MODEL",
  "IMAGE_BASE_URL",
  "IMAGE_API_STYLE",
  "IMAGE_MODEL",
  "PLAYWRIGHT_TARGETS_DIR",
  "PLAYWRIGHT_CONFIG_PATH",
  "PLAYWRIGHT_DEFAULT_TARGET_ID",
  "PLAYWRIGHT_HEADLESS",
  "PLAYWRIGHT_BROWSER_CHANNEL",
  "PLAYWRIGHT_EXECUTABLE_PATH",
  "PLAYWRIGHT_USER_DATA_DIR",
  "BROWSER_AUTOMATION_COMMAND",
  "BROWSER_AUTOMATION_TIMEOUT_MS"
];
const legacySecretEnvKeys = ["OPENAI_API_KEY", "GEMINI_API_KEY", "IMAGE_API_KEY"];

const PROFILE_PRODUCT_TYPES = {
  official_openai: "official_openai",
  official_gemini: "official_gemini",
  third_party_api: "third_party_api"
};

const SECRET_ACCOUNTS = {
  openai: "openai-api-key",
  gemini: "gemini-api-key",
  image: "image-api-key"
};

function parseEnvFile(contents) {
  const result = {};
  const lines = String(contents || "").split(/\r?\n/);
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      return;
    }
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) {
      return;
    }
    let value = match[2] || "";
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[match[1]] = value;
  });
  return result;
}

function loadEnvFiles() {
  const merged = {};
  envFiles.forEach((filePath) => {
    if (!fs.existsSync(filePath)) {
      return;
    }
    Object.assign(merged, parseEnvFile(fs.readFileSync(filePath, "utf8")));
  });
  return merged;
}

function stripEnvKeysFromFile(filePath, keys) {
  if (!fs.existsSync(filePath)) {
    return;
  }
  const source = fs.readFileSync(filePath, "utf8");
  const nextLines = source
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) {
        return true;
      }
      const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
      return !match || !keys.includes(match[1]);
    })
    .filter((line, index, array) => !(line === "" && array[index - 1] === ""));
  fs.writeFileSync(
    filePath,
    `${nextLines.join("\n").replace(/\n{3,}/g, "\n\n")}\n`,
    "utf8"
  );
}

function migrateLegacySecretsFromEnvFiles() {
  envFiles.forEach((filePath) => {
    if (!fs.existsSync(filePath)) {
      return;
    }

    const parsed = parseEnvFile(fs.readFileSync(filePath, "utf8"));
    const openaiKey = String(parsed.OPENAI_API_KEY || "").trim();
    const geminiKey = String(parsed.GEMINI_API_KEY || "").trim();
    const imageKey = String(parsed.IMAGE_API_KEY || "").trim();
    const removableKeys = [];

    if (openaiKey) {
      if (!hasSecret(SECRET_ACCOUNTS.openai)) {
        setSecret(SECRET_ACCOUNTS.openai, openaiKey);
      }
      if (hasSecret(SECRET_ACCOUNTS.openai)) {
        removableKeys.push("OPENAI_API_KEY");
      }
    }

    if (geminiKey) {
      if (!hasSecret(SECRET_ACCOUNTS.gemini)) {
        setSecret(SECRET_ACCOUNTS.gemini, geminiKey);
      }
      if (hasSecret(SECRET_ACCOUNTS.gemini)) {
        removableKeys.push("GEMINI_API_KEY");
      }
    }

    if (imageKey) {
      if (!hasSecret(SECRET_ACCOUNTS.image)) {
        setSecret(SECRET_ACCOUNTS.image, imageKey);
      }
      if (hasSecret(SECRET_ACCOUNTS.image)) {
        removableKeys.push("IMAGE_API_KEY");
      }
    }

    if (removableKeys.length) {
      stripEnvKeysFromFile(filePath, removableKeys);
    }
  });
}

function loadStructuredRuntimeState() {
  try {
    if (!fs.existsSync(runtimeConfigFile)) {
      return { profiles: {}, browserSettings: {} };
    }
    const payload = JSON.parse(fs.readFileSync(runtimeConfigFile, "utf8"));
    return {
      profiles:
        payload?.profiles && typeof payload.profiles === "object"
          ? payload.profiles
          : {},
      browserSettings:
        payload?.browserSettings && typeof payload.browserSettings === "object"
          ? payload.browserSettings
          : {}
    };
  } catch {
    return { profiles: {}, browserSettings: {} };
  }
}

async function saveStructuredRuntimeState(payload) {
  await fs.promises.mkdir(path.dirname(runtimeConfigFile), { recursive: true });
  await fs.promises.writeFile(
    runtimeConfigFile,
    `${JSON.stringify(payload, null, 2)}\n`,
    "utf8"
  );
}

function getEnvValue(name, env) {
  const fromProcess =
    typeof process.env[name] === "string" ? process.env[name].trim() : "";
  if (fromProcess) {
    return fromProcess;
  }
  const fromFile = typeof env[name] === "string" ? env[name].trim() : "";
  return fromFile;
}

function getSecretValue(name, env, account) {
  const fromProcess = getEnvValue(name, {});
  if (fromProcess) {
    return fromProcess;
  }
  const fromSecureStore = getSecret(account);
  if (fromSecureStore) {
    return fromSecureStore;
  }
  return getEnvValue(name, env);
}

function serializeEnvValue(value) {
  const stringValue = String(value || "");
  if (!stringValue) {
    return "";
  }
  if (/^[A-Za-z0-9_./:@+-]+$/.test(stringValue)) {
    return stringValue;
  }
  return JSON.stringify(stringValue);
}

function isOfficialBaseUrl(value, official) {
  return (
    normalizeBaseUrl(value, official) === normalizeBaseUrl(official, official)
  );
}

function normalizeApiStyle(value, fallback) {
  const resolved = String(value || fallback || "")
    .trim()
    .toLowerCase();
  if (
    [
      "openai-responses",
      "openai-chat-completions",
      "openai-images",
      "gemini-generate-content"
    ].includes(resolved)
  ) {
    return resolved;
  }
  return fallback;
}

function inferProductType(connectorId, baseUrl, apiStyle) {
  if (connectorId === "image") {
    if (
      isOfficialBaseUrl(baseUrl, OFFICIAL_OPENAI_BASE_URL) &&
      apiStyle === "openai-images"
    ) {
      return PROFILE_PRODUCT_TYPES.official_openai;
    }
    if (
      isOfficialBaseUrl(baseUrl, OFFICIAL_GEMINI_BASE_URL) &&
      apiStyle === "gemini-generate-content"
    ) {
      return PROFILE_PRODUCT_TYPES.official_gemini;
    }
    return PROFILE_PRODUCT_TYPES.third_party_api;
  }

  if (connectorId === "openai") {
    if (
      isOfficialBaseUrl(baseUrl, OFFICIAL_OPENAI_BASE_URL) &&
      apiStyle === "openai-responses"
    ) {
      return PROFILE_PRODUCT_TYPES.official_openai;
    }
    return PROFILE_PRODUCT_TYPES.third_party_api;
  }

  if (
    isOfficialBaseUrl(baseUrl, OFFICIAL_GEMINI_BASE_URL) &&
    apiStyle === "gemini-generate-content"
  ) {
    return PROFILE_PRODUCT_TYPES.official_gemini;
  }
  return PROFILE_PRODUCT_TYPES.third_party_api;
}

function deriveApiStyleFromProduct(connectorId, productType, currentValue) {
  if (productType === PROFILE_PRODUCT_TYPES.official_openai) {
    return connectorId === "image" ? "openai-images" : "openai-responses";
  }
  if (productType === PROFILE_PRODUCT_TYPES.official_gemini) {
    return "gemini-generate-content";
  }
  return normalizeApiStyle(
    currentValue,
    connectorId === "image" ? "openai-images" : "openai-chat-completions"
  );
}

function buildConnectorProfileConfig(
  connectorId,
  runtimeSegment,
  storedProfile,
  options = {}
) {
  const includeSecrets = options.includeSecrets === true;
  const inferredProductType = inferProductType(
    connectorId,
    runtimeSegment.baseUrl,
    runtimeSegment.apiStyle
  );
  const productType = Object.values(PROFILE_PRODUCT_TYPES).includes(
    String(storedProfile?.productType || "").trim()
  )
    ? String(storedProfile.productType).trim()
    : inferredProductType;
  const detectedModels = Array.isArray(storedProfile?.detectedModels)
    ? Array.from(
        new Set(
          storedProfile.detectedModels
            .map((item) => String(item || "").trim())
            .filter(Boolean)
        )
      )
    : [];
  const detectionSource =
    typeof storedProfile?.detectionSource === "string" &&
    storedProfile.detectionSource.trim()
      ? storedProfile.detectionSource.trim()
      : detectedModels.length
        ? "catalog"
        : "none";
  return {
    id: connectorId,
    connectorId,
    name: String(
      storedProfile?.name ||
        (connectorId === "openai"
          ? "OpenAI 连接器"
          : connectorId === "gemini"
            ? "Gemini 连接器"
            : "图片生成连接器")
    ).trim(),
    productType,
    baseUrl: runtimeSegment.baseUrl,
    apiKey: includeSecrets ? runtimeSegment.key || "" : "",
    hasStoredApiKey: Boolean(runtimeSegment.key),
    apiStyle: deriveApiStyleFromProduct(
      connectorId,
      productType,
      runtimeSegment.apiStyle
    ),
    model: runtimeSegment.model,
    detectedModels,
    detectionSource
  };
}

function buildBrowserSettingsConfig(browserRuntime) {
  return {
    configPath: browserRuntime.playwrightConfigPath || "",
    targetsDir:
      browserRuntime.playwrightTargetsDir || "./config/browser-targets",
    defaultTargetId: browserRuntime.defaultTargetId || "seedance-2",
    headless: String(browserRuntime.headless || "false"),
    browserChannel: browserRuntime.browserChannel || "",
    executablePath: browserRuntime.browserExecutablePath || "",
    userDataDir: browserRuntime.userDataDir || "./.playwright-profile",
    timeoutMs: String(
      browserRuntime.commandTimeoutMs || browserRuntime.timeoutMs || 720000
    ),
    command: browserRuntime.command || ""
  };
}

function normalizeConnectorProfileInput(input, fallback) {
  const connectorId =
    String(input?.connectorId || fallback?.connectorId || "openai").trim() ===
    "gemini"
      ? "gemini"
      : String(input?.connectorId || fallback?.connectorId || "openai").trim() ===
          "image"
        ? "image"
        : "openai";
  const fallbackProductType =
    fallback?.productType ||
    (connectorId === "gemini"
      ? PROFILE_PRODUCT_TYPES.official_gemini
      : PROFILE_PRODUCT_TYPES.official_openai);
  const baseUrlFallback =
    connectorId === "openai"
      ? OFFICIAL_OPENAI_BASE_URL
      : connectorId === "gemini"
        ? OFFICIAL_GEMINI_BASE_URL
        : OFFICIAL_OPENAI_BASE_URL;
  const productType = Object.values(PROFILE_PRODUCT_TYPES).includes(
    String(input?.productType || "").trim()
  )
    ? String(input.productType).trim()
    : fallbackProductType;

  return {
    id: connectorId,
    connectorId,
    name: String(
      input?.name ||
        fallback?.name ||
        (connectorId === "openai"
          ? "OpenAI 连接器"
          : connectorId === "gemini"
            ? "Gemini 连接器"
            : "图片生成连接器")
    ).trim(),
    productType,
    baseUrl: normalizeBaseUrl(
      input?.baseUrl,
      fallback?.baseUrl || baseUrlFallback
    ),
    apiKey: String(input?.apiKey || fallback?.apiKey || "").trim(),
    apiStyle: deriveApiStyleFromProduct(
      connectorId,
      productType,
      input?.apiStyle || fallback?.apiStyle
    ),
    model: String(input?.model || fallback?.model || "").trim(),
    detectedModels: Array.isArray(input?.detectedModels)
      ? input.detectedModels
          .map((item) => String(item || "").trim())
          .filter(Boolean)
      : fallback?.detectedModels || [],
    detectionSource:
      typeof input?.detectionSource === "string" && input.detectionSource.trim()
        ? input.detectionSource.trim()
        : typeof fallback?.detectionSource === "string" &&
            fallback.detectionSource.trim()
          ? fallback.detectionSource.trim()
          : "none"
  };
}

function getRuntimeConfig() {
  migrateLegacySecretsFromEnvFiles();
  const fileEnv = loadEnvFiles();

  const openaiKey = getSecretValue(
    "OPENAI_API_KEY",
    fileEnv,
    SECRET_ACCOUNTS.openai
  );
  const openaiBaseUrl = normalizeBaseUrl(
    getEnvValue("OPENAI_BASE_URL", fileEnv),
    OFFICIAL_OPENAI_BASE_URL
  );
  const openaiApiStyle = normalizeApiStyle(
    getEnvValue("OPENAI_API_STYLE", fileEnv),
    "openai-responses"
  );
  const geminiKey = getSecretValue(
    "GEMINI_API_KEY",
    fileEnv,
    SECRET_ACCOUNTS.gemini
  );
  const geminiBaseUrl = normalizeBaseUrl(
    getEnvValue("GEMINI_BASE_URL", fileEnv),
    OFFICIAL_GEMINI_BASE_URL
  );
  const geminiApiStyle = normalizeApiStyle(
    getEnvValue("GEMINI_API_STYLE", fileEnv),
    "gemini-generate-content"
  );
  const openaiModel = getEnvValue("OPENAI_MODEL", fileEnv) || "gpt-5.2";
  const geminiModel =
    getEnvValue("GEMINI_MODEL", fileEnv) || "gemini-3.1-pro-preview";
  const imageKey = getSecretValue(
    "IMAGE_API_KEY",
    fileEnv,
    SECRET_ACCOUNTS.image
  );
  const imageBaseUrl = normalizeBaseUrl(
    getEnvValue("IMAGE_BASE_URL", fileEnv),
    OFFICIAL_OPENAI_BASE_URL
  );
  const imageApiStyle = normalizeApiStyle(
    getEnvValue("IMAGE_API_STYLE", fileEnv),
    "openai-images"
  );
  const imageModel = getEnvValue("IMAGE_MODEL", fileEnv) || "gpt-image-1.5";
  const browserAutomationCommand = getEnvValue(
    "BROWSER_AUTOMATION_COMMAND",
    fileEnv
  );
  const playwrightConfigPath = getEnvValue("PLAYWRIGHT_CONFIG_PATH", fileEnv);
  const playwrightTargetsDir =
    getEnvValue("PLAYWRIGHT_TARGETS_DIR", fileEnv) ||
    "./config/browser-targets";
  const playwrightDefaultTargetId =
    getEnvValue("PLAYWRIGHT_DEFAULT_TARGET_ID", fileEnv) || "seedance-2";
  const playwrightHeadless = getEnvValue("PLAYWRIGHT_HEADLESS", fileEnv);
  const playwrightBrowserChannel = getEnvValue(
    "PLAYWRIGHT_BROWSER_CHANNEL",
    fileEnv
  );
  const playwrightExecutablePath = getEnvValue(
    "PLAYWRIGHT_EXECUTABLE_PATH",
    fileEnv
  );
  const playwrightUserDataDir = getEnvValue(
    "PLAYWRIGHT_USER_DATA_DIR",
    fileEnv
  );
  const browserAutomationTimeoutMs =
    Number(getEnvValue("BROWSER_AUTOMATION_TIMEOUT_MS", fileEnv) || 0) ||
    undefined;
  const detectedTargets = listBrowserTargets({ playwrightTargetsDir });
  const browserDriver = browserAutomationCommand
    ? "command"
    : playwrightConfigPath || detectedTargets.length
      ? "playwright"
      : "simulation";

  return {
    openai: {
      id: "openai",
      configured: Boolean(openaiKey),
      executionMode: openaiKey ? "live" : "simulation",
      key: openaiKey,
      baseUrl: openaiBaseUrl,
      apiStyle: openaiApiStyle,
      model: openaiModel,
      requiredEnv: [
        "OPENAI_BASE_URL",
        "OPENAI_API_STYLE",
        "OPENAI_MODEL",
        "OPENAI_API_KEY（安全存储）"
      ]
    },
    gemini: {
      id: "gemini",
      configured: Boolean(geminiKey),
      executionMode: geminiKey ? "live" : "simulation",
      key: geminiKey,
      baseUrl: geminiBaseUrl,
      apiStyle: geminiApiStyle,
      model: geminiModel,
      requiredEnv: [
        "GEMINI_BASE_URL",
        "GEMINI_API_STYLE",
        "GEMINI_MODEL",
        "GEMINI_API_KEY（安全存储）"
      ]
    },
    image: {
      id: "image",
      configured: Boolean(imageKey),
      executionMode: imageKey ? "live" : "simulation",
      key: imageKey,
      baseUrl: imageBaseUrl,
      apiStyle: imageApiStyle,
      model: imageModel,
      productType: inferProductType("image", imageBaseUrl, imageApiStyle),
      requiredEnv: [
        "IMAGE_BASE_URL",
        "IMAGE_API_STYLE",
        "IMAGE_MODEL",
        "IMAGE_API_KEY（安全存储）"
      ]
    },
    browser: {
      id: "browser",
      configured: browserDriver !== "simulation",
      driver: browserDriver,
      executionMode: browserDriver === "simulation" ? "simulation" : "live",
      command: browserAutomationCommand,
      commandTimeoutMs: browserAutomationTimeoutMs,
      fallbackModel: "Playwright / 命令连接器",
      headless: playwrightHeadless,
      browserChannel: playwrightBrowserChannel,
      browserExecutablePath: playwrightExecutablePath,
      playwrightConfigPath,
      playwrightTargetsDir,
      requiredEnv: [
        "PLAYWRIGHT_CONFIG_PATH",
        "PLAYWRIGHT_TARGETS_DIR",
        "PLAYWRIGHT_DEFAULT_TARGET_ID",
        "BROWSER_AUTOMATION_COMMAND"
      ],
      defaultTargetId: playwrightDefaultTargetId,
      userDataDir: playwrightUserDataDir
    }
  };
}

function getEditableRuntimeConfig(options = {}) {
  const includeSecrets = options.includeSecrets === true;
  const runtime = getRuntimeConfig();
  const structured = loadStructuredRuntimeState();
  const secretStore = getSecretStoreInfo();
  return {
    storageMode: "connector-profiles+secure-secrets",
    storagePath: runtimeConfigFile,
    secretStorageMode: secretStore.driver,
    secretStorageLabel: secretStore.label,
    secretStorageLocation: secretStore.location,
    profiles: [
      buildConnectorProfileConfig(
        "openai",
        runtime.openai,
        structured.profiles?.openai,
        { includeSecrets }
      ),
      buildConnectorProfileConfig(
        "gemini",
        runtime.gemini,
        structured.profiles?.gemini,
        { includeSecrets }
      ),
      buildConnectorProfileConfig(
        "image",
        runtime.image,
        structured.profiles?.image,
        { includeSecrets }
      )
    ],
    browserSettings: {
      ...structured.browserSettings,
      ...buildBrowserSettingsConfig(runtime.browser)
    }
  };
}

async function saveEditableValues(nextValues) {
  const envFilePath = envFiles[0];
  const managedValues = {};
  editableEnvKeys.forEach((key) => {
    const value =
      nextValues && Object.prototype.hasOwnProperty.call(nextValues, key)
        ? nextValues[key]
        : "";
    managedValues[key] = String(value || "").trim();
  });

  let existingLines = [];
  if (fs.existsSync(envFilePath)) {
    existingLines = fs.readFileSync(envFilePath, "utf8").split(/\r?\n/);
  }

  const managedKeySet = new Set([...editableEnvKeys, ...legacySecretEnvKeys]);
  const filteredLines = existingLines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      return true;
    }
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    return !match || !managedKeySet.has(match[1]);
  });

  const managedLines = editableEnvKeys
    .filter((key) => managedValues[key])
    .map((key) => `${key}=${serializeEnvValue(managedValues[key])}`);

  const nextLines = [
    ...filteredLines.filter(
      (line, index, array) => !(line === "" && array[index - 1] === "")
    )
  ];
  if (
    nextLines.length &&
    nextLines[nextLines.length - 1] !== "" &&
    managedLines.length
  ) {
    nextLines.push("");
  }
  nextLines.push(...managedLines);

  await fs.promises.writeFile(
    envFilePath,
    `${nextLines.join("\n").replace(/\n{3,}/g, "\n\n")}\n`,
    "utf8"
  );
  return getEditableRuntimeConfig();
}

async function saveEditableRuntimeConfig(nextConfig) {
  const current = getEditableRuntimeConfig({ includeSecrets: true });
  const profiles = Array.isArray(nextConfig?.profiles)
    ? nextConfig.profiles
    : current.profiles;
  const browserSettings =
    nextConfig?.browserSettings &&
    typeof nextConfig.browserSettings === "object"
      ? nextConfig.browserSettings
      : current.browserSettings;

  const openaiProfile = normalizeConnectorProfileInput(
    profiles.find((item) => item.connectorId === "openai"),
    current.profiles.find((item) => item.connectorId === "openai")
  );
  const geminiProfile = normalizeConnectorProfileInput(
    profiles.find((item) => item.connectorId === "gemini"),
    current.profiles.find((item) => item.connectorId === "gemini")
  );
  const imageProfile = normalizeConnectorProfileInput(
    profiles.find((item) => item.connectorId === "image"),
    current.profiles.find((item) => item.connectorId === "image")
  );

  if (openaiProfile.apiKey) {
    setSecret(SECRET_ACCOUNTS.openai, openaiProfile.apiKey);
  }
  if (geminiProfile.apiKey) {
    setSecret(SECRET_ACCOUNTS.gemini, geminiProfile.apiKey);
  }
  if (imageProfile.apiKey) {
    setSecret(SECRET_ACCOUNTS.image, imageProfile.apiKey);
  }

  const nextValues = {
    OPENAI_BASE_URL: openaiProfile.baseUrl,
    OPENAI_API_STYLE: deriveApiStyleFromProduct(
      "openai",
      openaiProfile.productType,
      openaiProfile.apiStyle
    ),
    OPENAI_MODEL: openaiProfile.model,
    GEMINI_BASE_URL: geminiProfile.baseUrl,
    GEMINI_API_STYLE: deriveApiStyleFromProduct(
      "gemini",
      geminiProfile.productType,
      geminiProfile.apiStyle
    ),
    GEMINI_MODEL: geminiProfile.model,
    IMAGE_BASE_URL: imageProfile.baseUrl,
    IMAGE_API_STYLE: deriveApiStyleFromProduct(
      "image",
      imageProfile.productType,
      imageProfile.apiStyle
    ),
    IMAGE_MODEL: imageProfile.model,
    PLAYWRIGHT_TARGETS_DIR: String(browserSettings.targetsDir || "").trim(),
    PLAYWRIGHT_DEFAULT_TARGET_ID: String(
      browserSettings.defaultTargetId || ""
    ).trim(),
    PLAYWRIGHT_HEADLESS: String(browserSettings.headless || "").trim(),
    PLAYWRIGHT_BROWSER_CHANNEL: String(
      browserSettings.browserChannel || ""
    ).trim(),
    PLAYWRIGHT_EXECUTABLE_PATH: String(
      browserSettings.executablePath || ""
    ).trim(),
    PLAYWRIGHT_USER_DATA_DIR: String(browserSettings.userDataDir || "").trim(),
    BROWSER_AUTOMATION_TIMEOUT_MS: String(
      browserSettings.timeoutMs || ""
    ).trim(),
    BROWSER_AUTOMATION_COMMAND: String(browserSettings.command || "").trim(),
    PLAYWRIGHT_CONFIG_PATH: String(browserSettings.configPath || "").trim()
  };
  await saveEditableValues(nextValues);
  await saveStructuredRuntimeState({
    profiles: {
      openai: {
        name: openaiProfile.name,
        productType: openaiProfile.productType,
        detectedModels: openaiProfile.detectedModels,
        detectionSource: openaiProfile.detectionSource
      },
      gemini: {
        name: geminiProfile.name,
        productType: geminiProfile.productType,
        detectedModels: geminiProfile.detectedModels,
        detectionSource: geminiProfile.detectionSource
      },
      image: {
        name: imageProfile.name,
        productType: imageProfile.productType,
        detectedModels: imageProfile.detectedModels,
        detectionSource: imageProfile.detectionSource
      }
    },
    browserSettings
  });
  return getEditableRuntimeConfig();
}

module.exports = {
  OFFICIAL_GEMINI_BASE_URL,
  OFFICIAL_OPENAI_BASE_URL,
  PROFILE_PRODUCT_TYPES,
  buildBrowserSettingsConfig,
  deriveApiStyleFromProduct,
  getEditableRuntimeConfig,
  getRuntimeConfig,
  inferProductType,
  isOfficialBaseUrl,
  normalizeApiStyle,
  normalizeConnectorProfileInput,
  runtimeConfigFile,
  saveEditableRuntimeConfig
};
