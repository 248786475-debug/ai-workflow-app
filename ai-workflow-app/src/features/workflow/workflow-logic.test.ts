import { describe, expect, it } from "vitest";
import { createDefaultState } from "../../lib/dashboard-data";
import {
  buildWorkflowExecutionQueue,
  syncEditableNodeOutputInProject
} from "./workflow-logic";

describe("workflow logic helpers", () => {
  it("builds a continuation queue from the selected start node", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    const result = buildWorkflowExecutionQueue(project, {
      scope: "all",
      startNodeId: "script_storyboard_generation"
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.queue[0]).toBe("script_storyboard_generation");
      expect(result.queue).toContain("video_generation");
      expect(result.queue).not.toContain("project_input");
    }
  });

  it("only traverses nodes reachable from the DAG start node", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    project.workflowEdges = project.workflowEdges.filter(
      (edge) => edge.source !== "script_storyboard_generation"
    );

    const result = buildWorkflowExecutionQueue(project, {
      scope: "all",
      startNodeId: "script_storyboard_generation"
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.queue).toEqual(["script_storyboard_generation"]);
      expect(result.queue).not.toContain("video_generation");
      expect(result.queue).not.toContain("export_bundle");
    }
  });

  it("syncs editable node output back into the project outputs", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    const artifact = syncEditableNodeOutputInProject(
      project,
      "reference_prompt_generation",
      "新的参考图提示词"
    );

    expect(artifact).not.toBeNull();
    expect(project.outputs[0]?.content).toBe("新的参考图提示词");
    expect(project.outputs[0]?.node).toBe("reference_prompt_generation");
  });
});
