import { useEffect, useMemo, useState } from "react";
import {
  SearchableSelect,
  SectionPill
} from "../../components/dashboard-primitives";
import type { BrowserTarget, ModelCatalogItem } from "../../services/api";
import type { SearchableModelOption } from "./WorkflowNodeCard";
import type { WorkflowNode } from "../../lib/dashboard-data";

export function WorkflowNodePrimaryPanels({
  node,
  nodeConnectorOptions,
  nodeModelOptions,
  nodeSearchableModelOptions,
  nodeModelSelectionValue,
  nodeTargetOptions,
  nodeBrowserTargetId,
  nodeBrowserTarget,
  nodeAssetCount,
  promptText,
  outputText,
  isSelected,
  onSelectNode,
  onConnectorChange,
  onBrowserTargetChange,
  onCatalogModelChange,
  onManualModelChange
}: {
  node: WorkflowNode;
  nodeConnectorOptions: Array<{ id: string; label: string }>;
  nodeModelOptions: ModelCatalogItem[];
  nodeSearchableModelOptions: SearchableModelOption[];
  nodeModelSelectionValue: string;
  nodeTargetOptions: BrowserTarget[];
  nodeBrowserTargetId: string;
  nodeBrowserTarget: BrowserTarget | null;
  nodeAssetCount: number;
  promptText: string;
  outputText: string;
  isSelected: boolean;
  onSelectNode: () => void;
  onConnectorChange: (connectorId: string) => void;
  onBrowserTargetChange: (targetId: string) => void;
  onCatalogModelChange: (value: string) => void;
  onManualModelChange: (value: string) => void;
}) {
  const [showFullPrompt, setShowFullPrompt] = useState(false);
  const [showFullOutput, setShowFullOutput] = useState(false);
  const requirementText = useMemo(() => {
    const value = String(promptText || "").trim();
    return value || "这里会显示当前节点的详细需求输入和提示词要求。";
  }, [promptText]);
  const resultText = useMemo(() => {
    const value = String(outputText || "").trim();
    return value || "运行后这里会显示当前节点的最新结果。";
  }, [outputText]);
  const canExpandPrompt =
    Boolean(promptText.trim()) &&
    (requirementText.length > 180 || requirementText.includes("\n"));
  const canExpandOutput =
    Boolean(outputText.trim()) &&
    (resultText.length > 220 || resultText.includes("\n"));
  const collapsedPromptText = useMemo(() => {
    if (!canExpandPrompt) {
      return requirementText;
    }
    return `${requirementText.slice(0, 180).trim()}...`;
  }, [canExpandPrompt, requirementText]);
  const collapsedOutputText = useMemo(() => {
    if (!canExpandOutput) {
      return resultText;
    }
    return `${resultText.slice(0, 220).trim()}...`;
  }, [canExpandOutput, resultText]);

  useEffect(() => {
    setShowFullPrompt(false);
    setShowFullOutput(false);
  }, [node.id, promptText, outputText]);

  return (
    <div className="mt-4 node-primary-grid">
      <div className="workspace-card p-4">
        <div className="card-section-title">运行配置</div>
        <div className="mt-3 grid gap-3 xl:grid-cols-[220px_minmax(0,1fr)]">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              连接器
            </div>
            {nodeConnectorOptions.length > 1 ? (
              <select
                className="dashboard-input"
                value={node.connectorId || nodeConnectorOptions[0]?.id || ""}
                onChange={(event) => onConnectorChange(event.target.value)}
              >
                {nodeConnectorOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : (
              <div className="sub-window rounded-[1.3rem] px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                {node.provider}
              </div>
            )}
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              {node.connectorId === "browser" ? "执行目标" : "模型选择"}
            </div>
            {node.connectorId === "browser" ? (
              <select
                className="dashboard-input"
                value={nodeBrowserTargetId || ""}
                onChange={(event) => onBrowserTargetChange(event.target.value)}
              >
                {nodeTargetOptions.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.name}
                  </option>
                ))}
              </select>
            ) : node.connectorId === "workspace" ||
              node.connectorId === "manual" ? (
              <div className="sub-window rounded-[1.3rem] px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                {node.model}
              </div>
            ) : nodeModelOptions.length ? (
              <SearchableSelect
                value={nodeModelSelectionValue}
                options={nodeSearchableModelOptions}
                placeholder="搜索模型 ID / 分类"
                onChange={onCatalogModelChange}
              />
            ) : (
              <input
                className="dashboard-input"
                value={node.model}
                onChange={(event) => onManualModelChange(event.target.value)}
                placeholder="输入模型 ID"
              />
            )}
          </div>
        </div>
      </div>

      <div className="workspace-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="card-section-title">当前内容</div>
          <div className="flex flex-wrap items-center gap-2">
            {canExpandPrompt ? (
              <SectionPill
                active={showFullPrompt}
                onClick={() => setShowFullPrompt((current) => !current)}
              >
                {showFullPrompt ? "收起需求" : "展开需求"}
              </SectionPill>
            ) : null}
            {canExpandOutput ? (
              <SectionPill
                active={showFullOutput}
                onClick={() => setShowFullOutput((current) => !current)}
              >
                {showFullOutput ? "收起结果" : "展开结果"}
              </SectionPill>
            ) : null}
            <SectionPill active={isSelected} onClick={onSelectNode}>
              {isSelected ? "正在查看" : "切换到这里"}
            </SectionPill>
          </div>
        </div>
        <div className="mt-3 space-y-3">
          <div className="sub-window rounded-[1.3rem] px-4 py-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              需求输入 / 提示词要求
            </div>
            <div className="whitespace-pre-wrap break-words">
              {showFullPrompt ? requirementText : collapsedPromptText}
            </div>
          </div>
          <div className="sub-window rounded-[1.3rem] px-4 py-3 text-sm leading-6 text-slate-700 dark:text-slate-300">
            <div className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              当前结果 / 下游输入
            </div>
            <div className="whitespace-pre-wrap break-words">
              {showFullOutput ? resultText : collapsedOutputText}
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <SectionPill>
            {node.connectorId === "browser" && nodeBrowserTarget
              ? nodeBrowserTarget.name
              : node.model}
          </SectionPill>
          <SectionPill>
            {nodeAssetCount
              ? `已绑 ${nodeAssetCount} 个参考文件`
              : "默认使用项目素材"}
          </SectionPill>
          {node.connectorId && node.connectorId !== "browser" ? (
            <SectionPill>{node.provider}</SectionPill>
          ) : null}
        </div>
      </div>
    </div>
  );
}
