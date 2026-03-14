import {
  addActivity,
  addLog,
  createProjectFromTemplate,
  deepClone,
  defaultBrowserTargetForTemplate,
  ensureProjectShape,
  formatDateTime,
  getProjectById,
  getTemplateById,
  type Brief,
  type PersistedState,
  type ProjectFormModal
} from "../../lib/dashboard-data";

export type ProjectFormPayload = {
  name: string;
  templateId: string;
  brief: Brief;
};

export function openCreateProjectModal(
  draft: PersistedState,
  templateId?: string
) {
  draft.ui.modal = {
    type: "project-form",
    mode: "create",
    projectId: null,
    templateId:
      templateId || draft.data.templates[0]?.id || "tpl-video-launch"
  };
}

export function openProjectWorkflowPage(
  draft: PersistedState,
  projectId: string
) {
  const projectDraft = getProjectById(draft, projectId);
  draft.ui.currentProjectId = projectId;
  draft.ui.page = "workflow";
  draft.ui.selectedNodeId =
    projectDraft?.workflowStartNodeId || projectDraft?.workflowNodes[0]?.id ||
    null;
}

export function duplicateProjectInState(
  draft: PersistedState,
  projectId: string
) {
  const projectDraft = getProjectById(draft, projectId);
  if (!projectDraft) {
    return null;
  }

  const copy = ensureProjectShape(deepClone(projectDraft));
  copy.id = `proj-${Math.random().toString(36).slice(2, 8)}`;
  copy.name = `${projectDraft.name}（副本）`;
  copy.createdAt = formatDateTime();
  copy.updatedAt = formatDateTime();
  copy.logs.unshift({
    id: `log-${Math.random().toString(36).slice(2, 8)}`,
    time: formatDateTime(),
    level: "info",
    message: "项目已在本地完成复制。"
  });

  draft.data.projects.unshift(copy);
  draft.ui.currentProjectId = copy.id;
  draft.ui.page = "workflow";
  draft.ui.selectedNodeId =
    copy.workflowStartNodeId || copy.workflowNodes[0]?.id || null;
  return copy;
}

export function applyProjectFormToState(
  draft: PersistedState,
  modal: ProjectFormModal | null,
  payload: ProjectFormPayload
) {
  if (modal?.mode === "edit") {
    const projectDraft = getProjectById(
      draft,
      modal.projectId || draft.ui.currentProjectId
    );
    const template = getTemplateById(draft, payload.templateId);
    if (!projectDraft) {
      return null;
    }

    projectDraft.name = payload.name;
    const templateChanged = projectDraft.templateId !== payload.templateId;
    projectDraft.templateId = payload.templateId;
    projectDraft.templateName = template?.name || projectDraft.templateName;
    if (templateChanged) {
      projectDraft.browserTargetId =
        payload.templateId === "tpl-prompt-stack"
          ? "nano-banana-pro"
          : draft.data.settings.defaultBrowserTargetId ||
            defaultBrowserTargetForTemplate(payload.templateId);
    }
    projectDraft.brief = payload.brief;
    projectDraft.updatedAt = formatDateTime();
    addLog(projectDraft, "info", "项目需求已在本地更新。");
    addActivity(projectDraft, "项目已更新", "需求内容和模板设置已修改。");
    draft.ui.modal = null;
    return { mode: "edit" as const, projectId: projectDraft.id };
  }

  const newProject = createProjectFromTemplate(draft, payload);
  draft.data.projects.unshift(newProject);
  draft.ui.currentProjectId = newProject.id;
  draft.ui.page = "workflow";
  draft.ui.selectedNodeId =
    newProject.workflowStartNodeId || newProject.workflowNodes[0]?.id || null;
  draft.ui.selectedOutputId = null;
  draft.ui.modal = null;
  return { mode: "create" as const, projectId: newProject.id };
}

export function deleteProjectFromState(
  draft: PersistedState,
  projectId: string
) {
  draft.data.projects = draft.data.projects.filter(
    (item) => item.id !== projectId
  );
  draft.data.runs = draft.data.runs.filter((item) => item.projectId !== projectId);

  if (draft.ui.currentProjectId === projectId) {
    const fallbackProject = draft.data.projects[0] || null;
    draft.ui.currentProjectId = fallbackProject?.id || null;
    draft.ui.page = "projects";
    draft.ui.selectedNodeId =
      fallbackProject?.workflowStartNodeId ||
      fallbackProject?.workflowNodes[0]?.id ||
      null;
    draft.ui.selectedOutputId = null;
    draft.ui.compareOutputId = null;
    draft.ui.selectedRunId = null;
  }
}
