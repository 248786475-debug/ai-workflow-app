const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const projectRoot = path.join(__dirname, "..");
const defaultTargetsDir = path.join(projectRoot, "config", "browser-targets");

const DEFAULT_TIMEOUT_MS = 12 * 60 * 1000;

const MIME_EXTENSIONS = {
  "application/json": ".json",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "text/plain": ".txt",
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm"
};

function toBoolean(value, fallback = false) {
  if (typeof value === "boolean") {
    return value;
  }
  const normalized = String(value || "")
    .trim()
    .toLowerCase();
  if (!normalized) {
    return fallback;
  }
  return ["1", "true", "yes", "on"].includes(normalized);
}

function tryLoadPlaywright() {
  try {
    return require("playwright");
  } catch {
    return null;
  }
}

function resolveProjectPath(input) {
  if (!input) {
    return null;
  }
  if (path.isAbsolute(input)) {
    return input;
  }
  return path.join(projectRoot, input);
}

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}

function ensureStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || "").trim()).filter(Boolean);
  }

  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }

  return [];
}

function inferExtension(fileName, mimeType, fallback = ".bin") {
  const rawName = String(fileName || "").trim();
  if (rawName && path.extname(rawName)) {
    return path.extname(rawName);
  }
  return MIME_EXTENSIONS[String(mimeType || "").toLowerCase()] || fallback;
}

function normalizeTargetId(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function getTargetsDir(runtimeConfig) {
  return resolveProjectPath(
    runtimeConfig.playwrightTargetsDir || defaultTargetsDir
  );
}

function summarizeSelectors(config) {
  const selectors = config.selectors || {};
  return [
    ensureStringArray(selectors.promptInput).length ? "提示词输入" : "",
    ensureStringArray(selectors.uploadInput).length ? "素材上传" : "",
    ensureStringArray(selectors.submitButton).length ? "提交按钮" : "",
    ensureStringArray(selectors.resultDownloadLink).length ||
    ensureStringArray(selectors.resultImage).length ||
    ensureStringArray(selectors.resultVideo).length
      ? "结果抓取"
      : ""
  ].filter(Boolean);
}

function getVerificationState(config) {
  const value = String(config?.verificationState || "")
    .trim()
    .toLowerCase();
  if (["verified", "estimated", "template"].includes(value)) {
    return value;
  }

  return toBoolean(config?.isTemplate, false) ? "template" : "estimated";
}

function getVerificationMode(config) {
  const value = String(config?.verificationMode || "")
    .trim()
    .toLowerCase();
  if (["automatic", "assisted", "manual"].includes(value)) {
    return value;
  }
  return "manual";
}

function verificationStateLabel(value) {
  if (value === "verified") {
    return "已验证";
  }

  if (value === "template") {
    return "模板";
  }

  return "待校验";
}

function verificationModeLabel(value) {
  if (value === "automatic") {
    return "自动";
  }
  if (value === "assisted") {
    return "半自动";
  }
  return "手动";
}

function isTemplateConfig(config) {
  return getVerificationState(config) === "template";
}

function normalizeSelectorValue(value) {
  const selectors = ensureStringArray(value);
  if (!selectors.length) {
    return undefined;
  }

  return selectors.length === 1 ? selectors[0] : selectors;
}

function normalizeSelectorMap(input, keys) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};
  keys.forEach((key) => {
    const value = normalizeSelectorValue(source[key]);
    if (value) {
      result[key] = value;
    }
  });
  return result;
}

function selectorLabel(value) {
  return ensureStringArray(value).join(" | ");
}

function listBrowserTargets(runtimeConfig = {}) {
  const targetsDir = getTargetsDir(runtimeConfig);
  if (!targetsDir || !fs.existsSync(targetsDir)) {
    return [];
  }

  return fs
    .readdirSync(targetsDir)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort()
    .map((fileName) => {
      const filePath = path.join(targetsDir, fileName);
      try {
        const config = parseJsonFile(filePath);
        const targetId = normalizeTargetId(
          config.id || path.basename(fileName, ".json")
        );
        return {
          id: targetId,
          available: true,
          category: config.category || "浏览器工具",
          configPath: filePath,
          description: config.description || "浏览器自动化目标预设。",
          docsUrl: config.docsUrl || "",
          isTemplate: isTemplateConfig(config),
          loginRequired: toBoolean(config.loginRequired, false),
          model: config.model || "",
          name: config.name || targetId,
          provider: config.provider || config.name || targetId,
          selectors: summarizeSelectors(config),
          setupNotes: ensureStringArray(config.setupNotes),
          tags: ensureArray(config.tags).map((item) => String(item)),
          targetUrl: config.targetUrl || "",
          manualFallback: toBoolean(config.manualFallback, false),
          manualPortalName: String(config.manualPortalName || "").trim(),
          manualSteps: ensureStringArray(config.manualSteps),
          verificationState: getVerificationState(config),
          verificationMode: getVerificationMode(config)
        };
      } catch (error) {
        return {
          id: normalizeTargetId(path.basename(fileName, ".json")) || fileName,
          available: false,
          category: "浏览器工具",
          configPath: filePath,
          description: `配置解析失败：${error.message}`,
          docsUrl: "",
          isTemplate: false,
          loginRequired: false,
          model: "",
          name: path.basename(fileName, ".json"),
          provider: "配置异常",
          selectors: [],
          setupNotes: [],
          tags: ["invalid"],
          targetUrl: "",
          manualFallback: false,
          manualPortalName: "",
          manualSteps: [],
          verificationState: "estimated",
          verificationMode: "manual"
        };
      }
    });
}

function normalizeTimeouts(input) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};
  [
    "defaultTimeoutMs",
    "navigationTimeoutMs",
    "readyTimeoutMs",
    "resultTimeoutMs",
    "timeoutMs"
  ].forEach((key) => {
    if (source[key] == null || source[key] === "") {
      return;
    }
    const value = Number(source[key]);
    if (Number.isFinite(value) && value > 0) {
      result[key] = value;
    }
  });
  return result;
}

