import type { WorkflowNode } from "../../lib/dashboard-data";

export type WorkflowStatusFilter =
  | "all"
  | "idle"
  | "running"
  | "pending"
  | "blocked"
  | "manual"
  | "complete"
  | "disabled";

export type WorkflowConnectorFilter =
  | "all"
  | "openai"
  | "gemini"
  | "browser"
  | "image"
  | "manual"
  | "workspace";

export type WorkflowFilterState = {
  query: string;
  status: WorkflowStatusFilter;
  connector: WorkflowConnectorFilter;
};

export type WorkflowFilterChip = {
  id: "query" | "status" | "connector";
  label: string;
};

export const DEFAULT_WORKFLOW_FILTERS: WorkflowFilterState = {
  query: "",
  status: "all",
  connector: "all"
};

export function applyWorkflowNodeFilters(
  nodes: WorkflowNode[],
  filters: WorkflowFilterState,
  matchesSearch: (node: WorkflowNode, searchTerm: string) => boolean
) {
  return nodes.filter((node) => {
    const matchesQuery = matchesSearch(node, filters.query);
    const matchesStatus =
      filters.status === "all"
        ? true
        : filters.status === "disabled"
          ? node.enabled === false
          : node.enabled !== false && node.status === filters.status;
    const matchesConnector =
      filters.connector === "all"
        ? true
        : node.connectorId === filters.connector;

    return matchesQuery && matchesStatus && matchesConnector;
  });
}

export function buildWorkflowFilterChips(
  filters: WorkflowFilterState
): WorkflowFilterChip[] {
  const chips: WorkflowFilterChip[] = [];

  if (filters.query.trim()) {
    chips.push({
      id: "query",
      label: `关键词：${filters.query.trim()}`
    });
  }

  if (filters.status !== "all") {
    chips.push({
      id: "status",
      label: `状态：${labelForWorkflowStatusFilter(filters.status)}`
    });
  }

  if (filters.connector !== "all") {
    chips.push({
      id: "connector",
      label: `连接器：${labelForWorkflowConnectorFilter(filters.connector)}`
    });
  }

  return chips;
}

export function labelForWorkflowStatusFilter(value: WorkflowStatusFilter) {
  return {
    all: "全部状态",
    idle: "未开始",
    running: "运行中",
    pending: "待审核",
    blocked: "阻塞",
    manual: "待手动",
    complete: "已完成",
    disabled: "已停用"
  }[value];
}

export function labelForWorkflowConnectorFilter(value: WorkflowConnectorFilter) {
  return {
    all: "全部连接器",
    openai: "OpenAI",
    gemini: "Gemini",
    browser: "浏览器自动化",
    image: "图片生成",
    manual: "人工审核",
    workspace: "本地工作区"
  }[value];
}
