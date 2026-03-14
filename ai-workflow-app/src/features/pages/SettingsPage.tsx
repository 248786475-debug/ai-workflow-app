import type { FormEvent } from "react";
import type {
  Connector,
  Project,
  RuntimeStatus,
  SettingsState
} from "../../lib/dashboard-data";
import {
  ActionButton,
  Card,
  MetricCard,
  StatusBadge
} from "../../components/dashboard-primitives";
import type {
  BrowserTarget,
  ConnectorProfileConfig,
  ModelCatalogItem,
  RuntimeConfigPayload
} from "../../services/api";
import {
  connectorDetectionSourceLabel,
  connectorProductTypeLabel
} from "../connectors/connector-profile";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function SettingsPage({
  settings,
  project,
  backendStatus,
  connectors,
  resolvedBrowserTargets,
  runtimeConfig,
  runtimeConfigError,
  runtimeConfigSaving,
  unifiedModelCatalog,
  currentBrowserTarget,
  connectorApiStyles,
  openaiProfile,
  geminiProfile,
  imageProfile,
  onToggleLayoutSetting,
  onToggleRememberLastProject,
  onResetDemoData,
  onOpenConnectorProfileEditor,
  onRedetectConnectorModels,
  onSaveBrowserSettings,
  onOpenBrowserTargetEditor,
  onSetDefaultBrowserTarget,
  onUseBrowserTargetForProject,
  onEditBrowserTarget,
  onDuplicateBrowserTarget,
  onTestBrowserTarget,
  onDeleteBrowserTarget,
  statusTone,
  labelForStatus,
  browserTargetVerificationTone,
  browserTargetVerificationLabel
}: {
  settings: SettingsState;
  project: Project | null;
  backendStatus: RuntimeStatus;
  connectors: Connector[];
  resolvedBrowserTargets: BrowserTarget[];
  runtimeConfig: RuntimeConfigPayload | null;
  runtimeConfigError: string;
  runtimeConfigSaving: boolean;
  unifiedModelCatalog: ModelCatalogItem[];
  currentBrowserTarget: BrowserTarget | null;
  connectorApiStyles: { openai: string; gemini: string; image: string };
  openaiProfile: ConnectorProfileConfig;
  geminiProfile: ConnectorProfileConfig;
  imageProfile: ConnectorProfileConfig;
  onToggleLayoutSetting: (key: "compactNavigation" | "densePanels") => void;
  onToggleRememberLastProject: () => void;
  onResetDemoData: () => void;
  onOpenConnectorProfileEditor: (
    connectorId: "openai" | "gemini" | "image"
  ) => void;
  onRedetectConnectorModels: (profile: ConnectorProfileConfig) => Promise<void>;
  onSaveBrowserSettings: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onOpenBrowserTargetEditor: (mode: "create" | "edit" | "duplicate", targetId?: string) => void;
  onSetDefaultBrowserTarget: (targetId: string) => void;
  onUseBrowserTargetForProject: (targetId: string) => void;
  onEditBrowserTarget: (targetId: string) => void;
  onDuplicateBrowserTarget: (targetId: string) => void;
  onTestBrowserTarget: (targetId: string) => void;
  onDeleteBrowserTarget: (targetId: string) => void;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  browserTargetVerificationTone: (status?: string) => Tone;
  browserTargetVerificationLabel: (
    status?: string,
    verificationMode?: string
  ) => string;
}) {
  const currentProjectAssetCount = project?.assets.length || 0;
  const readyConnectorCount = connectors.filter(
    (connector) => connector.executionMode === "live"
  ).length;
  const explicitImageProfile =
    runtimeConfig?.profiles.find((profile) => profile.connectorId === "image") ||
    imageProfile;
  const visibleProfiles = runtimeConfig
    ? runtimeConfig.profiles.filter((profile) => profile.connectorId !== "image")
    : [];

  return (
    <div className="animate-tab-in grid gap-6 xl:grid-cols-2">
      <Card
        className="xl:col-span-2"
        title="本地体验清单"
        subtitle="把本地运行必需项集中到一个地方，确保你能在这台电脑上完整体验产品。"
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="已就绪连接器"
            value={readyConnectorCount}
            meta={`共 ${connectors.length} 个`}
          />
          <MetricCard
            label="当前项目素材"
            value={currentProjectAssetCount}
            meta={project ? project.name : "未选择项目"}
          />
          <MetricCard
            label="浏览器目标"
            value={resolvedBrowserTargets.length}
            meta={`默认：${settings.defaultBrowserTargetId}`}
          />
          <MetricCard
            label="本地状态"
            value={
              backendStatus === "ready"
                ? "已连接"
                : backendStatus === "loading"
                  ? "加载中"
                  : "离线"
            }
          />
        </div>
      </Card>

      <Card
        className="xl:col-span-2"
        title="连接器参数"
        subtitle="按连接器维度管理名称、产品类型、Base URL、API Key 和模型，API Key 默认写入系统安全存储。"
      >
        {runtimeConfigError ? (
          <div className="mb-4 rounded-[1.45rem] border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
            {runtimeConfigError}
          </div>
        ) : null}
        {runtimeConfig ? (
          <>
            <div className="mb-4 rounded-[1.4rem] border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700 dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-300">
              API Key 安全存储：{runtimeConfig.secretStorageLabel || runtimeConfig.storageMode}
              {runtimeConfig.secretStorageLocation
                ? ` · ${runtimeConfig.secretStorageLocation}`
                : ""}
            </div>
            <div className="mb-4 workspace-card rounded-[1.7rem] p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-lg font-bold text-slate-950 dark:text-white">
                    图片生成连接器
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    专门管理图片生成 API 的 Base URL、API Key、协议和默认模型。图片节点可以直接跳到这里配置。
                  </div>
                </div>
                <StatusBadge tone="slate">
                  {connectorProductTypeLabel(explicitImageProfile.productType)}
                </StatusBadge>
              </div>
              <div className="mt-4 grid gap-3 text-sm text-slate-700 dark:text-slate-300 md:grid-cols-2">
                <div>Base URL：{explicitImageProfile.baseUrl}</div>
                <div>协议：{explicitImageProfile.apiStyle}</div>
                <div>当前模型：{explicitImageProfile.model}</div>
                <div>
                  API Key：
                  {explicitImageProfile.hasStoredApiKey ? "已填写" : "未填写"}
                </div>
                <div>
                  可选模型数：
                  {explicitImageProfile.detectedModels?.length || 0}
                </div>
                <div>
                  检测状态：
                  {connectorDetectionSourceLabel(
                    explicitImageProfile.detectionSource
                  )}
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <ActionButton
                  size="sm"
                  onClick={() => onOpenConnectorProfileEditor("image")}
                >
                  编辑图片连接器
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void onRedetectConnectorModels(explicitImageProfile)
                  }
                >
                  重新检测图片模型
                </ActionButton>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {visibleProfiles.map((profile) => (
                <div
                  key={profile.connectorId}
                  className="sub-window rounded-[1.7rem] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-lg font-bold text-slate-950 dark:text-white">
                        {profile.name}
                      </div>
                      <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {profile.connectorId === "openai"
                          ? "OpenAI"
                          : profile.connectorId === "gemini"
                            ? "Gemini"
                            : "图片生成"}
                      </div>
                    </div>
                    <StatusBadge tone="slate">
                      {connectorProductTypeLabel(profile.productType)}
                    </StatusBadge>
                  </div>
                  <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                    <div>Base URL：{profile.baseUrl}</div>
                    <div>协议：{profile.apiStyle}</div>
                    <div>当前模型：{profile.model}</div>
                    <div>API Key：{profile.hasStoredApiKey ? "已填写" : "未填写"}</div>
                    <div>可选模型数：{profile.detectedModels?.length || 0}</div>
                    <div>
                      检测状态：
                      {connectorDetectionSourceLabel(profile.detectionSource)}
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <ActionButton
                      size="sm"
                      onClick={() =>
                        onOpenConnectorProfileEditor(profile.connectorId)
                      }
                    >
                      编辑参数
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => void onRedetectConnectorModels(profile)}
                    >
                      重新检测模型
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-600 dark:text-slate-300">
            正在读取连接器参数...
          </div>
        )}
      </Card>

      <Card
        className="xl:col-span-2"
        title="浏览器执行配置"
        subtitle="集中管理浏览器自动化的目标目录、默认目标、Profile、启动方式和超时。"
      >
        {runtimeConfig ? (
          <form
            className="grid gap-4"
            onSubmit={(event) => void onSaveBrowserSettings(event)}
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  默认目标
                </span>
                <select
                  className="dashboard-input"
                  name="defaultTargetId"
                  defaultValue={runtimeConfig.browserSettings.defaultTargetId}
                >
                  <option value="">未设置</option>
                  {resolvedBrowserTargets.map((target) => (
                    <option key={target.id} value={target.id}>
                      {target.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Profile 目录
                </span>
                <input
                  className="dashboard-input"
                  name="userDataDir"
                  defaultValue={runtimeConfig.browserSettings.userDataDir}
                  placeholder="./.playwright-profile"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  无头模式
                </span>
                <select
                  className="dashboard-input"
                  name="headless"
                  defaultValue={runtimeConfig.browserSettings.headless || "false"}
                >
                  <option value="false">关闭</option>
                  <option value="true">开启</option>
                </select>
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  浏览器通道
                </span>
                <input
                  className="dashboard-input"
                  name="browserChannel"
                  defaultValue={runtimeConfig.browserSettings.browserChannel}
                  placeholder="chrome"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  浏览器可执行文件
                </span>
                <input
                  className="dashboard-input"
                  name="executablePath"
                  defaultValue={runtimeConfig.browserSettings.executablePath}
                  placeholder="留空表示使用系统默认"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  超时（毫秒）
                </span>
                <input
                  className="dashboard-input"
                  name="timeoutMs"
                  type="number"
                  min="1000"
                  step="1000"
                  defaultValue={runtimeConfig.browserSettings.timeoutMs}
                />
              </label>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  目标配置文件
                </span>
                <input
                  className="dashboard-input"
                  name="configPath"
                  defaultValue={runtimeConfig.browserSettings.configPath}
                  placeholder="./config/browser-automation.example.json"
                />
              </label>
              <label className="grid gap-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  目标目录
                </span>
                <input
                  className="dashboard-input"
                  name="targetsDir"
                  defaultValue={runtimeConfig.browserSettings.targetsDir}
                  placeholder="./config/browser-targets"
                />
              </label>
            </div>
            <label className="grid gap-2">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                外部命令连接器（可选）
              </span>
              <input
                className="dashboard-input"
                name="command"
                defaultValue={runtimeConfig.browserSettings.command}
                placeholder="例如 openclaw run ..."
              />
            </label>
            <div className="flex justify-end">
              <ActionButton type="submit" loading={runtimeConfigSaving}>
                保存浏览器执行配置
              </ActionButton>
            </div>
          </form>
        ) : (
          <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-600 dark:text-slate-300">
            正在读取浏览器执行配置...
          </div>
        )}
      </Card>

      <Card
        className="xl:col-span-2"
        title="模型库"
        subtitle="这里集中展示 API 模型和浏览器执行目标；API 显示 Base URL，浏览器目标显示实际入口地址。"
      >
        <div className="grid gap-4 xl:grid-cols-2">
          {(["openai", "gemini", "image", "browser"] as const).map((providerId) => {
            const providerModels = unifiedModelCatalog.filter(
              (item) =>
                providerId === "image"
                  ? item.connectorId === "image"
                  : item.providerId === providerId
            );
            if (!providerModels.length) {
              return null;
            }

            const currentEndpoint =
              providerId === "openai"
                ? openaiProfile.baseUrl || "https://api.openai.com/v1"
                : providerId === "gemini"
                  ? geminiProfile.baseUrl ||
                    "https://generativelanguage.googleapis.com/v1beta"
                  : providerId === "image"
                    ? imageProfile.baseUrl || "https://api.openai.com/v1"
                  : currentBrowserTarget?.targetUrl || "由浏览器目标配置决定";
            const endpointLabel =
              providerId === "browser" ? "当前目标入口" : "当前 Base URL";
            const currentApiStyle =
              providerId === "openai"
                ? connectorApiStyles.openai
                : providerId === "gemini"
                  ? connectorApiStyles.gemini
                  : providerId === "image"
                    ? connectorApiStyles.image
                  : "";
            const providerTitle =
              providerId === "openai"
                ? "OpenAI"
                : providerId === "gemini"
                  ? "Gemini"
                  : providerId === "image"
                    ? "图片生成"
                  : "浏览器目标";
            const previewModels =
              providerId === "browser"
                ? providerModels.slice(0, 8)
                : providerModels
                    .sort((left, right) => Number(right.latest) - Number(left.latest))
                    .slice(0, 12);

            return (
              <div key={providerId} className="sub-window rounded-[1.7rem] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-lg font-bold text-slate-950 dark:text-white">
                      {providerTitle}
                    </div>
                    <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {endpointLabel}：{currentEndpoint}
                    </div>
                    {currentApiStyle ? (
                      <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        当前协议：{currentApiStyle}
                      </div>
                    ) : null}
                  </div>
                  <StatusBadge tone="slate">
                    {providerModels.length} 个模型
                  </StatusBadge>
                </div>
                <div className="mt-4 space-y-3">
                  {previewModels.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[1.35rem] border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-slate-950/45"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-950 dark:text-white">
                            {item.label}
                          </div>
                          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {item.id}
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-end gap-2">
                          {item.latest ? (
                            <StatusBadge tone="emerald">最新</StatusBadge>
                          ) : null}
                          <StatusBadge tone="slate">{item.category}</StatusBadge>
                        </div>
                      </div>
                      <div className="mt-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
                        {item.description}
                      </div>
                      {item.defaultBaseUrl ? (
                        <div className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                          官方默认地址 {"->"} {item.defaultBaseUrl}
                        </div>
                      ) : null}
                      {item.endpointLabel && item.endpointValue ? (
                        <div className="mt-3 break-all text-sm text-slate-600 dark:text-slate-300">
                          {item.endpointLabel}：
                          <a
                            className="ml-1 text-dashboard-700 underline dark:text-dashboard-200"
                            href={item.endpointValue}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {item.endpointValue}
                          </a>
                        </div>
                      ) : null}
                      {item.note ? (
                        <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                          {item.note}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="布局" subtitle="这个原型在本地浏览时的界面偏好。">
        <div className="space-y-3">
          {[
            ["紧凑导航", "compactNavigation"],
            ["紧凑面板", "densePanels"]
          ].map(([label, key]) => (
            <div
              key={key}
              className="sub-window flex items-center justify-between rounded-[1.55rem] p-4"
            >
              <div>
                <div className="font-semibold text-slate-950 dark:text-white">
                  {label}
                </div>
                <div className="text-sm text-slate-500 dark:text-slate-400">
                  {settings[key as keyof SettingsState] ? "已启用" : "已关闭"}
                </div>
              </div>
              <ActionButton
                size="sm"
                variant={settings[key as keyof SettingsState] ? "blue" : "ghost"}
                onClick={() =>
                  onToggleLayoutSetting(key as "compactNavigation" | "densePanels")
                }
              >
                {settings[key as keyof SettingsState] ? "开" : "关"}
              </ActionButton>
            </div>
          ))}
        </div>
      </Card>

      <Card title="持久化" subtitle="控制刷新后本地状态的保留方式。">
        <div className="sub-window flex items-center justify-between rounded-[1.55rem] p-4">
          <div>
            <div className="font-semibold text-slate-950 dark:text-white">
              记住上次项目
            </div>
            <div className="text-sm text-slate-500 dark:text-slate-400">
              {settings.rememberLastProject ? "已启用" : "已关闭"}
            </div>
          </div>
          <ActionButton
            size="sm"
            variant={settings.rememberLastProject ? "blue" : "ghost"}
            onClick={onToggleRememberLastProject}
          >
            {settings.rememberLastProject ? "开" : "关"}
          </ActionButton>
        </div>
        <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
          后端状态：
          {backendStatus === "ready"
            ? "已连接"
            : backendStatus === "loading"
              ? "加载中"
              : "离线"}
          。浏览器会缓存状态，且在本地服务可用时同步到 data/state.json。
        </p>
      </Card>

      <Card title="重置" subtitle="只有在你要恢复演示初始状态时才使用这个操作。">
        <ActionButton variant="emerald" onClick={onResetDemoData}>
          重置演示数据
        </ActionButton>
      </Card>

      <Card
        title="真实执行状态"
        subtitle="这里展示各连接器当前是否已进入真实执行，以及对应的配置来源。"
      >
        <div className="space-y-3">
          {connectors.map((connector) => (
            <div key={connector.id} className="sub-window rounded-[1.55rem] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {connector.name}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {connector.summary}
                  </div>
                </div>
                <StatusBadge tone={statusTone(connector.status)}>
                  {labelForStatus(connector.status)}
                </StatusBadge>
              </div>
              <div className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                {connector.executionMode === "live"
                  ? "当前已启用真实执行。"
                  : connector.executionMode === "manual"
                    ? "当前处于手动接入阶段。"
                    : "当前会回退到本地模拟。"}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card
        title="浏览器目标库"
        subtitle="为不同网页工具预留的可切换预设，可按项目单独指定。"
        actions={
          <ActionButton
            size="sm"
            onClick={() => onOpenBrowserTargetEditor("create")}
          >
            新增目标
          </ActionButton>
        }
      >
        <div className="space-y-3">
          {resolvedBrowserTargets.map((target) => (
            <div key={target.id} className="sub-window rounded-[1.55rem] p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {target.name}
                  </div>
                  <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {target.description}
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <StatusBadge
                    tone={browserTargetVerificationTone(target.verificationState)}
                  >
                    {browserTargetVerificationLabel(
                      target.verificationState,
                      target.verificationMode
                    )}
                  </StatusBadge>
                  {target.manualFallback ? (
                    <StatusBadge tone="sky">可手动接管</StatusBadge>
                  ) : null}
                  <StatusBadge
                    tone={
                      settings.defaultBrowserTargetId === target.id
                        ? "emerald"
                        : "slate"
                    }
                  >
                    {settings.defaultBrowserTargetId === target.id
                      ? "默认"
                      : target.category}
                  </StatusBadge>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <ActionButton
                  size="sm"
                  variant={
                    settings.defaultBrowserTargetId === target.id
                      ? "blue"
                      : "ghost"
                  }
                  onClick={() => onSetDefaultBrowserTarget(target.id)}
                >
                  设为默认
                </ActionButton>
                {project ? (
                  <ActionButton
                    size="sm"
                    variant={
                      project.browserTargetId === target.id ? "blue" : "ghost"
                    }
                    onClick={() => onUseBrowserTargetForProject(target.id)}
                  >
                    用于当前项目
                  </ActionButton>
                ) : null}
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => onEditBrowserTarget(target.id)}
                >
                  编辑
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => onDuplicateBrowserTarget(target.id)}
                >
                  复制
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => onTestBrowserTarget(target.id)}
                >
                  测试
                </ActionButton>
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => onDeleteBrowserTarget(target.id)}
                >
                  删除
                </ActionButton>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
