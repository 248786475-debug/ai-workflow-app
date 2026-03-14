import { describe, expect, it } from "vitest";
import { createDefaultState } from "../../lib/dashboard-data";
import {
  applyWorkflowNodeFilters,
  buildWorkflowFilterChips
} from "./workflow-filters";
import { matchesWorkflowNodeSearch } from "./workflow-groups";

describe("workflow-filters", () => {
  it("combines query, status, and connector filters in one pass", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];

    const results = applyWorkflowNodeFilters(
      project.workflowNodes,
      {
        query: "分镜",
        status: "complete",
        connector: "gemini"
      },
      matchesWorkflowNodeSearch
    );

    expect(results.map((node) => node.id)).toEqual([
      "script_storyboard_generation"
    ]);
  });

  it("builds removable active filter chips", () => {
    expect(
      buildWorkflowFilterChips({
        query: "参考图",
        status: "running",
        connector: "browser"
      }).map((item) => item.label)
    ).toEqual(["关键词：参考图", "状态：运行中", "连接器：浏览器自动化"]);
  });
});
