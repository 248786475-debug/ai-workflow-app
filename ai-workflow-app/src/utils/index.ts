/**
 * 工具函数统一导出
 */

// 状态标签和颜色辅助函数
export {
  statusTone,
  labelForStatus,
  labelForLevel,
  outputTypeLabel,
  backendStatusLabel,
  toneForBackendStatus,
  browserTargetVerificationLabel,
  browserTargetVerificationTone,
  type Tone
} from "./status-helpers";

// 浏览器目标辅助函数
export {
  createBrowserTargetTemplate,
  resolveBrowserTargetNodeIds,
  getBrowserTargetsForNode,
  browserTargetToModelCatalogItem,
  buildDetectedModelCatalog,
  mergeModelCatalogItems,
  TEXT_WORKFLOW_NODE_IDS,
  IMAGE_WORKFLOW_NODE_IDS
} from "./browser-target-helpers";

// 产出和资源辅助函数
export {
  looksLikeImage,
  looksLikeVideo,
  inferOutputTypeFromArtifact,
  describeOutputReference,
  joinTextBlocks,
  buildAssetLines,
  dedupeAssets,
  nodeRequirementBlock
} from "./output-helpers";

// 节点提示词构建器
export {
  buildBrowserNodePrompt,
  buildBrowserManualTask
} from "./node-prompt-builder";
