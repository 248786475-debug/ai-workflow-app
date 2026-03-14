import {
  createOutputArtifact,
  formatDateTime,
  markOutputPreferred,
  type Project
} from "../../lib/dashboard-data";

const EDITABLE_NODE_IDS = new Set([
  "project_input",
  "reference_prompt_generation",
  "script_storyboard_generation",
  "video_prompt_generation",
  "review_and_edit"
]);

function buildEnabledGraph(project: Project) {
  const enabledNodeIds = new Set(
    project.workflowNodes
      .filter((node) => node.enabled !== false)
      .map((node) => node.id)
  );
  const outgoing = new Map<string, string[]>();

  project.workflowEdges.forEach((edge) => {
    if (!enabledNodeIds.has(edge.source) || !enabledNodeIds.has(edge.target)) {
      return;
    }
    const siblings = outgoing.get(edge.source) || [];
    siblings.push(edge.target);
    outgoing.set(edge.source, siblings);
  });

  return {
    enabledNodeIds,
    outgoing
  };
}

function collectReachableNodeIds(project: Project, startNodeId: string) {
  const { enabledNodeIds, outgoing } = buildEnabledGraph(project);
  if (!enabledNodeIds.has(startNodeId)) {
    return new Set<string>();
  }

  const visited = new Set<string>();
  const stack = [startNodeId];
  while (stack.length) {
    const current = stack.pop();
    if (!current || visited.has(current)) {
      continue;
    }
    visited.add(current);
    (outgoing.get(current) || []).forEach((target) => {
      if (!visited.has(target)) {
        stack.push(target);
      }
    });
  }

  return visited;
}

export function workflowPathExists(
  project: Pick<Project, "workflowNodes" | "workflowEdges">,
  sourceId: string,
  targetId: string
) {
  const enabledNodeIds = new Set(project.workflowNodes.map((node) => node.id));
  if (!enabledNodeIds.has(sourceId) || !enabledNodeIds.has(targetId)) {
    return false;
  }

  const outgoing = new Map<string, string[]>();
  project.workflowEdges.forEach((edge) => {
    if (!enabledNodeIds.has(edge.source) || !enabledNodeIds.has(edge.target)) {
      return;
    }
    const next = outgoing.get(edge.source) || [];
    next.push(edge.target);
    outgoing.set(edge.source, next);
  });

  const visited = new Set<string>();
  const stack = [sourceId];
  while (stack.length) {
    const current = stack.pop();
    if (!current || visited.has(current)) {
      continue;
    }
    if (current === targetId) {
      return true;
    }
    visited.add(current);
    (outgoing.get(current) || []).forEach((candidate) => {
      if (!visited.has(candidate)) {
        stack.push(candidate);
      }
    });
  }

  return false;
}

export function wouldCreateWorkflowCycle(
  project: Pick<Project, "workflowNodes" | "workflowEdges">,
  sourceId: string,
  targetId: string
) {
  if (sourceId === targetId) {
    return true;
  }
  return workflowPathExists(project, targetId, sourceId);
}