function normalizeStringMap(input, keys) {
  const source = input && typeof input === "object" ? input : {};
  const result = {};
  keys.forEach((key) => {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      result[key] = value.trim();
    }
  });
  return result;
}

function validateBrowserTargetConfig(input, options = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("浏览器目标配置必须是 JSON 对象。");
  }

  const normalizedId = normalizeTargetId(input.id || options.targetId || "");
  if (!normalizedId) {
    throw new Error("浏览器目标 ID 不能为空。");
  }

  if (
    options.targetId &&
    normalizeTargetId(options.targetId) !== normalizedId
  ) {
    throw new Error("编辑现有目标时不允许修改目标 ID。");
  }

  const name = String(input.name || "").trim();
  if (!name) {
    throw new Error("浏览器目标名称不能为空。");
  }

  const verificationState = ["verified", "estimated", "template"].includes(
    String(input.verificationState || "")
      .trim()
      .toLowerCase()
  )
    ? String(input.verificationState || "")
        .trim()
        .toLowerCase()
    : toBoolean(input.isTemplate, false)
      ? "template"
      : "estimated";
  const verificationMode = ["automatic", "assisted", "manual"].includes(
    String(input.verificationMode || "")
      .trim()
      .toLowerCase()
  )
    ? String(input.verificationMode || "")
        .trim()
        .toLowerCase()
    : "manual";

  const config = {
    id: normalizedId,
    name,
    provider: String(input.provider || name).trim(),
    category: String(input.category || "浏览器工具").trim(),
    description: String(input.description || "").trim(),
    docsUrl: String(input.docsUrl || "").trim(),
    isTemplate: verificationState === "template",
    loginRequired: toBoolean(input.loginRequired, false),
    tags: ensureArray(input.tags)
      .map((item) => String(item).trim())
      .filter(Boolean),
    browserType: String(input.browserType || "chromium").trim(),
    model: String(input.model || "").trim(),
    setupNotes: ensureStringArray(input.setupNotes),
    targetUrl: String(input.targetUrl || "").trim(),
    manualFallback: toBoolean(input.manualFallback, false),
    manualPortalName: String(input.manualPortalName || "").trim(),
    manualSteps: ensureStringArray(input.manualSteps),
    verificationState,
    verificationMode,
    promptTemplate:
      typeof input.promptTemplate === "string"
        ? input.promptTemplate
        : "{{prompt}}",
    launchOptions: {
      ...normalizeStringMap(input.launchOptions, [
        "channel",
        "executablePath",
        "storageStatePath",
        "userDataDir"
      ]),
      headless: toBoolean(input.launchOptions?.headless, false),
      args: ensureArray(input.launchOptions?.args)
        .map((item) => String(item))
        .filter(Boolean)
    },
    selectors: normalizeSelectorMap(input.selectors, [
      "ready",
      "promptInput",
      "uploadInput",
      "submitButton",
      "resultDownloadLink",
      "resultImage",
      "resultVideo",
      "statusText"
    ]),
    timings: normalizeTimeouts(input.timings),
    result: {
      ...normalizeStringMap(input.result, [
        "fileName",
        "mimeType",
        "downloadAttribute",
        "imageAttribute",
        "videoAttribute"
      ]),
      ...(normalizeSelectorValue(input.result?.downloadTriggerSelector)
        ? {
            downloadTriggerSelector: normalizeSelectorValue(
              input.result?.downloadTriggerSelector
            )
          }
        : {}),
      ...normalizeTimeouts(input.result)
    }
  };

  if (verificationState !== "template" && !config.targetUrl) {
    throw new Error("非模板浏览器目标必须提供 targetUrl。");
  }

  if (Array.isArray(input.steps)) {
    config.steps = input.steps;
  }

  return config;
}

function getBrowserTargetConfigPath(runtimeConfig, targetId) {
  const normalizedId = normalizeTargetId(targetId);
  if (!normalizedId) {
    throw new Error("浏览器目标 ID 无效。");
  }
  const targetsDir = getTargetsDir(runtimeConfig);
  return path.join(targetsDir, `${normalizedId}.json`);
}

function readBrowserTargetConfig(runtimeConfig, targetId) {
  const configPath = getBrowserTargetConfigPath(runtimeConfig, targetId);
  if (!fs.existsSync(configPath)) {
    throw new Error("未找到指定的浏览器目标配置。");
  }
  return {
    config: parseJsonFile(configPath),
    configPath
  };
}

async function saveBrowserTargetConfig(runtimeConfig, input, options = {}) {
  const config = validateBrowserTargetConfig(input, {
    targetId: options.targetId
  });
  const targetsDir = getTargetsDir(runtimeConfig);
  await fs.promises.mkdir(targetsDir, { recursive: true });

  const configPath = getBrowserTargetConfigPath(runtimeConfig, config.id);
  const exists = fs.existsSync(configPath);
  if (options.mode === "create" && exists) {
    throw new Error("同名浏览器目标已存在，请更换目标 ID。");
  }

  if (options.mode === "update" && options.targetId && !exists) {
    throw new Error("待更新的浏览器目标不存在。");
  }

  await fs.promises.writeFile(
    configPath,
    `${JSON.stringify(config, null, 2)}\n`,
    "utf8"
  );
  return {
    config,
    configPath
  };
}

async function deleteBrowserTargetConfig(runtimeConfig, targetId) {
  const configPath = getBrowserTargetConfigPath(runtimeConfig, targetId);
  if (!fs.existsSync(configPath)) {
    throw new Error("待删除的浏览器目标不存在。");
  }
  await fs.promises.unlink(configPath);
  return {
    id: normalizeTargetId(targetId),
    configPath
  };
}

