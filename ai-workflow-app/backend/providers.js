const {
  deleteBrowserTargetConfig,
  executeBrowserAutomation,
  listBrowserTargets,
  readBrowserTargetConfig,
  saveBrowserTargetConfig,
  testBrowserAutomation,
  validatePlaywrightConfig
} = require("./browser-executor");
const {
  getEditableRuntimeConfig,
  getRuntimeConfig,
  saveEditableRuntimeConfig
} = require("./runtime-config-store");
const {
  detectConnectorModels,
  executeTextGeneration,
  getCredentialConfigurationIssue,
  listModelCatalogRuntime
} = require("./text-provider-runtime");
const { executeImageModelGeneration } = require("./image-provider-runtime");

function buildConnectorRuntimeInfo(connectorId) {
  const runtime = getRuntimeConfig();
  const config = runtime[connectorId];
  if (!config) {
    return null;
  }

  if (connectorId === "openai") {
    if (!config.configured) {
      return {
        id: "openai",
        status: "warning",
        keyState: "未配置",
        executionMode: "simulation",
        requiredEnv: config.requiredEnv,
        summary: "未检测到 OpenAI 密钥，文本节点会回退到本地模拟生成。",
        detail:
          "如果要启用真实执行，请在应用设置里的“连接器参数”中填写 OpenAI 的 Base URL、API Key、协议和模型。",
        diagnostics: [
          "当前未填写 OpenAI API Key。",
          `当前 Base URL：${config.baseUrl}`,
          `当前协议：${config.apiStyle}`,
          `默认回退模型标识：${config.model}`,
          "当前会使用本地模拟结果继续流程。"
        ]
      };
    }

    const credentialIssue = getCredentialConfigurationIssue("openai", runtime);
    if (credentialIssue) {
      return {
        id: "openai",
        status: "warning",
        keyState: "疑似配置错误",
        executionMode: "simulation",
        requiredEnv: config.requiredEnv,
        summary: credentialIssue.summary,
        detail: credentialIssue.detail,
        diagnostics: credentialIssue.diagnostics
      };
    }

    return {
      id: "openai",
      status: "healthy",
      keyState: "已配置参数",
      executionMode: "live",
      requiredEnv: config.requiredEnv,
      summary: "OpenAI 文本节点已可走真实执行。",
      detail:
        "服务端会通过当前配置的 OpenAI 兼容协议执行所有绑定到 OpenAI 的文本节点，支持 Responses / Chat Completions 和自定义 OpenAI 兼容 Base URL。",
      diagnostics: [
        "OpenAI API Key 已通过安全存储保存。",
        `当前 Base URL：${config.baseUrl}`,
        `当前协议：${config.apiStyle}`,
        `默认模型：${config.model}`,
        "当前连接器参数已生效。"
      ]
    };
  }

  if (connectorId === "gemini") {
    if (!config.configured) {
      return {
        id: "gemini",
        status: "warning",
        keyState: "未配置",
        executionMode: "simulation",
        requiredEnv: config.requiredEnv,
        summary:
          "未检测到 Gemini 密钥，绑定到 Gemini 的文本节点会回退到本地模拟生成。",
        detail:
          "如果要启用真实执行，请在应用设置里的“连接器参数”中填写 Gemini 的 Base URL、API Key、协议和模型。",
        diagnostics: [
          "当前未填写 Gemini API Key。",
          `当前 Base URL：${config.baseUrl}`,
          `当前协议：${config.apiStyle}`,
          `默认回退模型标识：${config.model}`,
          "当前会使用本地模拟结果继续流程。"
        ]
      };
    }

    const credentialIssue = getCredentialConfigurationIssue("gemini", runtime);
    if (credentialIssue) {
      return {
        id: "gemini",
        status: "warning",
        keyState: "疑似配置错误",
        executionMode: "simulation",
        requiredEnv: config.requiredEnv,
        summary: credentialIssue.summary,
        detail: credentialIssue.detail,
        diagnostics: credentialIssue.diagnostics
      };
    }

    return {
      id: "gemini",
      status: "healthy",
      keyState: "已配置参数",
      executionMode: "live",
      requiredEnv: config.requiredEnv,
      summary: "Gemini 文本节点已可走真实执行。",
      detail:
        "服务端会通过当前配置的 Gemini 协议执行所有绑定到 Gemini 的文本节点，支持官方 generateContent，也支持 OpenAI 兼容网关的 Responses / Chat Completions。",
      diagnostics: [
        "Gemini API Key 已通过安全存储保存。",
        `当前 Base URL：${config.baseUrl}`,
        `当前协议：${config.apiStyle}`,
        `默认模型：${config.model}`,
        "当前连接器参数已生效。"
      ]
    };
  }

  if (connectorId === "image") {
    if (!config.configured) {
      return {
        id: "image",
        status: "warning",
        keyState: "未配置",
        executionMode: "simulation",
        requiredEnv: config.requiredEnv,
        summary: "未检测到图片生成连接器密钥，图片节点会回退到说明模式或浏览器模式。",
        detail:
          "如果要启用真实图片 API，请在应用设置里的“连接器参数”中填写图片生成连接器的 Base URL、API Key、协议和模型。",
        diagnostics: [
          "当前未填写图片生成连接器 API Key。",
          `当前 Base URL：${config.baseUrl}`,
          `当前协议：${config.apiStyle}`,
          `默认模型：${config.model}`
        ]
      };
    }

    return {
      id: "image",
      status: "healthy",
      keyState: "已配置参数",
      executionMode: "live",
      requiredEnv: config.requiredEnv,
      summary: "图片节点已可走真实图像 API。",
      detail:
        "服务端会通过当前图片生成连接器执行参考图和分镜图节点。支持 OpenAI 图像接口、Gemini 图像接口，以及第三方兼容图像网关。",
      diagnostics: [
        "图片生成连接器 API Key 已通过安全存储保存。",
        `当前 Base URL：${config.baseUrl}`,
        `当前协议：${config.apiStyle}`,
        `默认模型：${config.model}`
      ]
    };
  }

  if (!config.configured) {
    return {
      id: "browser",
      status: "warning",
      keyState: "未配置",
      executionMode: "simulation",
      requiredEnv: config.requiredEnv,
      summary: "浏览器自动化仍为模拟模式，媒体节点继续使用演示产出或手动任务单。",
      detail:
        "请在应用设置里的“浏览器执行配置”中补充 Playwright 配置文件、目标目录，或填写外部命令连接器。",
      diagnostics: [
        "当前未填写 Playwright 单文件配置。",
        "当前未填写外部命令连接器。",
        "浏览器节点仍会回退到演示产出或手动模式。"
      ]
    };
  }

  const availableTargets = listBrowserTargets(config);

  if (config.driver === "command") {
    return {
      id: "browser",
      status: "healthy",
      keyState: "已配置命令",
      executionMode: "live",
      requiredEnv: config.requiredEnv,
      summary: "浏览器连接器已切换到自定义命令模式。",
      detail:
        "服务端会通过当前保存的外部命令执行脚本，适合接 OpenClaw 或你自己的浏览器代理。",
      diagnostics: [
        "外部命令连接器已填写。",
        `命令：${config.command}`,
        `默认目标：${config.defaultTargetId || "未设置"}`,
        "浏览器节点可走真实外部执行。"
      ]
    };
  }

  const configValidation = validatePlaywrightConfig(
    config,
    config.defaultTargetId
  );
  const isLiveWarning =
    configValidation.mode === "live" && configValidation.status === "warning";
  return {
    id: "browser",
    status: configValidation.status || "warning",
    keyState:
      configValidation.mode === "live"
        ? isLiveWarning
          ? "已配置待校验"
          : "已配置 Playwright"
        : "Playwright 配置异常",
    executionMode: configValidation.mode === "live" ? "live" : "simulation",
    requiredEnv: config.requiredEnv,
    summary:
      configValidation.mode === "live"
        ? isLiveWarning
          ? "Playwright 已连到真实入口，但当前目标仍需页面校验。"
          : "Playwright 浏览器连接器已可执行真实流程。"
        : "Playwright 已配置，但当前仍需修复后才能执行。",
    detail:
      "服务端会优先读取浏览器目标预设目录中的目标配置，也可直接使用当前保存的单文件 Playwright 配置，并执行页面打开、填充、上传、提交和下载。",
    diagnostics: [
      ...configValidation.diagnostics,
      `可用目标数：${availableTargets.filter((item) => item.available).length}`,
      `默认目标：${config.defaultTargetId || "未设置"}`
    ]
  };
}

