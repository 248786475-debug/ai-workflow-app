import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  ActionButton,
  DashboardModal,
  EmptyPanel
} from "../../components/dashboard-primitives";
import type {
  AssetFormModal,
  Project,
  ProjectFormModal,
  TemplateDefinition
} from "../../lib/dashboard-data";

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

export function ProjectFormDialog({
  modal,
  templates,
  editingProject,
  onClose,
  onSubmit
}: {
  modal: ProjectFormModal | null;
  templates: TemplateDefinition[];
  editingProject: Project | null;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const modalKey = modal
    ? `${modal.mode}:${modal.projectId || "new"}:${modal.templateId}`
    : "closed";
  const [draft, setDraft] = useState({
    name: "",
    templateId: "",
    goal: "",
    audience: "",
    channel: "",
    direction: ""
  });

  useEffect(() => {
    if (!modal) {
      return;
    }
    setDraft({
      name: editingProject?.name || "",
      templateId:
        editingProject?.templateId || modal.templateId || templates[0]?.id || "",
      goal: editingProject?.brief.goal || "",
      audience: editingProject?.brief.audience || "",
      channel: editingProject?.brief.channel || "",
      direction: editingProject?.brief.direction || ""
    });
  }, [
    editingProject?.brief.audience,
    editingProject?.brief.channel,
    editingProject?.brief.direction,
    editingProject?.brief.goal,
    editingProject?.name,
    editingProject?.templateId,
    modal,
    modalKey,
    templates
  ]);

  return (
    <DashboardModal
      open={Boolean(modal)}
      title={modal?.mode === "edit" ? "编辑项目" : "新建项目"}
      subtitle="在运行流程之前先整理并保存本地需求。"
      onClose={onClose}
    >
      {modal ? (
        <form
          key={modalKey}
          className="grid gap-4"
          onSubmit={(event) => void onSubmit(event)}
        >
          <div className="workspace-card p-5">
            <div className="card-section-title">第一步 · 基本信息</div>
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              先确定项目名称和起始模板。模板只决定默认节点结构，后续仍然可以删节点、换模型和改流程。
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <FormField label="项目名称">
                <input
                  className="dashboard-input"
                  name="name"
                  value={draft.name}
                  autoFocus
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value
                    }))
                  }
                  required
                />
              </FormField>
              <FormField label="模板">
                <select
                  className="dashboard-input"
                  name="templateId"
                  value={draft.templateId}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      templateId: event.target.value
                    }))
                  }
                >
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </div>

          <div className="workspace-card p-5">
            <div className="card-section-title">第二步 · 需求描述</div>
            <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              这里定义项目要达成什么、给谁看、在哪个渠道发布。后续提示词和分镜会直接引用这些描述。
            </div>
            <div className="mt-4 grid gap-4">
              <FormField label="目标">
                <textarea
                  className="dashboard-textarea"
                  name="goal"
                  value={draft.goal}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      goal: event.target.value
                    }))
                  }
                  required
                />
              </FormField>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField label="受众">
                  <textarea
                    className="dashboard-textarea"
                    name="audience"
                    value={draft.audience}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        audience: event.target.value
                      }))
                    }
                    required
                  />
                </FormField>
                <FormField label="渠道">
                  <input
                    className="dashboard-input"
                    name="channel"
                    value={draft.channel}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        channel: event.target.value
                      }))
                    }
                    required
                  />
                </FormField>
              </div>
            </div>
          </div>

          <details className="workspace-card p-5">
            <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900 dark:text-white">
              高级补充信息
            </summary>
            <div className="mt-4">
              <FormField label="方向">
                <textarea
                  className="dashboard-textarea"
                  name="direction"
                  value={draft.direction}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      direction: event.target.value
                    }))
                  }
                  required
                />
              </FormField>
            </div>
          </details>

          <div className="flex justify-end gap-3">
            <ActionButton type="button" variant="ghost" onClick={onClose}>
              取消
            </ActionButton>
            <ActionButton type="submit">
              {modal.mode === "edit" ? "保存修改" : "创建项目"}
            </ActionButton>
          </div>
        </form>
      ) : null}
    </DashboardModal>
  );
}