async function persistBrowserTargetConfig(configPath, config) {
  await fs.promises.writeFile(
    configPath,
    `${JSON.stringify(config, null, 2)}\n`,
    "utf8"
  );
}

function resolveTargetDescriptor(runtimeConfig, targetId) {
  const explicitConfigPath = resolveProjectPath(
    runtimeConfig.playwrightConfigPath || ""
  );
  const browserTargets = listBrowserTargets(runtimeConfig);
  const normalizedTargetId = normalizeTargetId(
    targetId || runtimeConfig.defaultTargetId || ""
  );

  if (normalizedTargetId) {
    const matchedTarget = browserTargets.find(
      (target) => target.id === normalizedTargetId && target.available
    );
    if (matchedTarget) {
      return {
        config: parseJsonFile(matchedTarget.configPath),
        configPath: matchedTarget.configPath,
        source: "preset",
        target: matchedTarget
      };
    }
    return null;
  }

  if (explicitConfigPath && fs.existsSync(explicitConfigPath)) {
    const config = parseJsonFile(explicitConfigPath);
    return {
      config,
      configPath: explicitConfigPath,
      source: "explicit",
      target: {
        id:
          normalizeTargetId(config.id || "custom-playwright") ||
          "custom-playwright",
        name: config.name || "自定义 Playwright 目标",
        model: config.model || "",
        provider: config.provider || config.name || "自定义 Playwright 目标"
      }
    };
  }

  const fallbackTarget = browserTargets.find((target) => target.available);
  if (fallbackTarget) {
    return {
      config: parseJsonFile(fallbackTarget.configPath),
      configPath: fallbackTarget.configPath,
      source: "preset",
      target: fallbackTarget
    };
  }

  return null;
}

function sanitizeTemplateValue(value) {
  if (value == null) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.join("\n");
  }
  return String(value);
}

function replaceTemplateTokens(input, templateContext) {
  if (typeof input !== "string") {
    return input;
  }
  return input.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, token) =>
    sanitizeTemplateValue(templateContext[token])
  );
}

function buildTemplateContext(payload) {
  const assetPaths = ensureArray(payload.assets)
    .map((asset) => String(asset?.storedPath || "").trim())
    .filter(Boolean);

  return {
    approvedPrompt: payload.approvedPrompt || payload.prompt || "",
    assetCount: String(assetPaths.length),
    assetNames: ensureArray(payload.assets)
      .map((asset) => String(asset?.name || "").trim())
      .filter(Boolean),
    assetPaths,
    firstAssetPath: assetPaths[0] || "",
    model: payload.model || "",
    projectId: payload.projectId || "",
    projectName: payload.projectName || "",
    prompt: payload.prompt || "",
    referencePrompt: payload.referencePrompt || "",
    runId: payload.runId || "",
    storyboard: payload.storyboard || "",
    videoPrompt: payload.videoPrompt || payload.prompt || ""
  };
}

function buildManualExecutionPlan(descriptor, payload, reason) {
  const config = descriptor?.config || {};
  const target = descriptor?.target || {};
  const templateContext = buildTemplateContext(payload);
  const prompt =
    replaceTemplateTokens(
      config.promptTemplate || "{{prompt}}",
      templateContext
    ).trim() ||
    payload.prompt ||
    "";
  const assetLines = ensureArray(payload.assets).map((asset, index) => {
    const name = String(asset?.name || `素材 ${index + 1}`).trim();
    const filePath = String(asset?.storedPath || asset?.publicUrl || "").trim();
    return filePath
      ? `${index + 1}. ${name} -> ${filePath}`
      : `${index + 1}. ${name}`;
  });
  const targetUrl = String(config.targetUrl || target.targetUrl || "").trim();
  const portalName = String(
    config.manualPortalName ||
      target.manualPortalName ||
      target.name ||
      config.name ||
      "目标网页端"
  ).trim();
  const manualSteps = ensureStringArray(config.manualSteps).length
    ? ensureStringArray(config.manualSteps)
    : [
        `打开 ${portalName}，确认已登录正确账号。`,
        "把下方生成提示词粘贴到对应的生成输入框。",
        "按需上传参考素材后提交任务。",
        "等待渲染完成后下载结果文件，并回到本地工作台继续记录或导出。"
      ];
  const lines = [
    `已切换到 ${portalName} 的半自动 / 手动执行。`,
    targetUrl ? `目标入口：${targetUrl}` : "",
    reason ? `触发原因：${reason}` : "",
    "",
    "建议步骤：",
    ...manualSteps.map((step, index) => `${index + 1}. ${step}`),
    "",
    "提交提示词：",
    prompt || "暂无可提交提示词。",
    "",
    "参考素材：",
    ...(assetLines.length
      ? assetLines
      : ["当前项目未登记本地素材路径，请在素材页确认上传结果。"])
  ].filter(Boolean);

  if (config.docsUrl) {
    lines.push("", `参考文档：${config.docsUrl}`);
  }

  return {
    mode: "manual",
    provider:
      target.provider || config.provider || config.name || "浏览器手动执行",
    model: payload.model || config.model || target.model || "浏览器手动执行",
    summary: `已降级到 ${portalName} 手动生成，请在网页端完成当前媒体任务。`,
    output: lines.join("\n"),
    diagnostics: [
      reason,
      targetUrl ? `目标入口：${targetUrl}` : "",
      config.docsUrl ? `文档：${config.docsUrl}` : "",
      config.loginRequired ? "当前目标需要已登录会话。" : ""
    ].filter(Boolean),
    manualPlan: {
      targetName: target.name || config.name || "",
      portalName,
      targetUrl: targetUrl || null,
      docsUrl: config.docsUrl || "",
      prompt,
      assetLines,
      steps: manualSteps
    },
    artifact: null
  };
}

