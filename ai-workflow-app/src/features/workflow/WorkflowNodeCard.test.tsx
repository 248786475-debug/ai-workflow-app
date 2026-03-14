import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  createDefaultState,
  ensureVideoSubmissionElements,
  type Project,
  type WorkflowNode
} from "../../lib/dashboard-data";
import type { BrowserTarget } from "../../services/api";
import { WorkflowNodeCard } from "./WorkflowNodeCard";

function ControlledWorkflowNodeCard({
  project,
  node,
  onPromptChange,
  onOutputChange,
  onOutputBlur
}: {
  project: Project;
  node: WorkflowNode;
  onPromptChange: (value: string) => void;
  onOutputChange: (value: string) => void;
  onOutputBlur: (value: string) => void;
}) {
  const [draftNode, setDraftNode] = useState(node);
  const browserTarget = {
    id: "seedance-2",
    name: "Seedance 2.0",
    category: "视频",
    description: "video target",
    model: "Seedance 2.0",
    available: true,
    provider: "浏览器目标",
    selectors: [] as string[],
    tags: [] as string[]
  } satisfies BrowserTarget;

  return (
    <WorkflowNodeCard
      index={1}
      project={project}
      node={draftNode}
      isSelected
      isStartNode={false}
      nodeCanEditOutput
      nodeConnectorOptions={[{ id: "gemini", label: "Gemini" }]}
      nodeModelOptions={[]}
      nodeSearchableModelOptions={[]}
      nodeModelSelectionValue="__custom__"
      nodeTargetOptions={[browserTarget]}
      nodeBrowserTargetId="seedance-2"
      nodeBrowserTarget={browserTarget}
      nodeConfiguredBaseUrl="https://www.dmxapi.cn/v1"
      nodeModelMeta={null}
      nodeSelectedAssets={[]}
      nodeSubmissionElements={ensureVideoSubmissionElements(undefined)}
      nodeManualTaskText=""
      nodeAssetCount={0}
      browserNodePrompt=""
      onSelectNode={vi.fn()}
      onDeleteNode={vi.fn()}
      onConnectorChange={vi.fn()}
      onBrowserTargetChange={vi.fn()}
      onCatalogModelChange={vi.fn()}
      onManualModelChange={vi.fn()}
      onSetStart={vi.fn()}
      onRunFollowing={vi.fn()}
      onRunSingle={vi.fn()}
      onToggleEnabled={vi.fn()}
      onOpenAssetUpload={vi.fn()}
      onToggleAssetSelection={vi.fn()}
      onCopyText={vi.fn()}
      onPromptChange={(value) => {
        setDraftNode((current) => ({ ...current, prompt: value }));
        onPromptChange(value);
      }}
      onOutputChange={(value) => {
        setDraftNode((current) => ({ ...current, output: value }));
        onOutputChange(value);
      }}
      onOutputBlur={onOutputBlur}
      onSubmissionElementChange={vi.fn()}
      onMoveUp={vi.fn()}
      onMoveDown={vi.fn()}
      onOpenOutputs={vi.fn()}
      canMoveUp
      canMoveDown
      canResumeApproval={false}
      onResumeApproval={vi.fn()}
      onCompleteManualNode={vi.fn()}
      onTestBrowserTarget={vi.fn()}
      statusTone={() => "emerald"}
      labelForStatus={() => "完成"}
      browserTargetVerificationTone={() => "slate"}
      browserTargetVerificationLabel={() => "待校验"}
    />
  );
}

describe("WorkflowNodeCard", () => {
  it("surfaces inline editing callbacks for prompt and output", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    const node = project.workflowNodes.find(
      (item) => item.id === "reference_prompt_generation"
    );

    if (!node) {
      throw new Error("missing workflow node");
    }

    const onPromptChange = vi.fn();
    const onOutputChange = vi.fn();
    const onOutputBlur = vi.fn();

    render(
      <ControlledWorkflowNodeCard
        project={project}
        node={node}
        onPromptChange={onPromptChange}
        onOutputChange={onOutputChange}
        onOutputBlur={onOutputBlur}
      />
    );

    const promptEditor = screen.getByPlaceholderText(
      "例如：参考这张包装图，生成一张九宫格分镜图，主镜头保持俯拍，保留金属反光和暖金色氛围。"
    );
    const outputEditor = screen.getByPlaceholderText(
      "本节点生成的提示词、脚本或审核文本会显示在这里，也可以手动修改。"
    );

    fireEvent.change(promptEditor, { target: { value: "请生成新的提示词" } });
    fireEvent.change(outputEditor, { target: { value: "新的输出文本" } });
    fireEvent.blur(outputEditor);

    expect(onPromptChange).toHaveBeenCalledWith("请生成新的提示词");
    expect(onOutputChange).toHaveBeenCalledWith("新的输出文本");
    expect(onOutputBlur).toHaveBeenCalledWith("新的输出文本");
  });

  it("shows prompt and output previews and can expand prompt text", () => {
    const state = createDefaultState();
    const project = state.data.projects[0];
    const node = project.workflowNodes.find(
      (item) => item.id === "reference_prompt_generation"
    );

    if (!node) {
      throw new Error("missing workflow node");
    }

    node.prompt =
      "第一行详细需求\n第二行详细需求\n第三行详细需求\n第四行详细需求\n第五行详细需求\n第六行详细需求\n第七行详细需求";
    node.output = "这是当前输出内容。";

    render(
      <ControlledWorkflowNodeCard
        project={project}
        node={node}
        onPromptChange={vi.fn()}
        onOutputChange={vi.fn()}
        onOutputBlur={vi.fn()}
      />
    );

    expect(
      screen.getAllByText("需求输入 / 提示词要求").length
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("当前结果 / 下游输入").length
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "展开需求" }));

    expect(screen.getAllByText(/第七行详细需求/).length).toBeGreaterThan(0);
    expect(screen.getAllByText("这是当前输出内容。").length).toBeGreaterThan(0);
  });
});
