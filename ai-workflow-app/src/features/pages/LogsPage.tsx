import type { Project, ProjectLog } from "../../lib/dashboard-data";
import {
  Card,
  EmptyPanel,
  SectionPill,
  StatusBadge
} from "../../components/dashboard-primitives";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function LogsPage({
  project,
  logFilter,
  visibleLogs,
  statusTone,
  labelForLevel,
  onChangeFilter
}: {
  project: Project | null;
  logFilter: "all" | "info" | "warn";
  visibleLogs: ProjectLog[];
  statusTone: (status?: string) => Tone;
  labelForLevel: (level: string) => string;
  onChangeFilter: (filter: "all" | "info" | "warn") => void;
}) {
  if (!project) {
    return <EmptyPanel title="当前未选择项目。" />;
  }

  return (
    <div className="animate-tab-in">
      <Card
        title="项目日志"
        subtitle="记录当前项目的操作轨迹和运行情况。"
        actions={
          <div className="flex flex-wrap gap-2">
            {(["all", "info", "warn"] as const).map((filter) => (
              <SectionPill
                key={filter}
                active={logFilter === filter}
                onClick={() => onChangeFilter(filter)}
              >
                {filter === "all" ? "全部" : labelForLevel(filter)}
              </SectionPill>
            ))}
          </div>
        }
      >
        <div className="space-y-3">
          {visibleLogs.length ? (
            visibleLogs.map((log) => (
              <div
                key={log.id}
                className="sub-window flex items-center gap-3 rounded-[1.55rem] p-4"
              >
                <div className="min-w-36 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {log.time}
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
                <div className="text-sm text-slate-700 dark:text-slate-300">
                  {log.message}
                </div>
              </div>
            ))
          ) : (
            <EmptyPanel
              icon="≡"
              title="当前筛选条件下没有匹配日志。"
              description="可以切换筛选条件，或者先回流程页运行一次节点，再回来查看最新日志。"
            />
          )}
        </div>
      </Card>
    </div>
  );
}
