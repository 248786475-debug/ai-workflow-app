import { useMemo, useState } from "react";
import {
  ActionButton,
  Card,
  DefinitionList,
  EmptyPanel,
  StatusBadge
} from "../../components/dashboard-primitives";
import { ContextMenu, type ContextMenuItem } from "../../components/context-menu";
import type { Project, TemplateDefinition } from "../../lib/dashboard-data";

type ProjectsPageProps = {
  projects: Project[];
  templates: TemplateDefinition[];
  onCreateProject: (templateId?: string) => void;
  onOpenProjectWorkflow: (projectId: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  statusTone: (
    status?: string
  ) => "sky" | "emerald" | "amber" | "rose" | "slate";
  labelForStatus: (status?: string) => string;
};

export function ProjectsPage({
  projects,
  templates,
  onCreateProject,
  onOpenProjectWorkflow,
  onDuplicateProject,
  onDeleteProject,
  statusTone,
  labelForStatus
}: ProjectsPageProps) {
  const [showAllTemplates, setShowAllTemplates] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    projectId: string;
    position: { x: number; y: number };
  } | null>(null);
  const visibleTemplates = useMemo(
    () => (showAllTemplates ? templates : templates.slice(0, 3)),
    [showAllTemplates, templates]
  );
  const contextMenuItems = useMemo<ContextMenuItem[]>(() => {
    if (!contextMenu) {
      return [];
    }
    const targetProject = projects.find((project) => project.id === contextMenu.projectId);
    if (!targetProject) {
      return [];
    }
    return [
      {
        id: "open",
        label: "打开流程工作台",
        onSelect: () => onOpenProjectWorkflow(targetProject.id)
      },
      {
        id: "duplicate",
        label: "复制项目",
        onSelect: () => onDuplicateProject(targetProject.id)
      },
      {
        id: "delete",
        label: "删除项目",
        destructive: true,
        onSelect: () => onDeleteProject(targetProject.id)
      }
    ];
  }, [contextMenu, onDeleteProject, onDuplicateProject, onOpenProjectWorkflow, projects]);

  return (
    <div className="animate-tab-in space-y-6">
      <Card
        title="开始使用"
        subtitle="现在只需要理解三件事：新建项目、上传素材、从任意起点开始运行。"
        actions={
          <ActionButton onClick={() => onCreateProject()}>
            新建项目
          </ActionButton>
        }
      >
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.95fr)]">
          <div className="sub-window rounded-[1.75rem] p-5">
            <div className="text-sm font-semibold text-slate-950 dark:text-white">
              使用顺序
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {[
                ["1. 新建项目", "先填写目标、受众、渠道和方向。"],
                ["2. 上传素材", "把参考图、文档和脚本放进素材页。"],
                [
                  "3. 选起点运行",
                  "可以从任意节点启动后续流程，不必每次都从头开始。"
                ]
              ].map(([title, note]) => (
                <div
                  key={title}
                  className="rounded-[1.4rem] border border-slate-200 bg-white/80 p-4 dark:border-white/10 dark:bg-slate-950/45"
                >
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {title}
                  </div>
                  <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {note}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            {visibleTemplates.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => onCreateProject(template.id)}
                className="sub-window rounded-[1.6rem] p-4 text-left transition hover:-translate-y-0.5"
              >
                <div className="font-semibold text-slate-950 dark:text-white">
                  {template.name}
                </div>
                <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {template.recommendedFor}
                </div>
              </button>
            ))}
            {templates.length > 3 ? (
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => setShowAllTemplates((current) => !current)}
              >
                {showAllTemplates ? "收起模板" : `更多模板 (${templates.length - 3})`}
              </ActionButton>
            ) : null}
          </div>
        </div>
      </Card>

      <Card
        title="项目列表"
        subtitle={`共 ${projects.length} 个项目，打开后直接进入流程页。`}
      >
        {projects.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((item) => {
              const startNode =
                item.workflowNodes.find(
                  (node) => node.id === item.workflowStartNodeId
                ) ||
                item.workflowNodes.find((node) => node.enabled !== false) ||
                null;
              return (
                <article
                  key={item.id}
                  className="project-card flex flex-col gap-4 p-5"
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setContextMenu({
                      projectId: item.id,
                      position: {
                        x: event.clientX,
                        y: event.clientY
                      }
                    });
                  }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-slate-950 dark:text-white">
                        {item.name}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {item.templateName} · 更新于 {item.updatedAt}
                      </p>
                    </div>
                    <StatusBadge tone={statusTone(item.status)}>
                      {labelForStatus(item.status)}
                    </StatusBadge>
                  </div>
                  <DefinitionList
                    items={[
                      { label: "起点", value: startNode?.title || "未设置" },
                      { label: "素材", value: item.assets.length },
                      { label: "产出", value: item.outputs.length }
                    ]}
                  />
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {item.nextAction}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <ActionButton
                      size="sm"
                      onClick={() => onOpenProjectWorkflow(item.id)}
                    >
                      打开流程
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      onClick={() => onDuplicateProject(item.id)}
                    >
                      复制
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="ghost"
                      className="text-rose-700 hover:text-rose-800 dark:text-rose-300 dark:hover:text-rose-200"
                      onClick={() => onDeleteProject(item.id)}
                    >
                      删除
                    </ActionButton>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyPanel
            icon="✦"
            title="还没有项目。"
            description="先创建一个项目，再上传素材并从任意节点开始运行。"
            actionLabel="新建第一个项目"
            onAction={() => onCreateProject()}
          />
        )}
      </Card>
      <ContextMenu
        open={Boolean(contextMenu)}
        title={
          contextMenu
            ? projects.find((project) => project.id === contextMenu.projectId)?.name ||
              "项目快捷操作"
            : "项目快捷操作"
        }
        position={contextMenu?.position || null}
        items={contextMenuItems}
        onClose={() => setContextMenu(null)}
      />
    </div>
  );
}
