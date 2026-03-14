const {
  OFFICIAL_GEMINI_BASE_URL,
  OFFICIAL_OPENAI_BASE_URL,
  getEditableRuntimeConfig,
  getRuntimeConfig,
  isOfficialBaseUrl,
  normalizeConnectorProfileInput,
  PROFILE_PRODUCT_TYPES
} = require("./runtime-config-store");
const {
  listModelCatalog,
  normalizeBaseUrl,
  resolveModelExecutionConfig
} = require("./model-catalog");

function abortSignal(timeoutMs) {
  return AbortSignal.timeout(timeoutMs);
}

function extractOpenAIText(payload) {
  if (typeof payload?.output_text === "string" && payload.output_text.trim()) {
    return payload.output_text.trim();
  }
  if (typeof payload?.content === "string" && payload.content.trim()) {
    return payload.content.trim();
  }
  if (typeof payload?.response === "string" && payload.response.trim()) {
    return payload.response.trim();
  }
  if (typeof payload?.answer === "string" && payload.answer.trim()) {
    return payload.answer.trim();
  }

  const parts = [];
  (payload?.output || []).forEach((item) => {
    if (item?.type && item.type !== "message") {
      return;
    }
    (item.content || []).forEach((content) => {
      if (
        (content?.type === "output_text" ||
          content?.type === "text" ||
          !content?.type) &&
        typeof content.text === "string"
      ) {
        parts.push(content.text);
      }
      if (typeof content?.output_text === "string") {
        parts.push(content.output_text);
      }
      if (Array.isArray(content?.parts)) {
        content.parts.forEach((part) => {
          if (typeof part?.text === "string") {
            parts.push(part.text);
          }
        });
      }
    });
  });

  return parts.join("\n\n").trim();
}

function extractGeminiText(payload) {
  const candidate = payload?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  return parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

function extractChatCompletionsText(payload) {
  const message = payload?.choices?.[0]?.message || {};
  const content = message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (typeof content?.text === "string") {
    return content.text.trim();
  }
  if (Array.isArray(content?.parts)) {
    return content.parts
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .filter(Boolean)
      .join("\n\n")
      .trim();
  }
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }
        if (typeof part?.text === "string") {
          return part.text;
        }
        return "";
      })
      .filter(Boolean)
      .join("\n\n")
      .trim();
  }
  if (typeof payload?.choices?.[0]?.text === "string") {
    return payload.choices[0].text.trim();
  }
  return "";
}

function extractErrorMessage(payload, fallback) {
  return payload?.error?.message || payload?.message || fallback;
}

function formatUnknownError(error) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return String(error || "未知错误");
}

function buildOpenAICompatibleBaseUrlCandidates(baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl, baseUrl);
  const candidates = [];
  if (!/\/v\d+(?:beta\d*)?$/i.test(normalized)) {
    candidates.push(`${normalized}/v1`);
  }
  candidates.push(normalized);
  return Array.from(
    new Set(
      candidates.map((item) => normalizeBaseUrl(item, item)).filter(Boolean)
    )
  );
}

