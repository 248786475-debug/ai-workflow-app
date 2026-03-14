import { Card, EmptyPanel, StatusBadge } from "../../components/dashboard-primitives";
import type { ProjectLog } from "../../lib/dashboard-data";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function WorkflowRecentLogsPanel({
  recentLogs,
  statusTone,
  labelForLevel,
  onOpenLogsPage
}: {
  recentLogs: ProjectLog[];
  statusTone: (status?: string) => Tone;
  labelForLevel: (level: string) => string;
  onOpenLogsPage: () => void;
}) {
  return (
    <Card title="最近日志" subtitle="只保留当前项目的最新记录，便于边调边看。">
      <div className="space-y-3">
        {recentLogs.length ? (
          recentLogs.map((log) => (
            <div key={log.id} className="sub-window rounded-[1.45rem] p-4">
              <div className="flex items-center gap-3">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                  {log.time.split(" ")[1] || log.time}
                </div>
                <StatusBadge
                  tone={statusTone(
                    log.level === "warn"
                      ? "warning"
                      : log.level === "error"
                        ? "failed"
                        : "healthy"
                  )}
                >
                  {labelForLevel(log.level)}
                </StatusBadge>
              </div>
              <div className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
                {log.message}
              </div>
            </div>
          ))
        ) : (
          <EmptyPanel
            icon="≡"
            title="这个项目还没有新的运行日志。"
            description="先运行一个节点，或者切到完整日志页查看更多执行记录。"
            actionLabel="打开完整日志"
            onAction={onOpenLogsPage}
          />
        )}
      </div>
    </Card>
  );
}