export function buildWorkflowExecutionQueue(
  project: Project,
  options?: { scope?: "all" | "single"; startNodeId?: string }
) {
  const startNodeId =
    options?.startNodeId ||
    project.workflowStartNodeId ||
    project.workflowNodes.find((node) => node.enabled !== false)?.id;
  const startIndex = project.workflowNodes.findIndex(
    (node) => node.id === startNodeId
  );

  if (startIndex < 0) {
    return {
      ok: false as const,
      error: "START_NODE_NOT_FOUND"
    };
  }

  if (project.workflowNodes[startIndex]?.enabled === false) {
    return {
      ok: false as const,
      error: "START_NODE_DISABLED"
    };
  }

  const startId = project.workflowNodes[startIndex].id;
  let queue: string[] = [];

  if (options?.scope === "single") {
    queue = [startId];
  } else {
    const reachable = collectReachableNodeIds(project, startId);
    const orderIndex = new Map(
      project.workflowNodes.map((node, index) => [node.id, index])
    );
    const indegree = new Map<string, number>();
    const outgoing = new Map<string, string[]>();

    reachable.forEach((nodeId) => {
      indegree.set(nodeId, 0);
      outgoing.set(nodeId, []);
    });

    project.workflowEdges.forEach((edge) => {
      if (!reachable.has(edge.source) || !reachable.has(edge.target)) {
        return;
      }
      indegree.set(edge.target, (indegree.get(edge.target) || 0) + 1);
      outgoing.set(edge.source, [
        ...(outgoing.get(edge.source) || []),
        edge.target
      ]);
    });

    const available = Array.from(reachable)
      .filter((nodeId) => (indegree.get(nodeId) || 0) === 0)
      .sort(
        (left, right) =>
          (orderIndex.get(left) ?? Number.MAX_SAFE_INTEGER) -
          (orderIndex.get(right) ?? Number.MAX_SAFE_INTEGER)
      );

    while (available.length) {
      const current = available.shift();
      if (!current) {
        continue;
      }
      queue.push(current);
      (outgoing.get(current) || []).forEach((target) => {
        const nextIndegree = (indegree.get(target) || 0) - 1;
        indegree.set(target, nextIndegree);
        if (nextIndegree === 0) {
          available.push(target);
          available.sort(
            (left, right) =>
              (orderIndex.get(left) ?? Number.MAX_SAFE_INTEGER) -
              (orderIndex.get(right) ?? Number.MAX_SAFE_INTEGER)
          );
        }
      });
    }

    if (queue.length !== reachable.size) {
      const remaining = Array.from(reachable)
        .filter((nodeId) => !queue.includes(nodeId))
        .sort(
          (left, right) =>
            (orderIndex.get(left) ?? Number.MAX_SAFE_INTEGER) -
            (orderIndex.get(right) ?? Number.MAX_SAFE_INTEGER)
        );
      queue = [...queue, ...remaining];
    }

    if (!queue.length) {
      queue = [startId];
    }
  }

  if (!queue.length) {
    return {
      ok: false as const,
      error: "QUEUE_EMPTY"
    };
  }

  return {
    ok: true as const,
    queue,
    startIndex,
    startNodeId: startId
  };
}

export function syncEditableNodeOutputInProject(
  projectDraft: Project,
  nodeId: string,
  content: string
) {
  const nodeDraft = projectDraft.workflowNodes.find(
    (node) => node.id === nodeId
  );
  if (!nodeDraft) {
    return null;
  }

  nodeDraft.output = content;
  if (!EDITABLE_NODE_IDS.has(nodeId) || !content.trim()) {
    return null;
  }

  const existingOutput = projectDraft.outputs.find(
    (output) => output.node === nodeId && output.type === "text"
  );
  const nextArtifact =
    existingOutput ||
    createOutputArtifact({
      title: `${nodeDraft.title}（手动编辑）`,
      type: "text",
      node: nodeId,
      run: "manual-edit",
      createdAt: formatDateTime(),
      provider: nodeDraft.provider,
      model: nodeDraft.model,
      preferred: true,
      summary: "用户在流程页中手动编辑后的文本输出。",
      content
    });

  nextArtifact.title = nextArtifact.title || `${nodeDraft.title}（手动编辑）`;
  nextArtifact.createdAt = formatDateTime();
  nextArtifact.provider = nodeDraft.provider || nextArtifact.provider;
  nextArtifact.model = nodeDraft.model || nextArtifact.model;
  nextArtifact.summary = "用户在流程页中手动编辑后的文本输出。";
  nextArtifact.content = content;

  if (!existingOutput) {
    projectDraft.outputs.unshift(nextArtifact);
  }
  markOutputPreferred(projectDraft, nextArtifact.id);

  return nextArtifact;
}
