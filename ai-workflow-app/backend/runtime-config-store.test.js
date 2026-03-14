// @vitest-environment node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);

const RUNTIME_MODULES = [
  "./secret-store.js",
  "./runtime-config-store.js",
  "./text-provider-runtime.js"
];

function clearRuntimeModules() {
  RUNTIME_MODULES.forEach((modulePath) => {
    const resolved = require.resolve(modulePath);
    delete require.cache[resolved];
  });
}

function withRuntimeEnv(projectRoot) {
  const tempSecretFile = path.join(projectRoot, "secrets.json");
  const tempRuntimeFile = path.join(projectRoot, "data", "runtime-config.json");
  const tempEnvLocal = path.join(projectRoot, ".env.local");
  const tempEnv = path.join(projectRoot, ".env");

  fs.mkdirSync(path.join(projectRoot, "data"), { recursive: true });
  fs.writeFileSync(tempEnvLocal, "", "utf8");
  fs.writeFileSync(tempEnv, "", "utf8");

  const previous = {
    AI_WORKFLOW_PROJECT_ROOT: process.env.AI_WORKFLOW_PROJECT_ROOT,
    AI_WORKFLOW_ENV_FILES: process.env.AI_WORKFLOW_ENV_FILES,
    AI_WORKFLOW_RUNTIME_CONFIG_FILE:
      process.env.AI_WORKFLOW_RUNTIME_CONFIG_FILE,
    AI_WORKFLOW_SECRET_DRIVER: process.env.AI_WORKFLOW_SECRET_DRIVER,
    AI_WORKFLOW_SECRET_FILE: process.env.AI_WORKFLOW_SECRET_FILE,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    IMAGE_API_KEY: process.env.IMAGE_API_KEY,
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL,
    GEMINI_BASE_URL: process.env.GEMINI_BASE_URL,
    IMAGE_BASE_URL: process.env.IMAGE_BASE_URL
  };

  process.env.AI_WORKFLOW_PROJECT_ROOT = projectRoot;
  process.env.AI_WORKFLOW_ENV_FILES = `${tempEnvLocal},${tempEnv}`;
  process.env.AI_WORKFLOW_RUNTIME_CONFIG_FILE = tempRuntimeFile;
  process.env.AI_WORKFLOW_SECRET_DRIVER = "file";
  process.env.AI_WORKFLOW_SECRET_FILE = tempSecretFile;
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.IMAGE_API_KEY;
  delete process.env.OPENAI_BASE_URL;
  delete process.env.GEMINI_BASE_URL;
  delete process.env.IMAGE_BASE_URL;

  clearRuntimeModules();

  return {
    tempSecretFile,
    tempRuntimeFile,
    tempEnvLocal,
    load() {
      return {
        runtimeStore: require("./runtime-config-store.js"),
        textRuntime: require("./text-provider-runtime.js")
      };
    },
    restore() {
      Object.entries(previous).forEach(([key, value]) => {
        if (typeof value === "string") {
          process.env[key] = value;
        } else {
          delete process.env[key];
        }
      });
      clearRuntimeModules();
    }
  };
}

function createTempProjectRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "ai-workflow-runtime-"));
}

afterEach(() => {
  clearRuntimeModules();
  vi.unstubAllGlobals();
});

