import { useEffect, useState, type ReactNode } from "react";
import {
  ActionButton,
  StatusBadge
} from "../../components/dashboard-primitives";

function FormField({
  label,
  children
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2">
      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        {label}
      </span>
      {children}
    </label>
  );
}

export function WorkflowNodeManualCompletionSection({
  summary,
  output,
  onSubmit
}: {
  summary: string;
  output: string;
  onSubmit: (payload: {
    summary: string;
    output: string;
    file?: File | null;
  }) => void | Promise<void>;
}) {
  const [manualSummary, setManualSummary] = useState("");
  const [manualOutput, setManualOutput] = useState("");
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [manualSubmitting, setManualSubmitting] = useState(false);

  useEffect(() => {
    setManualSummary(summary || "");
    setManualOutput(output || "");
    setManualFile(null);
  }, [output, summary]);

  return (
    <div className="workspace-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base font-bold text-slate-950 dark:text-white">
            手动结果回填
          </div>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            当你已经在外部网页端生成完成时，把说明或结果文件回填到这里，系统会把当前节点标记完成并继续后续流程。
          </div>
        </div>
        <StatusBadge tone="amber">等待手动完成</StatusBadge>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <FormField label="回填摘要">
          <textarea
            className="dashboard-textarea"
            value={manualSummary}
            onChange={(event) => setManualSummary(event.target.value)}
            placeholder="例如：已在即梦网页端完成生成，并下载最终视频。"
          />
        </FormField>
        <FormField label="回填结果说明">
          <textarea
            className="dashboard-textarea"
            value={manualOutput}
            onChange={(event) => setManualOutput(event.target.value)}
            placeholder="可以粘贴外部工具返回的文案、补充说明，或保留下载路径备注。"
          />
        </FormField>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <FormField label="结果文件（可选）">
          <input
            className="dashboard-input"
            type="file"
            onChange={(event) => setManualFile(event.target.files?.[0] || null)}
          />
        </FormField>
        <ActionButton
          disabled={manualSubmitting}
          onClick={async () => {
            if (!manualSummary.trim() && !manualOutput.trim() && !manualFile) {
              return;
            }
            setManualSubmitting(true);
            try {
              await onSubmit({
                summary: manualSummary,
                output: manualOutput,
                file: manualFile
              });
              setManualFile(null);
            } finally {
              setManualSubmitting(false);
            }
          }}
        >
          {manualSubmitting ? "正在回填..." : "回填结果并继续"}
        </ActionButton>
      </div>
    </div>
  );
}
