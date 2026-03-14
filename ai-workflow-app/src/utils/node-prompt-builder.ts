/**
 * 节点提示词构建器
 * 从 App.tsx 提取的纯函数
 */

import type {
  Asset,
  Project,
  WorkflowNode
} from "../lib/dashboard-data";
import {
  ensureVideoSubmissionElements,
  findLatestOutput,
  resolveNodeAssets
} from "../lib/dashboard-data";
import type { BrowserTarget } from "../services/api";
import {
  buildAssetLines,
  dedupeAssets,
  describeOutputReference,
  joinTextBlocks,
  nodeRequirementBlock
} from "./output-helpers";

/**
 * 构建浏览器节点的提示词
 */
export function buildBrowserNodePrompt(
  project: Project,
  node?: WorkflowNode | null
): string {
  if (!node) {
    return "暂无当前节点。";
  }
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const approvedPrompt =
    findLatestOutput(project, "review_and_edit")?.content || "";
  const videoPrompt =
    findLatestOutput(project, "video_prompt_generation")?.content || "";
  const referenceImage = describeOutputReference(
    findLatestOutput(project, "reference_image_generation"),
    "暂无参考图结果。"
  );
  const storyboardImage = describeOutputReference(
    findLatestOutput(project, "storyboard_image_generation"),
    "暂无分镜图结果。"
  );
  const nodeAssets = resolveNodeAssets(project, node);
  const assetText = nodeAssets.length
    ? `参考文件：\n${buildAssetLines(nodeAssets).join("\n")}`
    : "";

  if (node.id === "reference_image_generation") {
    return joinTextBlocks([
      referencePrompt || "暂无参考图提示词，请先完成上游节点。",
      nodeRequirementBlock(node, "参考图补充要求"),
      assetText
    ]);
  }

  if (node.id === "storyboard_image_generation") {
    return joinTextBlocks([
      storyboard || "暂无分镜描述，请先完成上游节点。",
      `参考图结果：\n${referenceImage}`,
      nodeRequirementBlock(node, "分镜图补充要求"),
      assetText
    ]);
  }

  if (node.id === "video_generation") {
    const submission = ensureVideoSubmissionElements(node.submissionElements);
    const selectedAssets = dedupeAssets([
      submission.includeProjectAssets ? project.assets : [],
      submission.includeNodeAssets ? nodeAssets : []
    ]);

    return (
      joinTextBlocks([
        submission.includeApprovedPrompt && approvedPrompt
          ? `审核后提示词：\n${approvedPrompt}`
          : "",
        submission.includeVideoPrompt && videoPrompt
          ? `视频提示词：\n${videoPrompt}`
          : "",
        submission.includeReferencePrompt && referencePrompt
          ? `参考图提示词：\n${referencePrompt}`
          : "",
        submission.includeStoryboardText && storyboard
          ? `分镜 / 脚本描述：\n${storyboard}`
          : "",
        submission.includeReferenceImage
          ? `参考图结果：\n${referenceImage}`
          : "",
        submission.includeStoryboardImage
          ? `分镜图结果：\n${storyboardImage}`
          : "",
        nodeRequirementBlock(node, "视频生成补充要求"),
        selectedAssets.length
          ? `补充参考文件：\n${buildAssetLines(selectedAssets).join("\n")}`
          : ""
      ]) ||
      videoPrompt ||
      approvedPrompt ||
      "暂无可用视频提示词，请先完成上游节点。"
    );
  }

  return (
    joinTextBlocks([
      node.output || "",
      nodeRequirementBlock(node, "补充要求"),
      assetText
    ]) || "暂无当前节点提示词。"
  );
}

/**
 * 构建浏览器手动任务描述
 */
export function buildBrowserManualTask(
  project: Project,
  node: WorkflowNode,
  target?: BrowserTarget | null
): string {
  const nodeAssets = resolveNodeAssets(project, node);
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const referenceImage = describeOutputReference(
    findLatestOutput(project, "reference_image_generation"),
    "暂无参考图结果。"
  );
  const storyboardImage = describeOutputReference(
    findLatestOutput(project, "storyboard_image_generation"),
    "暂无分镜图结果。"
  );
  const currentPrompt = buildBrowserNodePrompt(project, node);
  const portalName = target?.manualPortalName || target?.name || "目标网页端";
  const steps = target?.manualSteps?.length
    ? target.manualSteps
    : [
        `打开 ${portalName} 并确认已登录。`,
        "粘贴下方任务提示词。",
        "按需上传参考素材并提交任务。",
        "生成完成后下载结果文件。"
      ];
  const assetLines = buildAssetLines(nodeAssets);

  if (node.id === "reference_image_generation") {
    return [
      `目标：${portalName}`,
      target?.targetUrl ? `入口：${target.targetUrl}` : "",
      "",
      "建议步骤：",
      ...steps.map((step, index) => `${index + 1}. ${step}`),
      "",
      "参考图生成提示词：",
      currentPrompt,
      "",
      "素材清单：",
      ...assetLines
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (node.id === "storyboard_image_generation") {
    return [
      `目标：${portalName}`,
      target?.targetUrl ? `入口：${target.targetUrl}` : "",
      "",
      "建议步骤：",
      ...steps.map((step, index) => `${index + 1}. ${step}`),
      "",
      "分镜图生成提示词：",
      currentPrompt,
      "",
      "参考图结果：",
      referenceImage,
      "",
      "素材清单：",
      ...assetLines
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `目标：${portalName}`,
    target?.targetUrl ? `入口：${target.targetUrl}` : "",
    "",
    "建议步骤：",
    ...steps.map((step, index) => `${index + 1}. ${step}`),
    "",
    "视频提示词：",
    currentPrompt,
    "",
    "参考图提示词：",
    referencePrompt || "暂无",
    "",
    "参考图结果：",
    referenceImage,
    "",
    "分镜描述：",
    storyboard || "暂无",
    "",
    "分镜图结果：",
    storyboardImage,
    "",
    "素材清单：",
    ...assetLines
  ]
    .filter(Boolean)
    .join("\n");
}
