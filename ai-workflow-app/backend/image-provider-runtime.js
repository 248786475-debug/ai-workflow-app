const fs = require("fs");
const { getRuntimeConfig } = require("./runtime-config-store");
const {
  OFFICIAL_GEMINI_BASE_URL,
  resolveModelExecutionConfig,
  normalizeBaseUrl
} = require("./model-catalog");

function abortSignal(timeoutMs) {
  return AbortSignal.timeout(timeoutMs);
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

function readAssetAsInlinePart(asset) {
  const storedPath = String(asset?.storedPath || "").trim();
  const mimeType = String(asset?.mimeType || "").trim().toLowerCase();
  if (!storedPath || !fs.existsSync(storedPath)) {
    return null;
  }
  if (!mimeType.startsWith("image/")) {
    return null;
  }
  const buffer = fs.readFileSync(storedPath);
  return {
    inline_data: {
      mime_type: mimeType || "image/png",
      data: buffer.toString("base64")
    }
  };
}

async function fetchBinaryAsBase64(url, mimeType, timeoutMs) {
  const response = await fetch(url, {
    signal: abortSignal(timeoutMs)
  });
  if (!response.ok) {
    throw new Error(`拉取生成图片失败：HTTP ${response.status}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return {
    contentBase64: buffer.toString("base64"),
    mimeType:
      mimeType ||
      response.headers.get("content-type") ||
      "image/png",
    sizeBytes: buffer.byteLength
  };
}

async function requestOpenAIImage({
  baseUrl,
  apiKey,
  model,
  prompt,
  timeoutMs = 90000
}) {
  const errors = [];
  const candidates = buildOpenAICompatibleBaseUrlCandidates(baseUrl);
  for (const candidate of candidates) {
    const requestUrl = `${candidate}/images/generations`;
    try {
      const response = await fetch(requestUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          prompt,
          size: "1024x1024"
        }),
        signal: abortSignal(timeoutMs)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        errors.push(
          `${requestUrl} -> ${payload?.error?.message || payload?.message || `HTTP ${response.status}`}`
        );
        continue;
      }

      const image = payload?.data?.[0] || null;
      if (typeof image?.b64_json === "string" && image.b64_json) {
        return {
          usedBaseUrl: candidate,
          summary: typeof image?.revised_prompt === "string" ? image.revised_prompt : "",
          artifact: {
            fileName: `${sanitizeFileName(model || "openai-image")}.png`,
            mimeType: "image/png",
            contentBase64: image.b64_json
          }
        };
      }

      if (typeof image?.url === "string" && image.url) {
        const binary = await fetchBinaryAsBase64(image.url, "image/png", timeoutMs);
        return {
          usedBaseUrl: candidate,
          summary: typeof image?.revised_prompt === "string" ? image.revised_prompt : "",
          artifact: {
            fileName: `${sanitizeFileName(model || "openai-image")}.png`,
            mimeType: binary.mimeType,
            contentBase64: binary.contentBase64,
            sizeBytes: binary.sizeBytes
          }
        };
      }

      errors.push(`${requestUrl} -> 没有返回可解析的图片结果`);
    } catch (error) {
      errors.push(`${requestUrl} -> ${formatUnknownError(error)}`);
    }
  }

  throw new Error(errors.join("；") || "OpenAI 图像请求失败。");
}

async function requestGeminiImage({
  baseUrl,
  apiKey,
  model,
  prompt,
  assets,
  timeoutMs = 90000
}) {
  const requestUrl = `${normalizeBaseUrl(baseUrl, baseUrl)}/models/${encodeURIComponent(model)}:generateContent`;
  const parts = [{ text: prompt }];
  assets.forEach((asset) => {
    const part = readAssetAsInlinePart(asset);
    if (part) {
      parts.push(part);
    }
  });

  const response = await fetch(requestUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"]
      }
    }),
    signal: abortSignal(timeoutMs)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error?.message || payload?.message || `HTTP ${response.status}`);
  }

  const candidate = payload?.candidates?.[0];
  const resultParts = Array.isArray(candidate?.content?.parts)
    ? candidate.content.parts
    : [];
  const textSummary = resultParts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n")
    .trim();
  const inlineImage = resultParts.find(
    (part) =>
      typeof part?.inlineData?.data === "string" ||
      typeof part?.inline_data?.data === "string"
  );
  const inlineData = inlineImage?.inlineData || inlineImage?.inline_data || null;
  if (!inlineData?.data) {
    throw new Error("Gemini 没有返回可解析的图片数据。");
  }

  return {
    usedBaseUrl: normalizeBaseUrl(baseUrl, baseUrl),
    summary: textSummary,
    artifact: {
      fileName: `${sanitizeFileName(model || "gemini-image")}.png`,
      mimeType: inlineData.mime_type || inlineData.mimeType || "image/png",
      contentBase64: inlineData.data
    }
  };
}

function sanitizeFileName(input) {
  return String(input || "image")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function executeOpenAIImage(input, runtime, resolved) {
  if (!runtime.configured || !runtime.key) {
    return {
      mode: "simulation",
      provider: "OpenAI",
      model: input.model || "OpenAI 图像",
      summary: "未配置 OpenAI API Key，已回退到说明模式。",
      output: "请先在设置页填写图片生成连接器的 API Key，再运行图像生成。",
      diagnostics: ["当前未填写 OpenAI API Key。"]
    };
  }
  const prompt = [input.prompt, input.assets?.length ? `参考文件：${input.assets.map((asset) => asset.name).join("，")}` : ""]
    .filter(Boolean)
    .join("\n\n");
  const generation = await requestOpenAIImage({
    baseUrl: resolved.baseUrl,
    apiKey: runtime.key,
    model: resolved.apiModel || resolved.displayModel,
    prompt
  });

  return {
    mode: "live",
    provider: "OpenAI",
    model: resolved.displayModel,
    summary: "图片已通过 OpenAI 图像 API 生成。",
    output: generation.summary || "图片结果已生成，可在产出页查看。",
    diagnostics: [`已通过 OpenAI 图像接口返回结果。Base URL：${generation.usedBaseUrl}`],
    artifact: generation.artifact
  };
}

async function executeGeminiImage(input, runtime, resolved) {
  if (!runtime.configured || !runtime.key) {
    return {
      mode: "simulation",
      provider: "Gemini",
      model: input.model || "Gemini 图像",
      summary: "未配置 Gemini API Key，已回退到说明模式。",
      output: "请先在设置页填写图片生成连接器的 API Key，再运行图像生成。",
      diagnostics: ["当前未填写 Gemini API Key。"]
    };
  }

  try {
    const generation = await requestGeminiImage({
      baseUrl: resolved.baseUrl,
      apiKey: runtime.key,
      model: resolved.apiModel || resolved.displayModel,
      prompt: input.prompt,
      assets: Array.isArray(input.assets) ? input.assets : []
    });

    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      summary: "图片已通过 Gemini 图像接口生成。",
      output: generation.summary || "图片结果已生成，可在产出页查看。",
      diagnostics: [`已通过 Gemini generateContent 返回结果。Base URL：${generation.usedBaseUrl}`],
      artifact: generation.artifact
    };
  } catch (error) {
    if (normalizeBaseUrl(resolved.baseUrl, resolved.baseUrl) === OFFICIAL_GEMINI_BASE_URL) {
      throw error;
    }

    const compatible = await requestOpenAIImage({
      baseUrl: resolved.baseUrl,
      apiKey: runtime.key,
      model: resolved.apiModel || resolved.displayModel,
      prompt: input.prompt
    });

    return {
      mode: "live",
      provider: "Gemini",
      model: resolved.displayModel,
      summary: "图片已通过兼容网关图像接口生成。",
      output: compatible.summary || "图片结果已生成，可在产出页查看。",
      diagnostics: [
        `当前 Base URL 未直接支持 Gemini 图像接口，已切换到兼容图像端点。Base URL：${compatible.usedBaseUrl}。原始原因：${formatUnknownError(error)}`
      ],
      artifact: compatible.artifact
    };
  }
}

async function executeImageModelGeneration(input) {
  const runtime = getRuntimeConfig().image;
  const resolved = resolveModelExecutionConfig({
    connectorId: "image",
    modelId: input.model || runtime.model,
    configuredBaseUrl: runtime.baseUrl,
    configuredApiStyle: runtime.apiStyle
  });
  const providerId =
    resolved.catalogEntry?.providerId === "gemini" ||
    runtime.productType === "official_gemini" ||
    resolved.apiStyle === "gemini-generate-content"
      ? "gemini"
      : "openai";

  if (providerId === "gemini") {
    return executeGeminiImage(input, runtime, resolved);
  }
  return executeOpenAIImage(input, runtime, resolved);
}

module.exports = {
  executeImageModelGeneration
};
