import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import type {
  PageId,
  Project,
  RuntimeStatus,
  ThemeMode
} from "../../lib/dashboard-data";
import {
  ActionButton,
  DashboardFrame,
  StatusBadge
} from "../../components/dashboard-primitives";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

type NavItem = {
  id: string;
  label: string;
  icon: string;
};

type ProjectPageNavItem = {
  id: string;
  label: string;
};

type AppChromeProps = {
  children: ReactNode;
  page: PageId;
  project: Project | null;
  globalNav: readonly NavItem[];
  primaryProjectPages: readonly ProjectPageNavItem[];
  projectPageSet: Set<string>;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  backendStatus: RuntimeStatus;
  themeMode: ThemeMode;
  projectsCount: number;
  runsAttentionCount: number;
  connectorWarningsCount: number;
  onCloseSidebar: () => void;
  onToggleSidebarOpen: () => void;
  onToggleSidebarCollapsed: () => void;
  onOpenCommandPalette: () => void;
  onNavigateToPage: (page: PageId) => void;
  onThemeChange: (mode: ThemeMode) => void;
  onOpenProjectEditor: () => void;
  onDeleteProject: () => void;
  onRunProject: () => void;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  toneForBackendStatus: (status: RuntimeStatus) => Tone;
  backendStatusLabel: (status: RuntimeStatus) => string;
};

