import type { Project, WorkflowNode } from "../../lib/dashboard-data";

export type WorkflowGroupDefinition = {
  id: string;
  title: string;
  description: string;
  colorClassName: string;
  nodeIds: string[];
};

export const WORKFLOW_GROUPS: WorkflowGroupDefinition[] = [
  {
    id: "inputs",
    title: "输入与参考",
    description: "标准化需求，并生成前期参考提示词与参考图。",
    colorClassName: "workflow-group-theme-sky",
    nodeIds: [
      "project_input",
      "reference_prompt_generation",
      "reference_image_generation"
    ]
  },
  {
    id: "storyboard",
    title: "脚本与分镜",
    description: "产出镜头结构，并进一步生成关键分镜图。",
    colorClassName: "workflow-group-theme-emerald",
    nodeIds: ["script_storyboard_generation", "storyboard_image_generation"]
  },
  {
    id: "prompting",
    title: "提示词整合",
    description: "整理视频提示词并进入人工审核。",
    colorClassName: "workflow-group-theme-amber",
    nodeIds: ["video_prompt_generation", "review_and_edit"]
  },
  {
    id: "delivery",
    title: "生成与导出",
    description: "提交视频生成并沉淀最终导出包。",
    colorClassName: "workflow-group-theme-rose",
    nodeIds: ["video_generation", "export_bundle"]
  }
];

export function getWorkflowGroupIdForNode(nodeId: string) {
  return (
    WORKFLOW_GROUPS.find((group) => group.nodeIds.includes(nodeId))?.id || "ungrouped"
  );
}

export function getWorkflowGroupForNode(nodeId: string) {
  return WORKFLOW_GROUPS.find((group) => group.nodeIds.includes(nodeId)) || null;
}

export function buildWorkflowGroups(project: Project) {
  const nodeMap = new Map(project.workflowNodes.map((node) => [node.id, node]));
  const consumed = new Set<string>();
  const groups = WORKFLOW_GROUPS.map((group) => {
    const nodes = group.nodeIds
      .map((nodeId) => nodeMap.get(nodeId))
      .filter((node): node is WorkflowNode => Boolean(node));
    nodes.forEach((node) => consumed.add(node.id));
    return {
      ...group,
      nodes
    };
  }).filter((group) => group.nodes.length);

  const ungroupedNodes = project.workflowNodes.filter(
    (node) => !consumed.has(node.id)
  );

  if (ungroupedNodes.length) {
    groups.push({
      id: "ungrouped",
      title: "未分组节点",
      description: "暂未归类的补充节点。",
      colorClassName: "workflow-group-theme-slate",
      nodeIds: ungroupedNodes.map((node) => node.id),
      nodes: ungroupedNodes
    });
  }

  return groups;
}

export function matchesWorkflowNodeSearch(
  node: WorkflowNode,
  searchTerm: string
) {
  const normalizedTerm = searchTerm.trim().toLowerCase();
  if (!normalizedTerm) {
    return true;
  }

  const haystack = [
    node.title,
    node.type,
    node.provider,
    node.model,
    node.summary,
    node.prompt,
    node.output
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalizedTerm);
}
