import type { TemplateDefinition } from "../../lib/dashboard-data";
import {
  ActionButton,
  Card,
  StatusBadge
} from "../../components/dashboard-primitives";

export function TemplatesPage({
  templates,
  onCreateProjectFromTemplate
}: {
  templates: TemplateDefinition[];
  onCreateProjectFromTemplate: (templateId: string) => void;
}) {
  return (
    <div className="animate-tab-in grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {templates.map((template) => (
        <Card
          key={template.id}
          title={template.name}
          subtitle={template.recommendedFor}
          actions={<StatusBadge tone="slate">{template.stages.length} 步</StatusBadge>}
        >
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {template.description}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {template.stages.map((stage) => (
              <span
                key={stage}
                className="rounded-full border border-slate-200 bg-white/75 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-white/10 dark:bg-slate-950/40 dark:text-slate-200"
              >
                {stage}
              </span>
            ))}
          </div>
          <div className="mt-6">
            <ActionButton
              className="w-full"
              onClick={() => onCreateProjectFromTemplate(template.id)}
            >
              使用模板
            </ActionButton>
          </div>
        </Card>
      ))}
    </div>
  );
}
