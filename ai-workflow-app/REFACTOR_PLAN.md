# 模块化重构实施计划

## ✅ 已完成（Phase 1）

### 提取的纯函数模块

| 模块 | 行数 | 函数 |
|------|------|------|
| `utils/status-helpers.ts` | 131 | 状态标签、颜色主题函数 |
| `utils/browser-target-helpers.ts` | 261 | 浏览器目标相关函数 |
| `utils/output-helpers.ts` | 135 | 产出和资源辅助函数 |
| `utils/node-prompt-builder.ts` | 219 | 节点提示词构建器 |

**总计：约 800 行代码已提取**

## 📋 待完成（Phase 2 & 3）

### 步骤 1：修复导入冲突

当前 App.tsx 同时存在：
- ❌ 本地函数定义（旧）
- ✅ 从 utils 导入（新）

需要删除以下本地函数定义（约 600 行）：

```
- createBrowserTargetTemplate (行 179-229)
- resolveBrowserTargetNodeIds (行 231-254)
- getBrowserTargetsForNode (行 256-261)
- browserTargetToModelCatalogItem (行 263-297)
- buildDetectedModelCatalog (行 299-364)
- mergeModelCatalogItems (行 366-385)
- statusTone (行 392-421)
- labelForStatus (行 423-425)
- labelForLevel (行 427-429)
- outputTypeLabel (行 431-433)
- backendStatusLabel (行 435-443)
- toneForBackendStatus (行 445-453)
- browserTargetVerificationLabel (行 455-472)
- browserTargetVerificationTone (行 474-482)
- looksLikeImage (行 484-493)
- inferOutputTypeFromArtifact (行 495-516)
- describeOutputReference (行 518-523)
- joinTextBlocks (行 525-533)
- buildAssetLines (行 535-544)
- dedupeAssets (行 546-562)
- nodeRequirementBlock (行 564-569)
- buildBrowserNodePrompt (行 571-656)
- buildBrowserManualTask (行 658-743)
- looksLikeVideo (行 745-757)
```

### 步骤 2：删除冗余导入

从 App.tsx 删除以下导入（已移至 utils）：
```typescript
- LEVEL_LABELS
- OUTPUT_FILTER_LABELS
- STATUS_LABELS
- ensureVideoSubmissionElements
- findLatestOutput
- resolveNodeAssets
```

### 步骤 3：简化后的 App.tsx 结构

```tsx
import { ... } from "./lib/dashboard-data";  // 减少导入
import { ... } from "./utils";              // 新增导入
import { useToast } from "./hooks/useToast"; // 可选

// 删除约 600 行纯函数定义
// 保留：React Hooks、状态管理、业务逻辑

function App() {
  // 使用导入的函数
  // ...
}
```

## 🎯 预期收益

| 指标 | 当前 | 目标 | 收益 |
|------|------|------|------|
| App.tsx 行数 | 3651 | ~2800 | -23% |
| 纯函数可测试性 | ❌ | ✅ | 可单元测试 |
| 代码复用性 | ❌ | ✅ | 多组件共享 |
| 热更新速度 | 慢 | 快 | 增量编译 |

## 🚀 快速实施脚本

### 选项 A：自动删除（推荐）

运行以下命令创建清理脚本：

```bash
cd "/Volumes/外接/vs code专用/ai-workflow-app"
node scripts/cleanup-app.mjs
```

### 选项 B：手动删除

1. 打开 `src/App.tsx`
2. 删除行 179-757（所有纯函数定义）
3. 修复可能的剩余错误

### 选项 C：回滚

如果重构出错：
```bash
git checkout -- src/App.tsx
```

## 📝 验证步骤

1. 类型检查：`npm run check`
2. 构建测试：`npm run build`
3. 功能测试：`npm run dev`

## 🔄 下一步（Phase 2）

提取自定义 Hooks：
- `useToast` - Toast 通知
- `useWorkflowNodes` - 节点管理
- `useConnectors` - 连接器管理
- `useAppState` - 状态管理

## ⚠️ 风险提示

- 删除函数前确保所有调用已改为导入
- 建议先提交当前更改：`git add src/utils && git commit`
- 分步删除，每次删除后运行 `npm run check`