export function AssetFormDialog({
  modal,
  onClose,
  onSubmit
}: {
  modal: AssetFormModal | null;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  return (
    <DashboardModal
      open={Boolean(modal)}
      title={modal?.nodeId ? "上传并绑定参考文件" : "新增素材"}
      subtitle={
        modal?.nodeId
          ? "上传后会自动绑定到当前节点；不需要再去素材页单独选择。"
          : "把本地参考文件登记到项目的素材元数据中。"
      }
      onClose={onClose}
    >
      {modal ? (
        <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="素材名称">
              <input
                className="dashboard-input"
                name="name"
                placeholder="香水瓶参考图-02.png"
                required
              />
            </FormField>
            <FormField label="类型">
              <select className="dashboard-input" name="type" defaultValue="IMG">
                <option value="IMG">图片</option>
                <option value="PDF">PDF</option>
                <option value="TXT">文本</option>
                <option value="VID">视频</option>
              </select>
            </FormField>
          </div>
          <FormField label="本地文件">
            <input className="dashboard-input pt-3" type="file" name="file" />
          </FormField>
          <FormField label="说明">
            <textarea
              className="dashboard-textarea"
              name="note"
              placeholder="这个素材会给流程提供什么参考"
              required
            />
          </FormField>
          <div className="flex justify-end gap-3">
            <ActionButton type="button" variant="ghost" onClick={onClose}>
              取消
            </ActionButton>
            <ActionButton type="submit">添加素材</ActionButton>
          </div>
        </form>
      ) : null}
    </DashboardModal>
  );
}

export function TemplateFormDialog({
  open,
  project,
  onClose,
  onSubmit
}: {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  return (
    <DashboardModal
      open={open}
      title="保存模板"
      subtitle="把当前流程结构保存成可复用的本地模板。"
      onClose={onClose}
    >
      {open ? (
        <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="模板名称">
              <input
                className="dashboard-input"
                name="name"
                defaultValue={project ? `${project.name} 模板` : ""}
                required
              />
            </FormField>
            <FormField label="适用场景">
              <input
                className="dashboard-input"
                name="recommendedFor"
                defaultValue={project?.templateName || ""}
                required
              />
            </FormField>
          </div>
          <FormField label="描述">
            <textarea
              className="dashboard-textarea"
              name="description"
              defaultValue={`从 ${project?.name || "当前项目"} 提炼出来的可复用流程模板。`}
              required
            />
          </FormField>
          <div className="flex justify-end gap-3">
            <ActionButton type="button" variant="ghost" onClick={onClose}>
              取消
            </ActionButton>
            <ActionButton type="submit">保存模板</ActionButton>
          </div>
        </form>
      ) : null}
    </DashboardModal>
  );
}

export type BrowserTargetEditorState = {
  id: string;
  json: string;
  mode: "create" | "edit" | "duplicate";
  sourceTargetId: string | null;
};

export function BrowserTargetEditorDialog({
  open,
  editor,
  loading,
  error,
  onClose,
  onSubmit,
  onChange
}: {
  open: boolean;
  editor: BrowserTargetEditorState | null;
  loading: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  onChange: (updater: (current: BrowserTargetEditorState) => BrowserTargetEditorState) => void;
}) {
  return (
    <DashboardModal
      open={open}
      title={
        editor?.mode === "edit"
          ? "编辑浏览器目标"
          : editor?.mode === "duplicate"
            ? "复制浏览器目标"
            : "新增浏览器目标"
      }
      subtitle="通过内置 JSON 编辑器维护不同网页工具的 Playwright 预设。"
      width="max-w-5xl"
      onClose={onClose}
    >
      {open ? (
        loading && !editor ? (
          <div className="sub-window rounded-[1.55rem] p-6 text-sm text-slate-600 dark:text-slate-300">
            正在加载浏览器目标配置...
          </div>
        ) : editor ? (
          <form className="grid gap-4" onSubmit={(event) => void onSubmit(event)}>
            <div className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]">
              <FormField label="目标 ID">
                <input
                  className="dashboard-input"
                  name="targetId"
                  value={editor.id}
                  disabled={editor.mode === "edit"}
                  onChange={(event) =>
                    onChange((current) => ({ ...current, id: event.target.value }))
                  }
                />
              </FormField>
              <div className="sub-window rounded-[1.55rem] p-4 text-sm text-slate-600 dark:text-slate-300">
                {editor.mode === "edit"
                  ? "编辑模式下不允许修改目标 ID，避免项目引用失效。"
                  : "建议用短横线形式命名，例如 seedance-2、nano-banana-pro。"}
              </div>
            </div>
            <FormField label="目标配置 JSON">
              <textarea
                className="dashboard-textarea min-h-[520px] font-mono text-[13px]"
                name="config"
                value={editor.json}
                onChange={(event) =>
                  onChange((current) => ({ ...current, json: event.target.value }))
                }
              />
            </FormField>
            {error ? (
              <div className="rounded-[1.4rem] border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                {error}
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <div className="text-sm text-slate-500 dark:text-slate-400">
                保存后会直接写入 <code>config/browser-targets/&lt;id&gt;.json</code>。
              </div>
              <div className="flex gap-3">
                <ActionButton type="button" variant="ghost" onClick={onClose}>
                  取消
                </ActionButton>
                <ActionButton type="submit" loading={loading}>
                  {editor.mode === "edit" ? "保存修改" : "创建目标"}
                </ActionButton>
              </div>
            </div>
          </form>
        ) : (
          <EmptyPanel title="当前没有可编辑的浏览器目标。" />
        )
      ) : null}
    </DashboardModal>
  );
}

export function ApprovalDialog({
  open,
  draft,
  onClose,
  onApprove,
  onReject
}: {
  open: boolean;
  draft: string;
  onClose: () => void;
  onApprove: (content: string) => void;
  onReject: () => void;
}) {
  return (
    <DashboardModal
      open={open}
      title="需要审核"
      subtitle="可以编辑合并后的提示词包，然后选择通过或退回当前草稿。"
      width="max-w-4xl"
      onClose={onClose}
    >
      {open ? (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            onApprove(String(formData.get("content") || "").trim());
          }}
        >
          <FormField label="审核用提示词包">
            <textarea
              className="dashboard-textarea min-h-[360px]"
              name="content"
              defaultValue={draft}
            />
          </FormField>
          <div className="flex justify-end gap-3">
            <ActionButton type="button" variant="ghost" onClick={onReject}>
              退回
            </ActionButton>
            <ActionButton type="submit">通过并继续</ActionButton>
          </div>
        </form>
      ) : null}
    </DashboardModal>
  );
}