async function executeVideoGeneration(input) {
  const runtime = getRuntimeConfig().browser;
  return executeBrowserAutomation(runtime, input);
}

async function executeImageGeneration(input) {
  if (input.connectorId === "browser") {
    const runtime = getRuntimeConfig().browser;
    return executeBrowserAutomation(runtime, input);
  }
  return executeImageModelGeneration(input);
}

function listBrowserTargetsRuntime() {
  const runtime = getRuntimeConfig().browser;
  return {
    defaultTargetId: runtime.defaultTargetId || null,
    targets: listBrowserTargets(runtime)
  };
}

function getBrowserTargetRuntime(targetId) {
  const runtime = getRuntimeConfig().browser;
  const detail = readBrowserTargetConfig(runtime, targetId);
  return {
    defaultTargetId: runtime.defaultTargetId || null,
    target: {
      id: targetId,
      configPath: detail.configPath,
      config: detail.config
    }
  };
}

async function createBrowserTargetRuntime(input) {
  const runtime = getRuntimeConfig().browser;
  const saved = await saveBrowserTargetConfig(runtime, input, {
    mode: "create"
  });
  return {
    defaultTargetId: runtime.defaultTargetId || null,
    target: {
      id: saved.config.id,
      configPath: saved.configPath,
      config: saved.config
    }
  };
}

