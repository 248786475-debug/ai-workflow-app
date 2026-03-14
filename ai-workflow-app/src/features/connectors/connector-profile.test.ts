import { describe, expect, it } from "vitest";
import {
  createConnectorProfileEditorState,
  prepareConnectorProfileForSave
} from "./connector-profile";
import type { ConnectorProfileConfig } from "../../services/api";

describe("connector-profile helpers", () => {
  const baseProfile: ConnectorProfileConfig = {
    id: "gemini",
    connectorId: "gemini",
    name: "Gemini 连接器",
    productType: "third_party_api",
    baseUrl: "https://www.dmxapi.cn/v1",
    apiKey: "",
    hasStoredApiKey: true,
    apiStyle: "openai-chat-completions",
    model: "gemini-3.1-pro-preview-thinking",
    detectedModels: ["gemini-3.1-pro-preview-thinking"],
    detectionSource: "remote"
  };

  it("allows saving when a key is already stored and the input is left blank", () => {
    const editor = createConnectorProfileEditorState(baseProfile, "gemini");
    const result = prepareConnectorProfileForSave(editor, {
      name: "Gemini 网关",
      productType: "third_party_api",
      baseUrl: "https://www.dmxapi.cn/v1",
      apiKey: "",
      apiStyle: "openai-chat-completions",
      model: "gemini-3.1-pro-preview-thinking"
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.apiKey).toBe("");
      expect(result.profile.hasStoredApiKey).toBe(true);
      expect(result.profile.apiStyle).toBe("openai-chat-completions");
    }
  });

  it("rejects saving when there is no stored key and the input is blank", () => {
    const editor = createConnectorProfileEditorState(
      { ...baseProfile, hasStoredApiKey: false },
      "gemini"
    );
    const result = prepareConnectorProfileForSave(editor, {
      name: "Gemini 网关",
      productType: "third_party_api",
      baseUrl: "https://www.dmxapi.cn/v1",
      apiKey: "",
      apiStyle: "openai-chat-completions",
      model: "gemini-3.1-pro-preview-thinking"
    });

    expect(result.ok).toBe(false);
    if ("error" in result) {
      expect(result.error).toContain("API Key");
    }
  });
});
