import { ActionButton, StatusBadge } from "../../components/dashboard-primitives";
import type { Project } from "../../lib/dashboard-data";

export function WorkflowExecutionRail({
  paused,
  runId,
  runningNodeId,
  completed,
  total,
  percentage,
  project,
  onPauseExecution,
  onResumeExecution,
  onCancelExecution
}: {
  paused: boolean;
  runId: string | null;
  runningNodeId: string | null;
  completed: number;
  total: number;
  percentage: number;
  project: Project;
  onPauseExecution: () => void;
  onResumeExecution: () => void;
  onCancelExecution: () => void;
}) {
  return (
    <section className="execution-rail">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={paused ? "amber" : "sky"}>
              {paused ? "已暂停" : "运行中"}
            </StatusBadge>
            {runningNodeId ? (
              <StatusBadge tone="slate">
                当前节点：
                {project.workflowNodes.find((node) => node.id === runningNodeId)
                  ?.title || runningNodeId}
              </StatusBadge>
            ) : null}
          </div>
          <div className="text-lg font-bold text-slate-950 dark:text-white">
            当前运行 {completed}/{total}
          </div>
          <div className="inline-hint">
            运行 ID：{runId}
            {paused
              ? "，流程已暂停，可继续或取消。"
              : "，流程正在执行中，可随时暂停或取消。"}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {paused ? (
            <ActionButton size="sm" onClick={onResumeExecution}>
              继续执行
            </ActionButton>
          ) : (
            <ActionButton size="sm" variant="ghost" onClick={onPauseExecution}>
              暂停执行
            </ActionButton>
          )}
          <ActionButton size="sm" variant="ghost" onClick={onCancelExecution}>
            取消运行
          </ActionButton>
        </div>
      </div>
      <div className="mt-4 execution-rail-track">
        <div
          className="execution-rail-bar"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </section>
  );
}