function pickAssetPathsForStep(step, assetPaths) {
  if (!assetPaths.length) {
    return [];
  }
  if (typeof step.assetIndex === "number") {
    return assetPaths[step.assetIndex] ? [assetPaths[step.assetIndex]] : [];
  }
  if (Array.isArray(step.assetIndexes)) {
    return step.assetIndexes.map((index) => assetPaths[index]).filter(Boolean);
  }
  if (step.firstOnly) {
    return [assetPaths[0]];
  }
  return assetPaths;
}

async function resolveLocator(page, selectorInput, options = {}) {
  const selectors = ensureStringArray(selectorInput);
  if (!selectors.length) {
    throw new Error("当前步骤缺少可用选择器。");
  }

  const timeoutMs = Number(options.timeout || DEFAULT_TIMEOUT_MS);
  const state = options.state || "visible";
  const perSelectorTimeout = Math.max(
    1000,
    Math.floor(timeoutMs / selectors.length)
  );
  let lastError = null;

  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    try {
      await locator.waitFor({
        state,
        timeout: perSelectorTimeout
      });
      return {
        locator,
        selector
      };
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `未找到可用选择器：${selectorLabel(selectors)}${lastError?.message ? ` (${lastError.message})` : ""}`
  );
}

async function getElementDataUrl(
  page,
  selector,
  attributeName,
  fallbackMimeType,
  timeoutMs = DEFAULT_TIMEOUT_MS
) {
  const resolved = await resolveLocator(page, selector, {
    state: "visible",
    timeout: timeoutMs
  });
  const locator = resolved.locator;

  const data = await locator.evaluate(
    async (element, options) => {
      const attribute = element.getAttribute(options.attributeName);
      const currentSrc = element.currentSrc || "";
      const href = element.href || "";
      const src = element.src || "";
      const sourceElement = element.querySelector
        ? element.querySelector("source[src]")
        : null;
      const sourceSrc = sourceElement?.getAttribute("src") || "";
      const candidate = attribute || currentSrc || href || src || sourceSrc;

      if (!candidate) {
        return null;
      }

      const resolvedUrl =
        candidate.startsWith("blob:") || candidate.startsWith("data:")
          ? candidate
          : new URL(candidate, window.location.href).href;

      const response = await fetch(resolvedUrl);
      const blob = await response.blob();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("READ_BLOB_FAILED"));
        reader.readAsDataURL(blob);
      });

      return {
        dataUrl: typeof dataUrl === "string" ? dataUrl : "",
        mimeType:
          blob.type ||
          response.headers.get("content-type") ||
          options.fallbackMimeType ||
          "",
        sourceUrl: resolvedUrl,
        sizeBytes: Number(blob.size || 0)
      };
    },
    {
      attributeName,
      fallbackMimeType: fallbackMimeType || ""
    }
  );

  if (!data?.dataUrl) {
    return null;
  }

  const match = data.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return null;
  }

  return {
    contentBase64: match[2],
    mimeType: data.mimeType || match[1] || fallbackMimeType || "",
    selectorUsed: resolved.selector,
    sourceUrl: data.sourceUrl || null,
    sizeBytes: data.sizeBytes || null
  };
}

async function downloadFromTrigger(page, selector, timeoutMs) {
  const resolved = await resolveLocator(page, selector, {
    state: "visible",
    timeout: timeoutMs
  });
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: timeoutMs }),
    resolved.locator.click()
  ]);

  const tempDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "ai-workflow-download-")
  );
  const suggestedFileName =
    download.suggestedFilename() ||
    `video-output${inferExtension("", "video/mp4", ".mp4")}`;
  const tempFilePath = path.join(tempDir, suggestedFileName);
  await download.saveAs(tempFilePath);
  const buffer = await fs.promises.readFile(tempFilePath);

  return {
    contentBase64: buffer.toString("base64"),
    fileName: suggestedFileName,
    mimeType: "",
    selectorUsed: resolved.selector,
    sizeBytes: buffer.byteLength,
    sourcePath: tempFilePath
  };
}

async function launchBrowserSession(playwright, config, runtimeConfig) {
  const browserTypeName =
    config.browserType || runtimeConfig.browserType || "chromium";
  const browserType = playwright[browserTypeName];
  if (!browserType) {
    throw new Error(`不支持的 Playwright 浏览器类型：${browserTypeName}`);
  }

  const launchOptions = {
    args: ensureArray(config.launchOptions?.args),
    channel:
      runtimeConfig.browserChannel ||
      config.launchOptions?.channel ||
      undefined,
    executablePath:
      runtimeConfig.browserExecutablePath ||
      config.launchOptions?.executablePath ||
      undefined,
    headless: toBoolean(
      runtimeConfig.headless,
      typeof config.launchOptions?.headless === "boolean"
        ? config.launchOptions.headless
        : false
    )
  };

  const userDataDir = resolveProjectPath(
    runtimeConfig.userDataDir || config.launchOptions?.userDataDir || ""
  );
  const storageStatePath = resolveProjectPath(
    config.launchOptions?.storageStatePath || ""
  );

  function shouldRetryWithoutChannel(error) {
    if (!launchOptions.channel) {
      return false;
    }
    const message = error instanceof Error ? error.message : String(error);
    return (
      message.includes("Chromium distribution") &&
      message.includes("is not found")
    );
  }

  async function openSession(activeLaunchOptions) {
    if (userDataDir) {
      await fs.promises.mkdir(userDataDir, { recursive: true });
      const context = await browserType.launchPersistentContext(
        userDataDir,
        activeLaunchOptions
      );
      return {
        browser: null,
        context,
        page: context.pages()[0] || (await context.newPage())
      };
    }

    const browser = await browserType.launch(activeLaunchOptions);
    const newContextOptions = {};
    if (storageStatePath && fs.existsSync(storageStatePath)) {
      newContextOptions.storageState = storageStatePath;
    }

    const context = await browser.newContext(newContextOptions);
    const page = await context.newPage();
    return { browser, context, page };
  }

  try {
    return await openSession(launchOptions);
  } catch (error) {
    if (!shouldRetryWithoutChannel(error)) {
      throw error;
    }
    return openSession({
      ...launchOptions,
      channel: undefined
    });
  }
}