describe("runtime config secure storage", () => {
  it("stores API keys outside runtime-config.json and env files", async () => {
    const projectRoot = createTempProjectRoot();
    const scoped = withRuntimeEnv(projectRoot);
    try {
      const { runtimeStore } = scoped.load();
      const current = runtimeStore.getEditableRuntimeConfig({
        includeSecrets: true
      });

      await runtimeStore.saveEditableRuntimeConfig({
        ...current,
        profiles: current.profiles.map((profile) => {
          if (profile.connectorId === "openai") {
            return {
              ...profile,
              productType: "third_party_api",
              baseUrl: "https://gateway.example/v1",
              apiStyle: "openai-chat-completions",
              apiKey: "sk-openai-secret",
              model: "gpt-5.2"
            };
          }
          return {
            ...profile,
            productType: "third_party_api",
            baseUrl: "https://gateway.example/v1",
            apiStyle: "openai-chat-completions",
            apiKey: "gm-gemini-secret",
            model: "gemini-3.1-pro-preview-thinking"
          };
        })
      });

      const runtimeConfigSource = fs.readFileSync(scoped.tempRuntimeFile, "utf8");
      const envSource = fs.readFileSync(scoped.tempEnvLocal, "utf8");
      const secretSource = JSON.parse(
        fs.readFileSync(scoped.tempSecretFile, "utf8")
      );
      const editable = runtimeStore.getEditableRuntimeConfig();
      const runtime = runtimeStore.getRuntimeConfig();

      expect(runtimeConfigSource).not.toContain("sk-openai-secret");
      expect(runtimeConfigSource).not.toContain("gm-gemini-secret");
      expect(envSource).not.toContain("OPENAI_API_KEY");
      expect(envSource).not.toContain("GEMINI_API_KEY");
      expect(secretSource["openai-api-key"]).toBe("sk-openai-secret");
      expect(secretSource["gemini-api-key"]).toBe("gm-gemini-secret");
      expect(
        editable.profiles.find((item) => item.connectorId === "openai")?.apiKey
      ).toBe("");
      expect(
        editable.profiles.find((item) => item.connectorId === "openai")
          ?.hasStoredApiKey
      ).toBe(true);
      expect(runtime.openai.key).toBe("sk-openai-secret");
      expect(runtime.gemini.key).toBe("gm-gemini-secret");
    } finally {
      scoped.restore();
    }
  });

  it("falls back to a local secret file when keychain storage is unavailable", async () => {
    const projectRoot = createTempProjectRoot();
    const scoped = withRuntimeEnv(projectRoot);
    const previousPath = process.env.PATH;

    try {
      process.env.AI_WORKFLOW_SECRET_DRIVER = "keychain";
      process.env.PATH = "";
      clearRuntimeModules();

      const { runtimeStore } = scoped.load();
      const current = runtimeStore.getEditableRuntimeConfig({
        includeSecrets: true
      });

      await runtimeStore.saveEditableRuntimeConfig({
        ...current,
        profiles: current.profiles.map((profile) =>
          profile.connectorId === "image"
            ? {
                ...profile,
                productType: "third_party_api",
                baseUrl: "https://img-gateway.example/v1",
                apiStyle: "openai-images",
                apiKey: "img-fallback-secret",
                model: "gpt-image-test"
              }
            : profile
        )
      });

      const editable = runtimeStore.getEditableRuntimeConfig();
      const imageProfile = editable.profiles.find(
        (item) => item.connectorId === "image"
      );
      const secretSource = JSON.parse(
        fs.readFileSync(scoped.tempSecretFile, "utf8")
      );

      expect(editable.secretStorageLabel).toContain("回退文件");
      expect(imageProfile?.hasStoredApiKey).toBe(true);
      expect(secretSource["image-api-key"]).toBe("img-fallback-secret");
    } finally {
      if (typeof previousPath === "string") {
        process.env.PATH = previousPath;
      } else {
        delete process.env.PATH;
      }
      scoped.restore();
    }
  });

  it("detects models and executes text through a real mock gateway", async () => {
    const projectRoot = createTempProjectRoot();
    const scoped = withRuntimeEnv(projectRoot);
    const requests = [];

    try {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input, init) => {
          const url = new URL(String(input));
          const headers = init?.headers;
          const authorization =
            headers instanceof Headers
              ? headers.get("Authorization") || ""
              : typeof headers === "object" && headers
                ? String(headers.Authorization || "")
                : "";
          const body =
            typeof init?.body === "string"
              ? JSON.parse(init.body)
              : init?.body
                ? JSON.parse(String(init.body))
                : null;

          requests.push({
            method: init?.method || "GET",
            pathname: url.pathname,
            authorization,
            body
          });

          if (url.pathname === "/v1/models") {
            return {
              ok: true,
              json: async () => ({
                data: [
                  { id: "gemini-3.1-pro-preview-thinking" },
                  { id: "gemini-3.1-pro-preview" }
                ]
              })
            };
          }

          if (url.pathname === "/v1/chat/completions") {
            return {
              ok: true,
              json: async () => ({
                choices: [
                  {
                    message: {
                      content: `mock:${body?.model}:${body?.messages?.[0]?.role || "user"}`
                    }
                  }
                ]
              })
            };
          }

          return {
            ok: false,
            status: 404,
            json: async () => ({ error: { message: "not found" } })
          };
        })
      );

      const { runtimeStore, textRuntime } = scoped.load();
      const current = runtimeStore.getEditableRuntimeConfig({
        includeSecrets: true
      });

      await runtimeStore.saveEditableRuntimeConfig({
        ...current,
        profiles: current.profiles.map((profile) => {
          if (profile.connectorId !== "gemini") {
            return profile;
          }
          return {
            ...profile,
            productType: "third_party_api",
            baseUrl: "http://gateway.test/v1",
            apiStyle: "openai-chat-completions",
            apiKey: "gm-smoke-key",
            model: "gemini-3.1-pro-preview-thinking"
          };
        })
      });

      const detection = await textRuntime.detectConnectorModels({
        connectorId: "gemini",
        name: "Gemini 网关",
        productType: "third_party_api",
        baseUrl: "http://gateway.test/v1",
        apiKey: "gm-smoke-key",
        apiStyle: "openai-chat-completions",
        model: "gemini-3.1-pro-preview-thinking",
        detectedModels: []
      });

      const execution = await textRuntime.executeTextGeneration({
        connectorId: "gemini",
        model: "gemini-3.1-pro-preview-thinking",
        prompt: "请生成一句测试文案"
      });

      expect(detection.models).toContain("gemini-3.1-pro-preview-thinking");
      expect(["remote", "probe"]).toContain(detection.detectionSource);
      expect(execution.mode).toBe("live");
      expect(execution.provider).toBe("Gemini");
      expect(execution.text).toContain("mock:gemini-3.1-pro-preview");
      expect(
        requests.some(
          (request) =>
            request.pathname === "/v1/models" &&
            request.authorization === "Bearer gm-smoke-key"
        )
      ).toBe(true);
      expect(
        requests.some(
          (request) =>
            request.pathname === "/v1/chat/completions" &&
            request.authorization === "Bearer gm-smoke-key"
        )
      ).toBe(true);
    } finally {
      scoped.restore();
    }
  });
});
