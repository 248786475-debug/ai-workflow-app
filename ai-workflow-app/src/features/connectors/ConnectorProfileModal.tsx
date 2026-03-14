import type { FormEvent, ReactNode } from "react";
import {
  ActionButton,
  DashboardModal,
  EmptyPanel
} from "../../components/dashboard-primitives";
import {
  applyConnectorProductTypePreset,
  connectorDetectionSourceLabel,
  getConnectorProductOptions
} from "./connector-profile";
import type { ConnectorProfileEditorState } from "../../services/api";

function FormField({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
      <span>{label}</span>
      {children}
    </label>
  );
}

type ConnectorProfileModalProps = {
  open: boolean;
  editor: ConnectorProfileEditorState | null;
  error: string;
  loading: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onDetectModels: () => void | Promise<void>;
  onChange: (
    updater: (current: ConnectorProfileEditorState) => ConnectorProfileEditorState
  ) => void;
};

export function ConnectorProfileModal({
  open,
  editor,
  error,
  loading,
  onClose,
  onSubmit,
  onDetectModels,
  onChange
}: ConnectorProfileModalProps) {
  return (
    <DashboardModal
      open={open}
      title="编辑连接器参数"
      subtitle="修改后会重新校验连通性，并更新该连接器的可选模型列表。"
      onClose={onClose}
    >
      {open ? (
        editor ? (
          <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
            <div className="workspace-card p-5">
              <div className="card-section-title">第一步 · 连接方式</div>
              <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                先定义这条连接器连到哪种产品、使用什么协议，再填写网关地址和 API Key。
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <FormField label="名称">
                  <input
                    className="dashboard-input"
                    name="name"
                    value={editor.name}
                    onChange={(event) =>
                      onChange((current) => ({
                        ...current,
                        name: event.target.value
                      }))
                    }
                    required
                  />
                </FormField>
                <FormField
                  label={editor.connectorId === "image" ? "图像产品" : "智能体产品"}
                >
                  <select
                    className="dashboard-input"
                    name="productType"
                    value={editor.productType}
                    onChange={(event) =>
                      onChange((current) =>
                        applyConnectorProductTypePreset(
                          current,
                          String(
                            event.target.value
                          ) as ConnectorProfileEditorState["productType"]
                        )
                      )
                    }
                  >
                    {getConnectorProductOptions(editor.connectorId).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="mt-4 grid gap-4">
                <FormField label="Base URL（手动填写）">
                  <input
                    className="dashboard-input"
                    name="baseUrl"
                    value={editor.baseUrl}
                    onChange={(event) =>
                      onChange((current) => ({
                        ...current,
                        baseUrl: event.target.value
                      }))
                    }
                    placeholder="https://api.example.com/v1"
                    required
                  />
                </FormField>

                <FormField label="API Key">
                  <input
                    className="dashboard-input"
                    type="password"
                    autoComplete="off"
                    name="apiKey"
                    value={editor.apiKey}
                    onChange={(event) =>
                      onChange((current) => ({
                        ...current,
                        apiKey: event.target.value,
                        hasStoredApiKey:
                          current.hasStoredApiKey || Boolean(event.target.value)
                      }))
                    }
                  />
                  <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    {editor.hasStoredApiKey
                      ? "当前已保存一把密钥；这里留空会继续使用已保存的密钥。"
                      : "第一次保存时需要填写 API Key。"}
                  </div>
                </FormField>
              </div>

              {editor.productType === "third_party_api" ? (
                <div className="mt-4">
                  <FormField label="协议类型">
                    <select
                      className="dashboard-input"
                      name="apiStyle"
                      value={editor.apiStyle}
                      onChange={(event) =>
                        onChange((current) => ({
                          ...current,
                          apiStyle: event.target.value
                        }))
                      }
                    >
                      {editor.connectorId === "image" ? (
                        <>
                          <option value="openai-images">OpenAI Images</option>
                          <option value="gemini-generate-content">
                            Gemini generateContent
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="openai-chat-completions">
                            OpenAI Chat Completions
                          </option>
                          <option value="openai-responses">
                            OpenAI Responses
                          </option>
                          <option value="gemini-generate-content">
                            Gemini generateContent
                          </option>
                        </>
                      )}
                    </select>
                  </FormField>
                </div>
              ) : null}
            </div>

            <div className="workspace-card p-5">
              <div className="card-section-title">第二步 · 模型检测</div>
              <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {editor.connectorId === "image"
                  ? "先尝试读取当前图像接口支持的模型；如果网关不开放模型列表，也可以直接手动填写图像模型 ID。"
                  : "先尝试读取当前网关支持的模型；如果网关不开放模型列表，也可以直接手动填写模型 ID。"}
              </div>
              <div className="mt-4">
                <FormField label="模型（自动检测）">
                  {editor.detectedModels.length ? (
                    <select
                      className="dashboard-input"
                      name="model"
                      value={editor.model}
                      onChange={(event) =>
                        onChange((current) => ({
                          ...current,
                          model: event.target.value
                        }))
                      }
                    >
                      {!editor.detectedModels.includes(editor.model) ? (
                        <option value={editor.model}>{editor.model}</option>
                      ) : null}
                      {editor.detectedModels.map((modelId) => (
                        <option key={modelId} value={modelId}>
                          {modelId}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="dashboard-input"
                      name="model"
                      value={editor.model}
                      onChange={(event) =>
                        onChange((current) => ({
                          ...current,
                          model: event.target.value
                        }))
                      }
                      placeholder="先点击“重新检测模型”，或直接手填模型 ID"
                      required
                    />
                  )}
                  <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                    检测状态：{connectorDetectionSourceLabel(editor.detectionSource)}
                  </div>
                </FormField>
              </div>
            </div>

            {error ? (
              <div className="rounded-[1.4rem] border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                {error}
              </div>
            ) : null}

            <div className="flex flex-wrap justify-between gap-3">
              <ActionButton
                type="button"
                variant="ghost"
                onClick={() => void onDetectModels()}
                loading={loading}
              >
                重新检测模型
              </ActionButton>
              <div className="flex gap-3">
                <ActionButton type="button" variant="ghost" onClick={onClose}>
                  取消
                </ActionButton>
                <ActionButton type="submit" loading={loading}>
                  确认更新
                </ActionButton>
              </div>
            </div>
          </form>
        ) : (
          <EmptyPanel title="当前没有可编辑的连接器参数。" />
        )
      ) : null}
    </DashboardModal>
  );
}