async function requestOpenAICompatibleJson({
  baseUrl,
  pathName,
  apiKey,
  body,
  timeoutMs = 45000
}) {
  const errors = [];
  const candidates = buildOpenAICompatibleBaseUrlCandidates(baseUrl);
  for (const candidate of candidates) {
    const requestUrl = `${candidate}${pathName}`;
    try {
      const response = await fetch(requestUrl, {
        method: body ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: abortSignal(timeoutMs)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        errors.push(
          `${requestUrl} -> ${extractErrorMessage(payload, `HTTP ${response.status}`)}`
        );
        continue;
      }
      if (
        payload &&
        typeof payload === "object" &&
        !Array.isArray(payload) &&
        Object.keys(payload).length === 0
      ) {
        errors.push(`${requestUrl} -> 返回了空的非标准 payload`);
        continue;
      }
      return { payload, usedBaseUrl: candidate };
    } catch (error) {
      errors.push(`${requestUrl} -> ${formatUnknownError(error)}`);
    }
  }

  throw new Error(errors.join("；") || "OpenAI 兼容请求失败。");
}

async function callOpenAICompatibleTextRequest({
  baseUrl,
  apiKey,
  model,
  prompt,
  instructions,
  maxOutputTokens = 900,
  preferredStyle = "openai-chat-completions",
  connectorLabel = "兼容接口"
}) {
  const styles =
    preferredStyle === "openai-responses"
      ? ["openai-responses", "openai-chat-completions"]
      : ["openai-chat-completions", "openai-responses"];
  const errors = [];

  for (const apiStyle of styles) {
    try {
      if (apiStyle === "openai-chat-completions") {
        const { payload, usedBaseUrl } = await requestOpenAICompatibleJson({
          baseUrl,
          pathName: "/chat/completions",
          apiKey,
          timeoutMs: 45000,
          body: {
            model,
            messages: [
              ...(instructions
                ? [{ role: "system", content: instructions }]
                : []),
              { role: "user", content: prompt }
            ],
            max_tokens: maxOutputTokens
          }
        });
        const text = extractChatCompletionsText(payload);
        if (!text) {
          errors.push(
            `${usedBaseUrl}/chat/completions -> ${connectorLabel} 没有返回可解析的文本内容`
          );
          continue;
        }
        return { text, apiStyle, usedBaseUrl };
      }

      const { payload, usedBaseUrl } = await requestOpenAICompatibleJson({
        baseUrl,
        pathName: "/responses",
        apiKey,
        timeoutMs: 45000,
        body: {
          model,
          input: prompt,
          instructions: instructions || undefined,
          max_output_tokens: maxOutputTokens
        }
      });
      const text = extractOpenAIText(payload);
      if (!text) {
        errors.push(
          `${usedBaseUrl}/responses -> ${connectorLabel} 没有返回可解析的文本内容`
        );
        continue;
      }
      return { text, apiStyle, usedBaseUrl };
    } catch (error) {
      errors.push(formatUnknownError(error));
    }
  }

  throw new Error(errors.join("；") || `${connectorLabel} 文本请求失败。`);
}

async function probeTextModelAvailability({
  connectorId,
  modelId,
  baseUrl,
  apiKey,
  apiStyle
}) {
  const resolved = resolveModelExecutionConfig({
    connectorId,
    modelId,
    configuredBaseUrl: baseUrl,
    configuredApiStyle: apiStyle
  });

  if (connectorId === "openai") {
    await callOpenAICompatibleTextRequest({
      baseUrl: resolved.baseUrl,
      apiKey,
      model: resolved.apiModel || resolved.displayModel,
      prompt: "请只回复 OK。",
      instructions: "这是模型可用性探针。",
      maxOutputTokens: 24,
      preferredStyle: resolved.apiStyle,
      connectorLabel: "OpenAI 模型探针"
    });
    return true;
  }

  if (
    resolved.apiStyle !== "gemini-generate-content" ||
    !isOfficialBaseUrl(resolved.baseUrl, OFFICIAL_GEMINI_BASE_URL)
  ) {
    await callOpenAICompatibleTextRequest({
      baseUrl: resolved.baseUrl,
      apiKey,
      model: resolved.apiModel || resolved.displayModel,
      prompt: "请只回复 OK。",
      instructions: "这是模型可用性探针。",
      maxOutputTokens: 24,
      preferredStyle:
        resolved.apiStyle === "gemini-generate-content"
          ? "openai-chat-completions"
          : resolved.apiStyle,
      connectorLabel: "Gemini 模型探针"
    });
    return true;
  }

  const response = await fetch(
    `${resolved.baseUrl}/models/${encodeURIComponent(resolved.apiModel || resolved.displayModel)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: "请只回复 OK。" }]
          }
        ]
      }),
      signal: abortSignal(15000)
    }
  );
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      extractErrorMessage(
        payload,
        `Gemini 模型探针失败（HTTP ${response.status}）`
      )
    );
  }
  const text = extractGeminiText(payload);
  if (!text) {
    throw new Error("Gemini 模型探针没有返回可解析的文本内容。");
  }
  return true;
}

async function probeConnectorModels(profile) {
  if (profile.connectorId === "image") {
    return [];
  }
  const candidates = listModelCatalog({ connectorId: profile.connectorId }).map(
    (item) => item.id
  );
  const settled = await Promise.allSettled(
    candidates.map(async (modelId) => {
      await probeTextModelAvailability({
        connectorId: profile.connectorId,
        modelId,
        baseUrl: profile.baseUrl,
        apiKey: profile.apiKey,
        apiStyle: profile.apiStyle
      });
      return modelId;
    })
  );
  return settled
    .filter((item) => item.status === "fulfilled")
    .map((item) => item.value);
}

async function detectModelsWithOpenAICompatibleApi(baseUrl, apiKey) {
  const { payload } = await requestOpenAICompatibleJson({
    baseUrl,
    pathName: "/models",
    apiKey,
    timeoutMs: 30000
  });

  const models = Array.isArray(payload?.data)
    ? payload.data.map((item) => String(item?.id || "").trim()).filter(Boolean)
    : Array.isArray(payload?.models)
      ? payload.models
          .map((item) => String(item?.id || item?.name || "").trim())
          .filter(Boolean)
      : [];
  return Array.from(new Set(models));
}

async function detectModelsWithGeminiApi(baseUrl, apiKey) {
  const resolvedBaseUrl = normalizeBaseUrl(baseUrl, baseUrl);
  const targetUrl = `${resolvedBaseUrl}/models?key=${encodeURIComponent(apiKey)}&pageSize=1000`;
  const response = await fetch(targetUrl, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    signal: abortSignal(30000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      extractErrorMessage(
        payload,
        `Gemini 模型检测失败（HTTP ${response.status}）`
      )
    );
  }

  const models = Array.isArray(payload?.models)
    ? payload.models
        .map((item) =>
          String(item?.name || "")
            .trim()
            .replace(/^models\//, "")
        )
        .filter(Boolean)
    : [];
  return Array.from(new Set(models));
}

async function detectConnectorModels(input) {
  const current = getEditableRuntimeConfig({ includeSecrets: true });
  const profile = normalizeConnectorProfileInput(
    input,
    current.profiles.find((item) => item.connectorId === input?.connectorId)
  );
  if (!profile.baseUrl) {
    throw new Error("缺少 Base URL，无法检测模型。");
  }
  if (!profile.apiKey) {
    throw new Error("缺少 API Key，无法检测模型。");
  }

  let models = [];
  let detectionSource = "remote";
  let detectionWarning = "";
  if (
    profile.productType === PROFILE_PRODUCT_TYPES.official_gemini &&
    profile.apiStyle === "gemini-generate-content"
  ) {
    try {
      models = await detectModelsWithGeminiApi(profile.baseUrl, profile.apiKey);
    } catch (error) {
      detectionSource = "catalog";
      detectionWarning =
        error instanceof Error ? error.message : "Gemini 模型检测失败";
      models = listModelCatalog({ connectorId: profile.connectorId }).map(
        (item) => item.id
      );
    }
  } else {
    try {
      models = await detectModelsWithOpenAICompatibleApi(
        profile.baseUrl,
        profile.apiKey
      );
    } catch (error) {
      detectionSource = "catalog";
      detectionWarning =
        error instanceof Error ? error.message : "兼容模型检测失败";
      models = listModelCatalog({ connectorId: profile.connectorId }).map(
        (item) => item.id
      );
    }
  }

  if (!models.length) {
    models = listModelCatalog({ connectorId: profile.connectorId }).map(
      (item) => item.id
    );
    detectionSource = "catalog";
  }

  if (detectionSource === "catalog") {
    try {
      const probedModels = await probeConnectorModels(profile);
      if (probedModels.length) {
        models = probedModels;
        detectionSource = "probe";
        detectionWarning = detectionWarning
          ? `${detectionWarning}；当前网关未开放模型列表，已改为执行探针验证。`
          : "当前网关未开放模型列表，已改为执行探针验证。";
      }
    } catch (error) {
      detectionWarning = detectionWarning
        ? `${detectionWarning}；执行探针也失败：${formatUnknownError(error)}`
        : `执行探针也失败：${formatUnknownError(error)}`;
    }
  }

  return {
    ok: true,
    connectorId: profile.connectorId,
    detectionSource,
    models: Array.from(new Set(models)).sort((left, right) =>
      left.localeCompare(right)
    ),
    warning:
      (detectionSource === "catalog" || detectionSource === "probe") &&
      detectionWarning
        ? detectionSource === "probe"
          ? `未能直接读取模型列表，但已通过真实执行探针验证出 ${models.length} 个模型。详情：${detectionWarning}`
          : `未能从当前 Base URL 直接读取模型列表，已回退到内置模型目录。原始原因：${detectionWarning}`
        : ""
  };
}

function listModelCatalogRuntime() {
  return {
    ok: true,
    models: listModelCatalog()
  };
}

function looksLikeOpenAIKey(value) {
  return /^sk-[A-Za-z0-9]/.test(String(value || "").trim());
}

function looksLikeGoogleApiKey(value) {
  return /^AIza[0-9A-Za-z_-]{16,}$/.test(String(value || "").trim());
}

function getCredentialConfigurationIssue(connectorId, runtime) {
  if (connectorId === "gemini") {
    const gemini = runtime.gemini;
    const openai = runtime.openai;
    if (
      !gemini?.configured ||
      !isOfficialBaseUrl(gemini.baseUrl, OFFICIAL_GEMINI_BASE_URL)
    ) {
      return null;
    }

    if (
      openai?.key &&
      gemini.key &&
      openai.key === gemini.key &&
      isOfficialBaseUrl(openai.baseUrl, OFFICIAL_OPENAI_BASE_URL)
    ) {
      return {
        summary: "Gemini 当前疑似复用了 OpenAI 的 API Key。",
        detail:
          "在官方 Base URL 下，OpenAI 和 Gemini 不能共用同一把 Key。请到“连接器参数”里把 Gemini 的 API Key 换成 Google AI Studio / Gemini API 生成的专用 Key。",
        diagnostics: [
          "检测到 Gemini 与 OpenAI 当前填写的是同一把 Key。",
          `Gemini Base URL：${gemini.baseUrl}`,
          "官方 Gemini 接口不能直接复用 OpenAI Key。"
        ]
      };
    }

    if (looksLikeOpenAIKey(gemini.key)) {
      return {
        summary: "Gemini 当前填写的 Key 看起来像 OpenAI Key。",
        detail:
          "你当前使用的是官方 Gemini Base URL，但 Gemini 的 Key 形态更像 OpenAI 的 `sk-...` Key。请改成 Google AI Studio / Gemini API 的专用 Key。",
        diagnostics: [
          "检测到 Gemini Key 以 sk- 开头。",
          `Gemini Base URL：${gemini.baseUrl}`,
          "官方 Gemini 接口通常不接受 OpenAI 风格的 Key。"
        ]
      };
    }
  }

  if (connectorId === "openai") {
    const openai = runtime.openai;
    if (
      !openai?.configured ||
      !isOfficialBaseUrl(openai.baseUrl, OFFICIAL_OPENAI_BASE_URL)
    ) {
      return null;
    }

    if (looksLikeGoogleApiKey(openai.key)) {
      return {
        summary: "OpenAI 当前填写的 Key 看起来像 Google API Key。",
        detail:
          "你当前使用的是官方 OpenAI Base URL，但 OpenAI 的 Key 形态更像 Google API Key。请改成 OpenAI Platform 生成的专用 Key。",
        diagnostics: [
          "检测到 OpenAI Key 以 AIza 开头。",
          `OpenAI Base URL：${openai.baseUrl}`,
          "官方 OpenAI 接口不能直接使用 Google API Key。"
        ]
      };
    }
  }

  return null;
}

async function callOpenAIText({
  model,
  prompt,
  instructions,
  maxOutputTokens = 900
}) {
  const runtime = getRuntimeConfig().openai;
  const resolved = resolveModelExecutionConfig({
    connectorId: "openai",
    modelId: model || runtime.model,
    configuredBaseUrl: runtime.baseUrl,
    configuredApiStyle: runtime.apiStyle
  });
  if (!runtime.configured) {
    return {
      mode: "simulation",
      provider: "OpenAI",
      model: resolved.displayModel,
      text: null,
      diagnostic: "未填写 OpenAI API Key"
    };
  }

  const compatible = await callOpenAICompatibleTextRequest({
    baseUrl: resolved.baseUrl,
    apiKey: runtime.key,
    model: resolved.apiModel || resolved.displayModel,
    prompt,
    instructions,
    maxOutputTokens,
    preferredStyle: resolved.apiStyle,
    connectorLabel: "OpenAI"
  });

  return {
    mode: "live",
    provider: "OpenAI",
    model: resolved.displayModel,
    text: compatible.text,
    diagnostic: `已通过 ${compatible.apiStyle === "openai-chat-completions" ? "OpenAI Chat Completions" : "OpenAI Responses API"} 返回结果。Base URL：${compatible.usedBaseUrl}`
  };
}

async function callGeminiText({ model, prompt, instructions }) {
  const runtime = getRuntimeConfig().gemini;
  const resolved = resolveModelExecutionConfig({
    connectorId: "gemini",
    modelId: model || runtime.model,
    configuredBaseUrl: runtime.baseUrl,
    configuredApiStyle: runtime.apiStyle
  });
  if (!runtime.configured) {
    return {
      mode: "simulation",
      provider: "Gemini",
      model: resolved.displayModel,
      text: null,
      diagnostic: "未填写 Gemini API Key"
    };
  }

  const mergedPrompt = instructions ? `${instructions}\n\n${prompt}` : prompt;
  if (resolved.apiStyle === "openai-chat-completions") {
    const compatible = await callOpenAICompatibleTextRequest({
      baseUrl: resolved.baseUrl,
      apiKey: runtime.key,
      model: resolved.apiModel || resolved.displayModel,
      prompt,
      instructions,
      maxOutputTokens: 1000,
      preferredStyle: "openai-chat-completions",
      connectorLabel: "Gemini 兼容"
    });
    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      text: compatible.text,
      diagnostic: `已通过 ${compatible.apiStyle} 返回结果。Base URL：${compatible.usedBaseUrl}`
    };
  }

  if (resolved.apiStyle === "openai-responses") {
    const compatible = await callOpenAICompatibleTextRequest({
      baseUrl: resolved.baseUrl,
      apiKey: runtime.key,
      model: resolved.apiModel || resolved.displayModel,
      prompt,
      instructions,
      maxOutputTokens: 1000,
      preferredStyle: "openai-responses",
      connectorLabel: "Gemini 兼容"
    });
    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      text: compatible.text,
      diagnostic: `已通过 ${compatible.apiStyle} 返回结果。Base URL：${compatible.usedBaseUrl}`
    };
  }

  try {
    const response = await fetch(
      `${resolved.baseUrl}/models/${encodeURIComponent(resolved.apiModel || resolved.displayModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": runtime.key
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: mergedPrompt }]
            }
          ]
        }),
        signal: abortSignal(45000)
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(
        extractErrorMessage(
          payload,
          `Gemini 请求失败（HTTP ${response.status}）`
        )
      );
    }
    const text = extractGeminiText(payload);
    if (!text) {
      throw new Error("Gemini 没有返回可解析的文本内容。");
    }

    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      text,
      diagnostic: resolved.catalogEntry?.aliasOf
        ? `已通过 ${resolved.apiStyle} 返回结果。当前条目在默认 Base URL 下映射到 ${resolved.apiModel}。`
        : `已通过 ${resolved.apiStyle} 返回结果。Base URL：${resolved.baseUrl}`
    };
  } catch (error) {
    if (isOfficialBaseUrl(resolved.baseUrl, OFFICIAL_GEMINI_BASE_URL)) {
      throw error;
    }

    const compatible = await callOpenAICompatibleTextRequest({
      baseUrl: resolved.baseUrl,
      apiKey: runtime.key,
      model: resolved.apiModel || resolved.displayModel,
      prompt,
      instructions,
      maxOutputTokens: 1000,
      preferredStyle: "openai-chat-completions",
      connectorLabel: "Gemini 兼容"
    });
    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      text: compatible.text,
      diagnostic: `当前 Base URL 未直接支持 Gemini generateContent，已自动切换为 ${compatible.apiStyle}。Base URL：${compatible.usedBaseUrl}。原始原因：${formatUnknownError(error)}`
    };
  }
}

async function executeTextGeneration({
  connectorId,
  model,
  prompt,
  instructions,
  maxOutputTokens
}) {
  if (connectorId === "openai") {
    return callOpenAIText({ model, prompt, instructions, maxOutputTokens });
  }

  if (connectorId === "gemini") {
    return callGeminiText({ model, prompt, instructions });
  }

  return {
    mode: "simulation",
    provider: connectorId,
    model: model || "本地模拟",
    text: null,
    diagnostic: "当前连接器不支持文本执行。"
  };
}

module.exports = {
  detectConnectorModels,
  executeTextGeneration,
  getCredentialConfigurationIssue,
  listModelCatalogRuntime
};
