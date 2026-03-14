#!/usr/bin/env node
/**
 * App.tsx 清理脚本 - 简化版
 * 手动删除指南
 */

console.log('🧹 App.tsx 清理指南\n');
console.log('由于 App.tsx 结构复杂，建议手动删除以下函数：\n');

const functions = [
  'createBrowserTargetTemplate',
  'resolveBrowserTargetNodeIds', 
  'getBrowserTargetsForNode',
  'browserTargetToModelCatalogItem',
  'buildDetectedModelCatalog',
  'mergeModelCatalogItems',
  'statusTone',
  'labelForStatus',
  'labelForLevel',
  'outputTypeLabel',
  'backendStatusLabel',
  'toneForBackendStatus',
  'browserTargetVerificationLabel',
  'browserTargetVerificationTone',
  'looksLikeImage',
  'inferOutputTypeFromArtifact',
  'describeOutputReference',
  'joinTextBlocks',
  'buildAssetLines',
  'dedupeAssets',
  'nodeRequirementBlock',
  'buildBrowserNodePrompt',
  'buildBrowserManualTask',
  'looksLikeVideo'
];

functions.forEach((fn, i) => {
  console.log(`  ${i + 1}. ${fn}`);
});

console.log('\n📖 详细步骤见: REFACTOR_PLAN.md');
console.log('\n✅ 已完成的提取模块:');
console.log('  - src/utils/status-helpers.ts');
console.log('  - src/utils/browser-target-helpers.ts');
console.log('  - src/utils/output-helpers.ts');
console.log('  - src/utils/node-prompt-builder.ts');