async function runConfiguredSteps(page, steps, templateContext, diagnostics) {
  for (const step of steps) {
    const action = String(step?.action || "").trim();
    const selectorInput = step.selector || step.selectors;
    if (!action) {
      continue;
    }

    if (action === "goto") {
      const url = replaceTemplateTokens(
        step.url || step.value || "",
        templateContext
      );
      await page.goto(url, {
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS),
        waitUntil: step.waitUntil || "domcontentloaded"
      });
      diagnostics.push(`已打开页面：${url}`);
      continue;
    }

    if (action === "waitForSelector") {
      const resolved = await resolveLocator(page, selectorInput, {
        state: step.state || "visible",
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      diagnostics.push(`已等待选择器：${resolved.selector}`);
      continue;
    }

    if (action === "click") {
      const resolved = await resolveLocator(page, selectorInput, {
        state: step.state || "visible",
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      await resolved.locator.click({
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      diagnostics.push(`已点击：${resolved.selector}`);
      continue;
    }

    if (action === "fill") {
      const value = replaceTemplateTokens(step.value || "", templateContext);
      const resolved = await resolveLocator(page, selectorInput, {
        state: step.state || "visible",
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      await resolved.locator.fill(value, {
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      diagnostics.push(`已填充：${resolved.selector}`);
      continue;
    }

    if (action === "press") {
      const resolved = await resolveLocator(page, selectorInput, {
        state: step.state || "visible",
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      await resolved.locator.press(step.key || "Enter", {
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      diagnostics.push(`已按键：${step.key || "Enter"}`);
      continue;
    }

    if (action === "upload") {
      const files = pickAssetPathsForStep(step, templateContext.assetPaths);
      if (!files.length) {
        if (step.required) {
          throw new Error(`上传步骤缺少可用素材：${step.selector}`);
        }
        diagnostics.push("上传步骤跳过：当前没有可用素材路径。");
        continue;
      }
      const resolved = await resolveLocator(page, selectorInput, {
        state: step.state || "attached",
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      await resolved.locator.setInputFiles(files, {
        timeout: Number(step.timeoutMs || DEFAULT_TIMEOUT_MS)
      });
      diagnostics.push(`已上传 ${files.length} 个文件。`);
      continue;
    }

    if (action === "waitForTimeout") {
      await page.waitForTimeout(Number(step.timeoutMs || step.value || 1000));
      diagnostics.push(
        `已等待 ${Number(step.timeoutMs || step.value || 1000)} ms。`
      );
      continue;
    }

    throw new Error(`不支持的浏览器步骤动作：${action}`);
  }
}

async function runDefaultFlow(page, config, templateContext, diagnostics) {
  const selectors = config.selectors || {};
  const timings = config.timings || {};
  const navigationTimeoutMs = Number(timings.navigationTimeoutMs || 45000);
  const readyTimeoutMs = Number(timings.readyTimeoutMs || 45000);

  if (config.targetUrl) {
    const targetUrl = replaceTemplateTokens(config.targetUrl, templateContext);
    await page.goto(targetUrl, {
      timeout: navigationTimeoutMs,
      waitUntil: "domcontentloaded"
    });
    diagnostics.push(`已打开页面：${targetUrl}`);
  }

  if (selectors.ready) {
    const resolved = await resolveLocator(page, selectors.ready, {
      state: "visible",
      timeout: readyTimeoutMs
    });
    diagnostics.push(`已检测到页面就绪选择器：${resolved.selector}`);
  }

  if (selectors.promptInput) {
    const resolved = await resolveLocator(page, selectors.promptInput, {
      state: "visible",
      timeout: readyTimeoutMs
    });
    await resolved.locator.fill(
      replaceTemplateTokens(
        config.promptTemplate || "{{prompt}}",
        templateContext
      ),
      {
        timeout: readyTimeoutMs
      }
    );
    diagnostics.push(`已填入提示词：${resolved.selector}`);
  }

  if (selectors.uploadInput && templateContext.assetPaths.length) {
    const resolved = await resolveLocator(page, selectors.uploadInput, {
      state: "attached",
      timeout: readyTimeoutMs
    });
    await resolved.locator.setInputFiles(templateContext.assetPaths, {
      timeout: readyTimeoutMs
    });
    diagnostics.push(
      `已上传 ${templateContext.assetPaths.length} 个素材文件。`
    );
  }

  if (selectors.submitButton) {
    const resolved = await resolveLocator(page, selectors.submitButton, {
      state: "visible",
      timeout: readyTimeoutMs
    });
    await resolved.locator.click({
      timeout: readyTimeoutMs
    });
    diagnostics.push(`已点击提交按钮：${resolved.selector}`);
  }
}

async function resolvePlaywrightArtifact(page, config, diagnostics) {
  const selectors = config.selectors || {};
  const resultConfig = config.result || {};
  const resultTimeoutMs = Number(
    resultConfig.timeoutMs ||
      config.timings?.resultTimeoutMs ||
      DEFAULT_TIMEOUT_MS
  );

  if (resultConfig.downloadTriggerSelector) {
    const artifact = await downloadFromTrigger(
      page,
      resultConfig.downloadTriggerSelector,
      resultTimeoutMs
    );
    diagnostics.push(
      `已通过下载事件获取文件：${artifact.fileName}${artifact.selectorUsed ? `（${artifact.selectorUsed}）` : ""}`
    );
    return artifact;
  }

  if (selectors.resultDownloadLink) {
    const artifact = await getElementDataUrl(
      page,
      selectors.resultDownloadLink,
      resultConfig.downloadAttribute || "href",
      resultConfig.mimeType || "application/octet-stream",
      resultTimeoutMs
    );
    if (artifact) {
      diagnostics.push(
        `已通过下载链接抓取结果文件。${artifact.selectorUsed ? `（${artifact.selectorUsed}）` : ""}`
      );
      return {
        ...artifact,
        fileName:
          resultConfig.fileName ||
          `browser-output${inferExtension("", artifact.mimeType, ".bin")}`
      };
    }
  }

  if (selectors.resultImage) {
    const artifact = await getElementDataUrl(
      page,
      selectors.resultImage,
      resultConfig.imageAttribute || "src",
      resultConfig.mimeType || "image/png",
      resultTimeoutMs
    );
    if (artifact) {
      diagnostics.push(
        `已通过图片元素抓取结果文件。${artifact.selectorUsed ? `（${artifact.selectorUsed}）` : ""}`
      );
      return {
        ...artifact,
        fileName:
          resultConfig.fileName ||
          `image-output${inferExtension("", artifact.mimeType, ".png")}`
      };
    }
  }

  if (selectors.resultVideo) {
    const artifact = await getElementDataUrl(
      page,
      selectors.resultVideo,
      resultConfig.videoAttribute || "src",
      resultConfig.mimeType || "video/mp4",
      resultTimeoutMs
    );
    if (artifact) {
      diagnostics.push(
        `已通过视频元素抓取结果文件。${artifact.selectorUsed ? `（${artifact.selectorUsed}）` : ""}`
      );
      return {
        ...artifact,
        fileName:
          resultConfig.fileName ||
          `video-output${inferExtension("", artifact.mimeType, ".mp4")}`
      };
    }
  }

  return null;
}

async function readStatusText(page, selector) {
  if (!selector) {
    return "";
  }
  const resolved = await resolveLocator(page, selector, {
    state: "visible",
    timeout: 30000
  });
  return (await resolved.locator.innerText()).trim();
}

function normalizeCommandArtifact(input) {
  if (!input || typeof input !== "object") {
    return null;
  }
  return {
    contentBase64:
      typeof input.contentBase64 === "string" ? input.contentBase64 : null,
    fileName: typeof input.fileName === "string" ? input.fileName : null,
    mimeType: typeof input.mimeType === "string" ? input.mimeType : null,
    sizeBytes: Number(input.sizeBytes || 0) || null,
    sourcePath: typeof input.sourcePath === "string" ? input.sourcePath : null
  };
}

async function executeCommandAutomation(runtimeConfig, payload) {
  return new Promise((resolve, reject) => {
    const child = spawn(runtimeConfig.command, {
      cwd: projectRoot,
      shell: true,
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";
    let settled = false;
    const timeoutMs = Number(
      runtimeConfig.commandTimeoutMs || DEFAULT_TIMEOUT_MS
    );
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      child.kill("SIGTERM");
      reject(new Error(`浏览器命令执行超时（>${timeoutMs} ms）`));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        reject(
          new Error(stderr.trim() || `浏览器命令执行失败（退出码 ${code}）`)
        );
        return;
      }

      let parsed = {};
      const trimmed = stdout.trim();
      if (trimmed) {
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          parsed = {
            output: trimmed,
            summary: "自定义命令执行完成，但输出不是 JSON，已按文本结果处理。"
          };
        }
      }

      resolve({
        mode: "live",
        provider: parsed.provider || "自定义命令",
        model: parsed.model || payload.model || "外部脚本",
        summary: parsed.summary || "自定义浏览器命令已执行完成。",
        output: parsed.output || parsed.text || "命令连接器已返回结果。",
        diagnostics: [
          stderr.trim(),
          parsed.diagnostic,
          parsed.transport
        ].filter(Boolean),
        artifact: normalizeCommandArtifact(
          parsed.artifact ||
            parsed.file ||
            parsed.download ||
            parsed.downloads?.[0]
        )
      });
    });

    child.stdin.write(
      `${JSON.stringify({
        action: "video_generation",
        payload
      })}\n`
    );
    child.stdin.end();
  });
}

function validatePlaywrightConfig(runtimeConfig, targetId) {
  const descriptor = resolveTargetDescriptor(runtimeConfig, targetId);
  if (!descriptor) {
    return {
      mode: "simulation",
      status: "warning",
      diagnostics: [
        "未找到可用的 Playwright 目标配置。",
        "浏览器连接器会回退到演示产出。"
      ]
    };
  }

  try {
    const { config, configPath, target } = descriptor;
    const verificationState = getVerificationState(config);
    const diagnostics = [
      `目标：${target?.name || config.name || "未命名目标"}`,
      `配置文件：${configPath}`,
      `目标页面：${config.targetUrl || "未设置"}`,
      `浏览器类型：${config.browserType || "chromium"}`,
      `校验状态：${verificationStateLabel(verificationState)}`
    ];

    if (verificationState === "verified") {
      diagnostics.push(`验证级别：${verificationModeLabel(getVerificationMode(config))}`);
    }

    if (config.docsUrl) {
      diagnostics.push(`文档：${config.docsUrl}`);
    }

    if (config.loginRequired) {
      diagnostics.push("需要登录会话。");
    }

    if (config.manualFallback && config.targetUrl) {
      diagnostics.push(
        `若自动化失败，可降级到 ${config.manualPortalName || target?.name || config.name || "目标网页端"} 手动执行。`
      );
    }

    if (isTemplateConfig(config)) {
      diagnostics.unshift(
        "当前目标仍是模板配置，请先填入真实站点 URL 和选择器。"
      );
      return {
        mode: "simulation",
        status: "warning",
        diagnostics
      };
    }

    if (!tryLoadPlaywright()) {
      diagnostics.unshift("已检测到配置文件，但本地未安装 playwright。");
      return {
        mode: "simulation",
        status: "warning",
        diagnostics
      };
    }

    if (verificationState !== "verified") {
      diagnostics.unshift(
        "当前目标已替换为真实入口，但选择器仍需在已登录页面做一次人工校验。"
      );
      return {
        mode: "live",
        status: "warning",
        diagnostics
      };
    }

    return {
      mode: "live",
      status: "healthy",
      diagnostics
    };
  } catch (error) {
    return {
      mode: "simulation",
      status: "warning",
      diagnostics: [`Playwright 配置文件解析失败：${error.message}`]
    };
  }
}

async function runPlaywrightVerification(runtimeConfig, targetId) {
  const playwright = tryLoadPlaywright();
  if (!playwright) {
    throw new Error("当前环境未安装 Playwright。");
  }

  const descriptor = resolveTargetDescriptor(runtimeConfig, targetId);
  if (!descriptor) {
    throw new Error("未找到 Playwright 目标配置。");
  }

  const { config, configPath, target } = descriptor;
  if (isTemplateConfig(config)) {
    throw new Error("当前浏览器目标仍是模板配置，无法执行实时校验。");
  }

  const diagnostics = [
    `目标：${target?.name || config.name || "未命名目标"}`,
    `配置文件：${configPath}`,
    `目标页面：${config.targetUrl || "未设置"}`
  ];
  const session = await launchBrowserSession(playwright, config, runtimeConfig);

  try {
    const page = session.page;
    page.setDefaultTimeout(
      Number(config.timings?.defaultTimeoutMs || DEFAULT_TIMEOUT_MS)
    );

    if (config.targetUrl) {
      await page.goto(config.targetUrl, {
        timeout: Number(config.timings?.navigationTimeoutMs || 45000),
        waitUntil: "domcontentloaded"
      });
      diagnostics.push(`已打开页面：${config.targetUrl}`);
    }

    if (Array.isArray(config.steps) && config.steps.length) {
      await runConfiguredSteps(
        page,
        config.steps,
        buildTemplateContext({
          projectId: targetId,
          projectName: target?.name || config.name || targetId,
          prompt: ""
        }),
        diagnostics
      );
    }

    const selectors = config.selectors || {};
    let verificationMode = "manual";
    let promptSelectorUsed = "";
    if (selectors.ready) {
      try {
        const ready = await resolveLocator(page, selectors.ready, {
          state: "visible",
          timeout: Number(config.timings?.readyTimeoutMs || 45000)
        });
        diagnostics.push(`页面就绪：${ready.selector}`);
      } catch (error) {
        if (config.manualFallback && config.loginRequired) {
          diagnostics.push(
            `未检测到可编辑工作区，已按手动入口链路继续校验：${error instanceof Error ? error.message : String(error)}`
          );
        } else {
          throw error;
        }
      }
    }

    if (selectors.promptInput) {
      try {
        const promptInput = await resolveLocator(page, selectors.promptInput, {
          state: "visible",
          timeout: Number(config.timings?.readyTimeoutMs || 45000)
        });
        promptSelectorUsed = promptInput.selector;
        diagnostics.push(`提示词输入可用：${promptInput.selector}`);
        await promptInput.locator.fill("校验提示词");
        await page.waitForTimeout(900);
        diagnostics.push("已写入校验提示词以检测提交控件。");
        verificationMode = "assisted";
      } catch (error) {
        if (config.manualFallback && config.loginRequired) {
          diagnostics.push(
            `未检测到提示词输入，已按手动入口链路继续校验：${error instanceof Error ? error.message : String(error)}`
          );
        } else {
          throw error;
        }
      }
    }

    if (selectors.uploadInput) {
      try {
        const upload = await resolveLocator(page, selectors.uploadInput, {
          state: "attached",
          timeout: Number(config.timings?.readyTimeoutMs || 45000)
        });
        diagnostics.push(`上传控件可用：${upload.selector}`);
      } catch (error) {
        diagnostics.push(
          `上传控件暂未发现，将按无素材提交链路继续校验：${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    if (selectors.submitButton) {
      try {
        const submit = await resolveLocator(page, selectors.submitButton, {
          state: "visible",
          timeout: Number(config.timings?.readyTimeoutMs || 45000)
        });
        diagnostics.push(`提交按钮可用：${submit.selector}`);
        verificationMode = "automatic";
      } catch (error) {
        if (verificationMode === "assisted" && config.manualFallback) {
          diagnostics.push(
            `未检测到自动提交控件，已按半自动链路验证通过：${error instanceof Error ? error.message : String(error)}`
          );
        } else if (config.manualFallback && config.loginRequired) {
          diagnostics.push(
            `未检测到可自动提交控件，已按手动入口链路验证通过：${error instanceof Error ? error.message : String(error)}`
          );
        } else {
          throw error;
        }
      }
    } else if (verificationMode === "assisted" && config.manualFallback) {
      diagnostics.push("当前目标未配置提交按钮选择器，已按半自动链路验证通过。");
    }

    const verifiedConfig = {
      ...config,
      verificationState: "verified",
      verificationMode,
      verifiedAt: new Date().toISOString()
    };
    await persistBrowserTargetConfig(configPath, verifiedConfig);

    return {
      mode: "live",
      status: "healthy",
      diagnostics: [
        `实时校验通过，目标已标记为 verified（${verificationModeLabel(verificationMode)}）。`,
        promptSelectorUsed ? `提示词控件：${promptSelectorUsed}` : "",
        ...diagnostics
      ].filter(Boolean)
    };
  } finally {
    await session.context.close().catch(() => {});
    if (session.browser) {
      await session.browser.close().catch(() => {});
    }
  }
}

async function executePlaywrightAutomation(runtimeConfig, payload) {
  const playwright = tryLoadPlaywright();
  if (!playwright) {
    throw new Error("当前环境未安装 Playwright。");
  }

  const descriptor = resolveTargetDescriptor(runtimeConfig, payload.targetId);
  if (!descriptor) {
    throw new Error("未找到 Playwright 配置文件。");
  }

  const { config, configPath, target } = descriptor;
  if (isTemplateConfig(config)) {
    throw new Error(
      "当前浏览器目标仍是模板配置，请先填入真实站点 URL 和选择器。"
    );
  }
  const diagnostics = [
    `Playwright 配置：${configPath}`,
    `目标：${target?.name || config.name || "未命名目标"}`
  ];
  if (getVerificationState(config) !== "verified") {
    diagnostics.push("当前目标为待校验配置，执行前请确认页面仍是最新结构。");
  }
  const templateContext = buildTemplateContext(payload);
  const session = await launchBrowserSession(playwright, config, runtimeConfig);

  try {
    const page = session.page;
    page.setDefaultTimeout(
      Number(config.timings?.defaultTimeoutMs || DEFAULT_TIMEOUT_MS)
    );

    if (Array.isArray(config.steps) && config.steps.length) {
      await runConfiguredSteps(
        page,
        config.steps,
        templateContext,
        diagnostics
      );
    } else {
      await runDefaultFlow(page, config, templateContext, diagnostics);
    }

    const statusText = await readStatusText(
      page,
      config.selectors?.statusText
    ).catch(() => "");
    const artifact = await resolvePlaywrightArtifact(page, config, diagnostics);
    const currentUrl = page.url();

    return {
      mode: "live",
      provider:
        target?.provider ||
        config.provider ||
        config.name ||
        "Playwright 浏览器连接器",
      model: payload.model || config.model || "Playwright",
      summary: artifact
        ? "浏览器自动化已执行完成，并已抓取结果文件。"
        : "浏览器自动化已执行完成，但尚未抓取到可下载结果。",
      output: statusText || `浏览器流程已完成，当前页面：${currentUrl}`,
      diagnostics,
      artifact
    };
  } finally {
    await session.context.close().catch(() => {});
    if (session.browser) {
      await session.browser.close().catch(() => {});
    }
  }
}

function testCommandAutomation(runtimeConfig) {
  return {
    mode: "live",
    status: "healthy",
    diagnostics: [
      "已检测到 BROWSER_AUTOMATION_COMMAND。",
      `命令：${runtimeConfig.command}`,
      `默认目标：${runtimeConfig.defaultTargetId || "未设置"}`
    ]
  };
}

async function executeBrowserAutomation(runtimeConfig, payload) {
  const descriptor = resolveTargetDescriptor(runtimeConfig, payload.targetId);
  const canManualFallback = Boolean(
    descriptor?.config?.manualFallback &&
    (descriptor?.config?.targetUrl || descriptor?.target?.targetUrl)
  );

  if (runtimeConfig.driver === "command" && runtimeConfig.command) {
    try {
      return await executeCommandAutomation(runtimeConfig, payload);
    } catch (error) {
      if (canManualFallback) {
        return buildManualExecutionPlan(descriptor, payload, error.message);
      }
      throw error;
    }
  }

  if (runtimeConfig.driver === "playwright") {
    try {
      return await executePlaywrightAutomation(runtimeConfig, payload);
    } catch (error) {
      if (canManualFallback) {
        return buildManualExecutionPlan(descriptor, payload, error.message);
      }
      throw error;
    }
  }

  if (canManualFallback) {
    return buildManualExecutionPlan(
      descriptor,
      payload,
      "当前浏览器自动化未通过健康检查，已改为半自动 / 手动执行。"
    );
  }

  return {
    mode: "simulation",
    provider: "浏览器自动化",
    model: payload.model || runtimeConfig.fallbackModel || "演示模式",
    summary: "浏览器连接器尚未配置，已回退到演示产出。",
    output: "请先配置 Playwright 或自定义浏览器命令，再执行真实视频生成。",
    diagnostics: ["当前未检测到可用的浏览器执行方案。"],
    artifact: null
  };
}

async function testBrowserAutomation(runtimeConfig, targetId) {
  if (runtimeConfig.driver === "command" && runtimeConfig.command) {
    return testCommandAutomation(runtimeConfig);
  }

  if (runtimeConfig.driver === "playwright") {
    const configValidation = validatePlaywrightConfig(runtimeConfig, targetId);
    if (configValidation.mode !== "live") {
      return configValidation;
    }
    try {
      const liveResult = await runPlaywrightVerification(runtimeConfig, targetId);
      const postValidation = validatePlaywrightConfig(runtimeConfig, targetId);
      return {
        ...liveResult,
        diagnostics: Array.from(
          new Set([...liveResult.diagnostics, ...postValidation.diagnostics])
        )
      };
    } catch (error) {
      return {
        mode: "live",
        status: "warning",
        diagnostics: [
          `实时校验失败：${error instanceof Error ? error.message : String(error)}`,
          ...configValidation.diagnostics
        ]
      };
    }
  }

  return {
    mode: "simulation",
    status: "warning",
    diagnostics: ["当前未配置 Playwright 或自定义浏览器命令。"]
  };
}

async function verifyBrowserTarget(runtimeConfig, targetId) {
  return runPlaywrightVerification(runtimeConfig, targetId);
}

module.exports = {
  deleteBrowserTargetConfig,
  executeBrowserAutomation,
  getBrowserTargetConfigPath,
  inferExtension,
  listBrowserTargets,
  readBrowserTargetConfig,
  resolveProjectPath,
  saveBrowserTargetConfig,
  testBrowserAutomation,
  tryLoadPlaywright,
  validateBrowserTargetConfig,
  validatePlaywrightConfig,
  verifyBrowserTarget
};
