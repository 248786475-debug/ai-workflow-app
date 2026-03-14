import { cn } from "../../lib/utils";
import type { Connector, Project } from "../../lib/dashboard-data";
import {
  ActionButton,
  Card,
  SectionPill,
  StatusBadge
} from "../../components/dashboard-primitives";
import type { BrowserTarget, ModelCatalogItem } from "../../services/api";

type ConnectorsPageProps = {
  connectors: Connector[];
  selectedConnector: Connector | null;
  selectedConnectorModelOptions: ModelCatalogItem[];
  currentBrowserTargetId: string;
  currentBrowserTarget: BrowserTarget | null;
  resolvedBrowserTargets: BrowserTarget[];
  project: Project | null;
  connectorBaseUrls: { openai: string; gemini: string; image: string };
  connectorApiStyles: { openai: string; gemini: string; image: string };
  runtimeConfigReady: boolean;
  onSelectConnector: (connectorId: string) => void;
  onTestConnector: (connectorId: string, targetId?: string) => void;
  onUpdateProjectBrowserTarget: (projectId: string, targetId: string) => void;
  onOpenBrowserTargetEditor: (
    mode: "create" | "edit",
    targetId?: string | null
  ) => void;
  onOpenConnectorProfileEditor: (
    connectorId: "openai" | "gemini" | "image"
  ) => void;
  onOpenSettingsPage: () => void;
  onOpenRunsPage: () => void;
  statusTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  labelForStatus: (status?: string) => string;
  browserTargetVerificationTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  browserTargetVerificationLabel: (
    status?: string,
    verificationMode?: string
  ) => string;
};