export function AppChrome({
  children,
  page,
  project,
  globalNav,
  primaryProjectPages,
  projectPageSet,
  sidebarOpen,
  sidebarCollapsed,
  backendStatus,
  themeMode,
  projectsCount,
  runsAttentionCount,
  connectorWarningsCount,
  onCloseSidebar,
  onToggleSidebarOpen,
  onToggleSidebarCollapsed,
  onOpenCommandPalette,
  onNavigateToPage,
  onThemeChange,
  onOpenProjectEditor,
  onDeleteProject,
  onRunProject,
  statusTone,
  labelForStatus,
  toneForBackendStatus,
  backendStatusLabel
}: AppChromeProps) {
  const currentTopbar =
    page === "projects"
      ? { eyebrow: "工作区 / 项目总览", title: "项目总控台" }
      : page === "templates"
        ? { eyebrow: "工作区 / 模板", title: "可复用流程模板" }
        : page === "runs"
          ? { eyebrow: "运维 / 运行历史", title: "流程运行记录" }
          : page === "connectors"
            ? { eyebrow: "运维 / 连接器健康状态", title: "供应商连接器" }
            : page === "settings"
              ? { eyebrow: "工作区 / 本地偏好", title: "原型设置" }
              : {
                  eyebrow: project
                    ? `${project.name} / ${project.templateName}`
                    : "工作区",
                  title:
                    page === "overview"
                      ? "项目概览"
                      : page === "assets"
                        ? "素材库"
                        : page === "workflow"
                          ? "流程工作台"
                          : page === "outputs"
                            ? "产出审查"
                            : "项目日志"
                };

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-5">
      <div className="space-y-3">
        <div className="flex items-center gap-3 lg:hidden">
          <ActionButton size="sm" variant="ghost" onClick={onToggleSidebarOpen}>
            {sidebarOpen ? "收起菜单" : "展开菜单"}
          </ActionButton>
          <ActionButton
            size="sm"
            variant="ghost"
            onClick={onOpenCommandPalette}
          >
            命令面板
          </ActionButton>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/60 bg-white/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-slate-500 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-400">
          <span className="h-2 w-2 rounded-full bg-dashboard-400" />
          {currentTopbar.eyebrow}
        </div>
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white">
            {currentTopbar.title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            先建项目，再传素材，然后从任意节点开始运行后续流程。
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <ActionButton
          size="sm"
          variant="ghost"
          className="hidden lg:inline-flex"
          onClick={onToggleSidebarCollapsed}
        >
          {sidebarCollapsed ? "展开导航" : "折叠导航"}
        </ActionButton>
        <ActionButton
          size="sm"
          variant="ghost"
          className="hidden lg:inline-flex"
          onClick={onOpenCommandPalette}
        >
          命令面板
        </ActionButton>
        <StatusBadge tone={toneForBackendStatus(backendStatus)}>
          {backendStatusLabel(backendStatus)}
        </StatusBadge>
        <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white/75 p-1 dark:border-white/10 dark:bg-slate-950/45">
          {(["light", "dark", "system"] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onThemeChange(mode)}
              className={cn(
                "rounded-full px-3 py-2 text-xs font-semibold transition",
                themeMode === mode
                  ? "bg-dashboard-500 text-white"
                  : "text-slate-500 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
              )}
            >
              {mode === "light"
                ? "浅色"
                : mode === "dark"
                  ? "深色"
                  : "跟随系统"}
            </button>
          ))}
        </div>
        {projectPageSet.has(page) && project ? (
          <>
            <StatusBadge tone={statusTone(project.status)}>
              {labelForStatus(project.status)}
            </StatusBadge>
            <StatusBadge tone="slate">{project.lastRun}</StatusBadge>
            <ActionButton variant="ghost" onClick={onOpenProjectEditor}>
              {page === "assets" ? "新增素材" : "编辑需求"}
            </ActionButton>
            <ActionButton
              variant="ghost"
              className="text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200"
              onClick={onDeleteProject}
            >
              删除项目
            </ActionButton>
            <ActionButton onClick={onRunProject}>运行起点后续</ActionButton>
          </>
        ) : null}
      </div>
    </div>
  );

  const sidebar = (
    <div className="dashboard-sidebar-inner">
      <div className="dashboard-brand">
        <div className="dashboard-brand-mark">AH</div>
        <div className="dashboard-brand-text">
          <div className="text-lg font-black tracking-tight text-white">
            AI Workflow Hub
          </div>
          <div className="text-sm text-dashboard-100/80">统一工作台</div>
        </div>
      </div>

      <nav className="w-full space-y-2">
        {globalNav.map((item) => {
          const active =
            item.id === "projects"
              ? projectPageSet.has(page) || page === "projects"
              : item.id === page;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateToPage(item.id as PageId)}
              className={cn(
                "dashboard-nav-link",
                active && "dashboard-nav-link-active"
              )}
            >
              <span className="dashboard-nav-icon">{item.icon}</span>
              <span className="dashboard-nav-text">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {project && projectPageSet.has(page) ? (
        <div className="dashboard-project-nav">
          <div className="dashboard-project-summary rounded-[1.7rem] border border-white/10 bg-white/10 p-4">
            <div className="text-sm text-dashboard-100/80">
              {project.templateName}
            </div>
            <div className="mt-1 text-lg font-bold text-white">
              {project.name}
            </div>
            <div className="mt-3">
              <StatusBadge tone={statusTone(project.status)}>
                {labelForStatus(project.status)}
              </StatusBadge>
            </div>
          </div>

          <div className="space-y-2">
            {primaryProjectPages.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateToPage(item.id as PageId)}
                className={cn(
                  "dashboard-project-link",
                  page === item.id && "dashboard-project-link-active"
                )}
              >
                <span className="dashboard-project-link-text">{item.label}</span>
                <span className="dashboard-nav-text-hidden">
                  {item.label.slice(0, 1)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="dashboard-sidebar-footer mt-auto flex flex-wrap items-center gap-2 rounded-[1.5rem] border border-white/10 bg-white/10 p-3 text-xs font-semibold text-dashboard-100/80">
        <span>项目 {projectsCount}</span>
        <span>待处理 {runsAttentionCount}</span>
        <span>告警 {connectorWarningsCount}</span>
      </div>
    </div>
  );

  return (
    <DashboardFrame
      sidebar={sidebar}
      header={header}
      sidebarOpen={sidebarOpen}
      onCloseSidebar={onCloseSidebar}
      sidebarCollapsed={sidebarCollapsed}
    >
      {project && projectPageSet.has(page) ? (
        <div className="mobile-project-tabs">
          {primaryProjectPages.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigateToPage(item.id as PageId)}
              className={cn(
                "rounded-full border px-4 py-2 text-sm font-semibold transition",
                page === item.id
                  ? "border-dashboard-300 bg-dashboard-100 text-dashboard-900 dark:border-dashboard-500/40 dark:bg-dashboard-500/15 dark:text-dashboard-100"
                  : "border-slate-200 bg-white/80 text-slate-600 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-300"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {children}
    </DashboardFrame>
  );
}
