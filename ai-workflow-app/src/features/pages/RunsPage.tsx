import { cn } from "../../lib/utils";
import type { Project, RunRecord } from "../../lib/dashboard-data";
import {
  ActionButton,
  Card,
  DefinitionList,
  EmptyPanel,
  StatusBadge
} from "../../components/dashboard-primitives";

type Tone = "sky" | "emerald" | "amber" | "rose" | "slate";

export function RunsPage({
  appState,
  selectedRun,
  statusTone,
  labelForStatus,
  getNodeTitle,
  getRunOutput,
  onSelectRun,
  onOpenRunProject,
  onOpenRunNode,
  onOpenRunOutput
}: {
  appState: { data: { runs: RunRecord[] } };
  selectedRun: RunRecord | null;
  statusTone: (status?: string) => Tone;
  labelForStatus: (status?: string) => string;
  getNodeTitle: (project: Project | null, nodeId?: string | null) => string;
  getRunOutput: (
    run: RunRecord,
    nodeId?: string | null
  ) => { id: string; title: string } | null;
  onSelectRun: (runId: string) => void;
  onOpenRunProject: (projectId: string) => void;
  onOpenRunNode: (projectId: string, nodeId: string) => void;
  onOpenRunOutput: (projectId: string, outputId: string) => void;
}) {
  return (
    <div className="animate-tab-in grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="space-y-3">
        {appState.data.runs.map((run) => (
          <article
            key={run.id}
            className={cn(
              "card cursor-default",
              selectedRun?.id === run.id &&
                "ring-2 ring-dashboard-300 dark:ring-dashboard-500/40"
            )}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-lg font-bold text-slate-950 dark:text-white">
                  {run.projectName}
                </div>
                <div className="text-sm text-slate-500 dark:text-slate-400">
                  {run.startedAt}
                </div>
              </div>
              <StatusBadge tone={statusTone(run.status)}>
                {labelForStatus(run.status)}
              </StatusBadge>
            </div>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              {run.summary}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <ActionButton
                size="sm"
                variant="ghost"
                onClick={() => onSelectRun(run.id)}
              >
                查看
              </ActionButton>
              <ActionButton
                size="sm"
                onClick={() => onOpenRunProject(run.projectId)}
              >
                打开项目
              </ActionButton>
              {run.currentNodeId ? (
                <ActionButton
                  size="sm"
                  variant="ghost"
                  onClick={() => onOpenRunNode(run.projectId, run.currentNodeId!)}
                >
                  打开当前节点
                </ActionButton>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {selectedRun ? (
        <Card
          title={selectedRun.projectName}
          subtitle={`${selectedRun.scope} · ${selectedRun.startedAt}${selectedRun.finishedAt ? ` 至 ${selectedRun.finishedAt}` : ""}`}
          actions={
            <StatusBadge tone={statusTone(selectedRun.status)}>
              {labelForStatus(selectedRun.status)}
            </StatusBadge>
          }
        >
          <div className="mb-5 flex flex-wrap gap-3">
            <ActionButton onClick={() => onOpenRunProject(selectedRun.projectId)}>
              打开项目
            </ActionButton>
            {selectedRun.currentNodeId ? (
              <ActionButton
                variant="ghost"
                onClick={() =>
                  onOpenRunNode(selectedRun.projectId, selectedRun.currentNodeId!)
                }
              >
                打开当前节点
              </ActionButton>
            ) : null}
            {(() => {
              const currentOutput = getRunOutput(
                selectedRun,
                selectedRun.currentNodeId
              );
              return currentOutput ? (
                <ActionButton
                  variant="ghost"
                  onClick={() =>
                    onOpenRunOutput(selectedRun.projectId, currentOutput.id)
                  }
                >
                  打开当前产出
                </ActionButton>
              ) : null;
            })()}
          </div>
          <DefinitionList
            items={[
              { label: "运行 ID", value: selectedRun.id },
              {
                label: "当前节点",
                value: getNodeTitle(null, selectedRun.currentNodeId)
              },
              { label: "摘要", value: selectedRun.summary }
            ]}
          />
          <div className="mt-6 space-y-3">
            {selectedRun.steps.map((step, index) => (
              <div
                key={`${step.nodeId}-${index}`}
                className="sub-window flex items-center justify-between gap-4 rounded-[1.55rem] p-4"
              >
                <div>
                  <div className="font-semibold text-slate-950 dark:text-white">
                    {getNodeTitle(null, step.nodeId)}
                  </div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {step.note}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                  <StatusBadge tone={statusTone(step.status)}>
                    {labelForStatus(step.status)}
                  </StatusBadge>
                  <ActionButton
                    size="sm"
                    variant="ghost"
                    onClick={() => onOpenRunNode(selectedRun.projectId, step.nodeId)}
                  >
                    打开节点
                  </ActionButton>
                  {(() => {
                    const output = getRunOutput(selectedRun, step.nodeId);
                    return output ? (
                      <ActionButton
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          onOpenRunOutput(selectedRun.projectId, output.id)
                        }
                      >
                        查看产出
                      </ActionButton>
                    ) : null;
                  })()}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <EmptyPanel title="当前未选择运行记录。" />
      )}
    </div>
  );
}