export function ConnectorsPage({
  connectors,
  selectedConnector,
  selectedConnectorModelOptions,
  currentBrowserTargetId,
  currentBrowserTarget,
  resolvedBrowserTargets,
  project,
  connectorBaseUrls,
  connectorApiStyles,
  runtimeConfigReady,
  onSelectConnector,
  onTestConnector,
  onUpdateProjectBrowserTarget,
  onOpenBrowserTargetEditor,
  onOpenConnectorProfileEditor,
  onOpenSettingsPage,
  onOpenRunsPage,
  statusTone,
  labelForStatus,
  browserTargetVerificationTone,
  browserTargetVerificationLabel
}: ConnectorsPageProps) {
  return (
    <div className="animate-tab-in space-y-6">
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {connectors.map((connector) => (
          <article
            key={connector.id}
            className={cn(
              "card",
              selectedConnector?.id === connector.id &&
                "ring-2 ring-dashboard-300 dark:ring-dashboard-500/40"
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-dashboard-100 font-black text-dashboard-900 dark:bg-dashboard-500/15 dark:text-dashboard-100">
                  {connector.icon}
                </div>
                <div>
                  <div className="text-lg font-bold text-slate-950 dark:text-white">
                    {connector.name}
                  </div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {connector.type}
                  </div>
                </div>
              </div>
              <StatusBadge tone={statusTone(connector.status)}>
                {labelForStatus(connector.status)}
              </StatusBadge>
            </div>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              {connector.summary}
            </p>
            <div className="mt-5 grid gap-3">
              <div className="sub-window flex items-center justify-between rounded-[1.35rem] px-4 py-3 text-sm">
                <span className="text-slate-500 dark:text-slate-400">凭据</span>
                <strong className="text-slate-950 dark:text-white">
                  {connector.keyState}
                </strong>
              </div>
              <div className="sub-window flex items-center justify-between rounded-[1.35rem] px-4 py-3 text-sm">
                <span className="text-slate-500 dark:text-slate-400">
                  执行模式
                </span>
                <strong className="text-slate-950 dark:text-white">
                  {connector.executionMode === "live"
                    ? "真实执行"
                    : connector.executionMode === "manual"
                      ? "手动接入"
                      : "本地模拟"}
                </strong>
              </div>
              <div className="sub-window flex items-center justify-between rounded-[1.35rem] px-4 py-3 text-sm">
                <span className="text-slate-500 dark:text-slate-400">
                  最近测试
                </span>
                <strong className="text-slate-950 dark:text-white">
                  {connector.lastTest}
                </strong>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => onSelectConnector(connector.id)}
              >
                查看
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() =>
                  onTestConnector(
                    connector.id,
                    connector.id === "browser"
                      ? currentBrowserTargetId
                      : undefined
                  )
                }
              >
                测试
              </ActionButton>
            </div>
          </article>
        ))}
      </div>

      {selectedConnector ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <Card
            title={selectedConnector.name}
            subtitle={selectedConnector.type}
            actions={
              <StatusBadge tone={statusTone(selectedConnector.status)}>
                {labelForStatus(selectedConnector.status)}
              </StatusBadge>
            }
          >
            <div className="sub-window rounded-[1.55rem] p-4">
              <div className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                连接器职责
              </div>
              <div className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
                {selectedConnector.detail}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {selectedConnector.capabilities.map((capability) => (
                <span
                  key={capability}
                  className="rounded-full border border-dashboard-200 bg-dashboard-100 px-3 py-2 text-xs font-semibold text-dashboard-900 dark:border-dashboard-500/30 dark:bg-dashboard-500/15 dark:text-dashboard-100"
                >
                  {capability}
                </span>
              ))}
            </div>
            {selectedConnector.id === "openai" ||
            selectedConnector.id === "gemini" ||
            selectedConnector.id === "image" ? (
              <div className="mt-5 sub-window rounded-[1.55rem] p-4 text-sm text-slate-700 dark:text-slate-300">
                当前 Base URL：
                {selectedConnector.id === "openai"
                  ? connectorBaseUrls.openai
                  : selectedConnector.id === "gemini"
                    ? connectorBaseUrls.gemini
                    : connectorBaseUrls.image}
                <div className="mt-2">
                  当前协议：
                  {selectedConnector.id === "openai"
                    ? connectorApiStyles.openai
                    : selectedConnector.id === "gemini"
                      ? connectorApiStyles.gemini
                      : connectorApiStyles.image}
                </div>
                <div className="mt-2">参数入口：设置 {">"} 连接器参数</div>
              </div>
            ) : null}
            {selectedConnectorModelOptions.length ? (
              <div className="mt-5 space-y-3">
                <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  可选模型预览
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedConnectorModelOptions.slice(0, 12).map((item) => (
                    <SectionPill key={item.id}>
                      {item.modelId
                        ? `${item.label} · ${item.modelId}`
                        : item.label}
                    </SectionPill>
                  ))}
                </div>
                {selectedConnectorModelOptions.length > 12 ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    另有 {selectedConnectorModelOptions.length - 12}{" "}
                    个模型未在此展开，完整列表可在节点卡片和连接器参数弹窗中选择。
                  </div>
                ) : null}
              </div>
            ) : null}
            {selectedConnector.id === "browser" ? (
              <div className="mt-5 space-y-3">
                <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-700 dark:text-slate-300">
                  <div>
                    当前项目目标：
                    {currentBrowserTarget?.name ||
                      currentBrowserTargetId ||
                      "未设置"}
                  </div>
                  {runtimeConfigReady ? (
                    <div className="mt-2">
                      执行配置：设置 {">"} 浏览器执行配置
                    </div>
                  ) : null}
                  {currentBrowserTarget ? (
                    <>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <StatusBadge
                          tone={browserTargetVerificationTone(
                            currentBrowserTarget.verificationState
                          )}
                        >
                          {browserTargetVerificationLabel(
                            currentBrowserTarget.verificationState,
                            currentBrowserTarget.verificationMode
                          )}
                        </StatusBadge>
                        {currentBrowserTarget.loginRequired ? (
                          <StatusBadge tone="amber">需登录</StatusBadge>
                        ) : null}
                      </div>
                      {currentBrowserTarget.targetUrl ? (
                        <div className="mt-3 break-all">
                          入口：
                          <a
                            className="ml-1 text-dashboard-700 underline dark:text-dashboard-200"
                            href={currentBrowserTarget.targetUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {currentBrowserTarget.targetUrl}
                          </a>
                        </div>
                      ) : null}
                      {currentBrowserTarget.setupNotes?.length ? (
                        <div className="mt-3 whitespace-pre-wrap">
                          准备：{currentBrowserTarget.setupNotes.join("\n")}
                        </div>
                      ) : null}
                    </>
                  ) : null}
                </div>
                <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  可用浏览器目标
                </div>
                <div className="flex flex-wrap gap-2">
                  {resolvedBrowserTargets.map((target) => (
                    <SectionPill
                      key={target.id}
                      active={currentBrowserTargetId === target.id}
                      onClick={() => {
                        if (project) {
                          onUpdateProjectBrowserTarget(project.id, target.id);
                        }
                      }}
                    >
                      {target.name}
                    </SectionPill>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton
                    size="sm"
                    onClick={() => onOpenBrowserTargetEditor("create")}
                  >
                    新增目标
                  </ActionButton>
                  {currentBrowserTargetId ? (
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onOpenBrowserTargetEditor(
                          "edit",
                          currentBrowserTargetId
                        )
                      }
                    >
                      编辑当前目标
                    </ActionButton>
                  ) : null}
                </div>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap gap-3">
              {selectedConnector.id === "openai" ||
              selectedConnector.id === "gemini" ||
              selectedConnector.id === "image" ? (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onOpenConnectorProfileEditor(
                      selectedConnector.id as "openai" | "gemini" | "image"
                    )
                  }
                >
                  编辑连接器参数
                </ActionButton>
              ) : null}
              {selectedConnector.id === "browser" ? (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={onOpenSettingsPage}
                >
                  打开浏览器执行配置
                </ActionButton>
              ) : null}
            </div>
          </Card>

          <Card
            title="诊断"
            subtitle="自动化运行前用于判断健康度的细节信息。"
            actions={
              <>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onTestConnector(
                      selectedConnector.id,
                      selectedConnector.id === "browser"
                        ? currentBrowserTargetId
                        : undefined
                    )
                  }
                >
                  执行健康检查
                </ActionButton>
                <ActionButton size="sm" onClick={onOpenRunsPage}>
                  查看运行记录
                </ActionButton>
              </>
            }
          >
            <div className="space-y-3">
              {selectedConnector.diagnostics.map((item, index) => (
                <div
                  key={`${item}-${index}`}
                  className="sub-window rounded-[1.45rem] p-4 text-sm text-slate-700 dark:text-slate-300"
                >
                  {item}
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
