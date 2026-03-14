import { describe, expect, it } from "vitest";
import { createDefaultState } from "../../lib/dashboard-data";
import {
  buildWorkflowGroups,
  matchesWorkflowNodeSearch
} from "./workflow-groups";

describe("workflow groups helpers", () => {
  it("builds grouped workflow sections for the default project", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    const groups = buildWorkflowGroups(project);

    expect(groups.map((group) => group.id)).toEqual([
      "inputs",
      "storyboard",
      "prompting",
      "delivery"
    ]);
    expect(groups[0]?.nodes.map((node) => node.id)).toContain(
      "reference_image_generation"
    );
  });

  it("matches nodes by title, provider, model, and summary content", () => {
    const state = createDefaultState();
    const node = state.data.projects[0].workflowNodes.find(
      (item) => item.id === "reference_prompt_generation"
    );

    expect(node).toBeTruthy();
    expect(matchesWorkflowNodeSearch(node!, "参考图")).toBe(true);
    expect(matchesWorkflowNodeSearch(node!, "openai")).toBe(true);
    expect(matchesWorkflowNodeSearch(node!, "gpt")).toBe(true);
    expect(matchesWorkflowNodeSearch(node!, "不存在的关键词")).toBe(false);
  });
});
