import type { ReactNode } from "react";
import {
  ActionButton,
  Card,
  DefinitionList,
  EmptyPanel,
  SectionPill,
  StatusBadge
} from "../../components/dashboard-primitives";
import type { OutputArtifact, Project } from "../../lib/dashboard-data";
import { cn } from "../../lib/utils";

export function OutputsPage({
  project,
  outputFilter,
  visibleOutputs,
  selectedOutput,
  compareOutput,
  renderOutputPreview,
  outputTypeLabel,
  getNodeTitle,
  onChangeFilter,
  onRunFromStart,
  onSelectOutput,
  onToggleCompare,
  onOpenOutputNode,
  onMarkPreferred,
  onRerunSourceNode
}: {
  project: Project | null;
  outputFilter: "all" | "text" | "image" | "video" | "file";
  visibleOutputs: OutputArtifact[];
  selectedOutput: OutputArtifact | null;
  compareOutput: OutputArtifact | null;
  renderOutputPreview: (output: OutputArtifact) => ReactNode;
  outputTypeLabel: (type: OutputArtifact["type"]) => string;
  getNodeTitle: (project: Project | null, nodeId?: string | null) => string;
  onChangeFilter: (filter: "all" | "text" | "image" | "video" | "file") => void;
  onRunFromStart: () => void;
  onSelectOutput: (outputId: string) => void;
  onToggleCompare: (outputId: string) => void;
  onOpenOutputNode: (nodeId: string) => void;
  onMarkPreferred: (outputId: string) => void;
  onRerunSourceNode: (nodeId: string) => void;
}) {
  if (!project) {
    return <EmptyPanel title="当前未选择项目。" />;
  }

  return (
    <div className="animate-tab-in space-y-6">
      <Card
        title="产出审查"
        subtitle="按工作流链路查看生成的文本、视频和导出包结果。"
        actions={
          <>
            <div className="flex flex-wrap gap-2">
              {(["all", "text", "image", "video", "file"] as const).map((filter) => (
                <SectionPill
                  key={filter}
                  active={outputFilter === filter}
                  onClick={() => onChangeFilter(filter)}
                >
                  {{ all: "全部", text: "文本", image: "图片", video: "视频", file: "文件" }[filter]}
                </SectionPill>
              ))}
            </div>
            <ActionButton onClick={onRunFromStart}>从起点重新运行</ActionButton>
          </>
        }
      >
        <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
          <div className="space-y-3">
            {visibleOutputs.length ? (
              visibleOutputs.map((output) => (
                <article
                  key={output.id}
                  className={cn(
                    "sub-window rounded-[1.7rem] p-4",
                    selectedOutput?.id === output.id &&
                      "ring-2 ring-dashboard-300 dark:ring-dashboard-500/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-semibold text-slate-950 dark:text-white">
                        {output.title}
                      </div>
                      <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {output.run} · {outputTypeLabel(output.type)}
                      </div>
                    </div>
                    {output.preferred ? <StatusBadge tone="emerald">首选</StatusBadge> : null}
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    {output.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <ActionButton size="sm" variant="ghost" onClick={() => onSelectOutput(output.id)}>
                      打开
                    </ActionButton>
                    <ActionButton size="sm" variant="ghost" onClick={() => onToggleCompare(output.id)}>
                      {compareOutput?.id === output.id ? "取消对比" : "对比"}
                    </ActionButton>
                  </div>
                </article>
              ))
            ) : (
              <EmptyPanel
                icon="◍"
                title="当前筛选条件下没有匹配的产出。"
                description="先从起点重新运行，或者切换筛选条件查看别的文本、图片、视频和文件结果。"
                actionLabel="从起点重新运行"
                onAction={onRunFromStart}
              />
            )}
          </div>

          <div className="space-y-6">
            {selectedOutput ? (
              <>
                <Card
                  title={selectedOutput.title}
                  subtitle={`${selectedOutput.provider} · ${selectedOutput.model} · ${selectedOutput.createdAt}`}
                  actions={
                    <>
                      <ActionButton
                        variant="ghost"
                        onClick={() => onOpenOutputNode(selectedOutput.node)}
                      >
                        打开节点
                      </ActionButton>
                      <ActionButton
                        variant="ghost"
                        onClick={() => onMarkPreferred(selectedOutput.id)}
                      >
                        设为首选
                      </ActionButton>
                      {selectedOutput.publicUrl ? (
                        <a
                          className="btn-flat btn-flat-ghost inline-flex h-11 items-center justify-center rounded-2xl border px-5 text-sm font-semibold"
                          href={selectedOutput.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          打开文件
                        </a>
                      ) : null}
                      <ActionButton
                        variant="emerald"
                        onClick={() => onRerunSourceNode(selectedOutput.node)}
                      >
                        重跑来源节点
                      </ActionButton>
                    </>
                  }
                >
                  {compareOutput && compareOutput.id !== selectedOutput.id ? (
                    <div className="grid gap-4 lg:grid-cols-2">
                      {[selectedOutput, compareOutput].map((output, index) => (
                        <div key={output.id} className="sub-window rounded-[1.75rem] p-4">
                          <div className="mb-4 flex items-center justify-between gap-3">
                            <div className="font-semibold text-slate-950 dark:text-white">
                              {output.title}
                            </div>
                            {index === 0 ? (
                              <StatusBadge tone="slate">当前版本</StatusBadge>
                            ) : (
                              <ActionButton
                                size="sm"
                                variant="ghost"
                                onClick={() => onToggleCompare(output.id)}
                              >
                                清除
                              </ActionButton>
                            )}
                          </div>
                          {renderOutputPreview(output)}
                        </div>
                      ))}
                    </div>
                  ) : (
                    renderOutputPreview(selectedOutput)
                  )}
                </Card>

                <div className="grid gap-6 xl:grid-cols-2">
                  <Card title="元数据" subtitle="每个产出都和它的运行记录及来源节点保持绑定。">
                    <DefinitionList
                      items={[
                        { label: "节点", value: getNodeTitle(project, selectedOutput.node) },
                        { label: "运行", value: selectedOutput.run },
                        { label: "供应商", value: selectedOutput.provider },
                        { label: "模型", value: selectedOutput.model },
                        { label: "创建时间", value: selectedOutput.createdAt },
                        { label: "存储路径", value: selectedOutput.storedPath || "未落盘" }
                      ]}
                    />
                  </Card>
                  <Card title="审查操作" subtitle="本地筛选、置顶和对比辅助工具。">
                    <div className="flex flex-wrap gap-3">
                      <ActionButton variant="ghost" onClick={() => onToggleCompare(selectedOutput.id)}>
                        {compareOutput?.id === selectedOutput.id ? "停止对比" : "对比这个产出"}
                      </ActionButton>
                      <ActionButton variant="ghost" onClick={() => onMarkPreferred(selectedOutput.id)}>
                        设为首选
                      </ActionButton>
                    </div>
                    <p className="mt-5 text-sm text-slate-600 dark:text-slate-300">
                      {selectedOutput.summary}
                    </p>
                  </Card>
                </div>
              </>
            ) : (
              <EmptyPanel title="当前未选择产出。" />
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