async function updateBrowserTargetRuntime(targetId, input) {
  const runtime = getRuntimeConfig().browser;
  const saved = await saveBrowserTargetConfig(runtime, input, {
    mode: "update",
    targetId
  });
  return {
    defaultTargetId: runtime.defaultTargetId || null,
    target: {
      id: saved.config.id,
      configPath: saved.configPath,
      config: saved.config
    }
  };
}

async function deleteBrowserTargetRuntime(targetId) {
  const runtime = getRuntimeConfig().browser;
  const deleted = await deleteBrowserTargetConfig(runtime, targetId);
  return {
    defaultTargetId: runtime.defaultTargetId || null,
    target: {
      id: deleted.id,
      configPath: deleted.configPath
    }
  };
}

async function testConnector(connectorId, targetId) {
  const runtimeInfo = buildConnectorRuntimeInfo(connectorId);
  if (!runtimeInfo) {
    throw new Error("未知连接器");
  }

  if (connectorId === "browser") {
    const runtime = getRuntimeConfig().browser;
    const browserTest = await testBrowserAutomation(runtime, targetId);
    runtimeInfo.status = browserTest.status || runtimeInfo.status;
    runtimeInfo.executionMode =
      browserTest.mode === "live" ? "live" : "simulation";
    runtimeInfo.summary =
      browserTest.mode === "live"
        ? browserTest.status === "warning"
          ? "浏览器连接器已连到真实入口，但当前目标仍需页面校验。"
          : "浏览器连接器健康检查通过，真实执行可用。"
        : "浏览器连接器检查未通过，当前会回退到演示产出。";
    runtimeInfo.diagnostics = Array.from(
      new Set(
        [...browserTest.diagnostics, ...runtimeInfo.diagnostics].filter(Boolean)
      )
    );
    return runtimeInfo;
  }

  if (runtimeInfo.executionMode !== "live") {
    runtimeInfo.diagnostics.unshift(
      "未执行真实连通性测试，因为当前配置仍需修正。"
    );
    return runtimeInfo;
  }

  const runtime = getRuntimeConfig();
  if (connectorId === "image") {
    const result = await executeImageGeneration({
      connectorId: "image",
      assets: [],
      model: runtime.image.model,
      projectId: "healthcheck",
      projectName: "健康检查",
      prompt: "请生成一张极简灰色几何图形占位图。",
      referencePrompt: "",
      runId: "healthcheck"
    });

    runtimeInfo.status = "healthy";
    runtimeInfo.summary = "image 健康检查通过，真实执行可用。";
    runtimeInfo.diagnostics.unshift(
      `健康检查返回：${result.summary || "图片结果已生成"}`
    );
    runtimeInfo.diagnostics.unshift("真实图片 API 连通性测试成功。");
    runtimeInfo.lastResult = result;
    return runtimeInfo;
  }

  const result = await executeTextGeneration({
    connectorId,
    model:
      connectorId === "openai" ? runtime.openai.model : runtime.gemini.model,
    prompt: "请只回复 OK。",
    instructions: "这是工作流系统的健康检查请求。"
  });

  runtimeInfo.status = "healthy";
  runtimeInfo.summary = `${runtimeInfo.id} 健康检查通过，真实执行可用。`;
  runtimeInfo.diagnostics.unshift(`健康检查返回：${result.text || "OK"}`);
  runtimeInfo.diagnostics.unshift("真实 API 连通性测试成功。");
  runtimeInfo.lastResult = result;
  return runtimeInfo;
}

function listConnectorRuntime() {
  return ["openai", "gemini", "image", "browser"]
    .map((connectorId) => buildConnectorRuntimeInfo(connectorId))
    .filter(Boolean);
}

module.exports = {
  createBrowserTargetRuntime,
  deleteBrowserTargetRuntime,
  detectConnectorModels,
  executeImageGeneration,
  executeTextGeneration,
  executeVideoGeneration,
  getBrowserTargetRuntime,
  getEditableRuntimeConfig,
  getRuntimeConfig,
  listBrowserTargetsRuntime,
  listConnectorRuntime,
  listModelCatalogRuntime,
  saveEditableRuntimeConfig,
  testConnector,
  updateBrowserTargetRuntime
};
