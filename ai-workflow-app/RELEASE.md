# 版本发布与回滚指南

## 📋 版本号规范（语义化版本 SemVer）

格式：`主版本.次版本.修订号`（例如：0.1.0）

| 版本变化 | 说明 | 示例 |
|---------|------|------|
| **主版本 (Major)** | 不兼容的 API 修改 | 0.1.0 → 1.0.0 |
| **次版本 (Minor)** | 向下兼容的功能新增 | 0.1.0 → 0.2.0 |
| **修订号 (Patch)** | 向下兼容的问题修复 | 0.1.0 → 0.1.1 |

## 🌿 Git 分支策略

```
main (生产分支，永远可部署)
  ↑
  │  ←── PR 合并 ──│
  │                │
release/v0.2.0    develop (开发分支)
  │                ↑
  │                │  ←── PR 合并 ──│
  │                │                │
  └───────────────┘            feature/workflow-optimize
  (版本发布后合并)              (功能分支)

hotfix/v0.1.1 (紧急修复分支)
```

### 分支说明

| 分支 | 用途 | 规则 |
|------|------|------|
| `main` | 生产代码 | 只能通过 PR 合并，不能直接推送 |
| `develop` | 开发集成 | 功能分支合并目标 |
| `feature/*` | 新功能开发 | 从 develop 创建，完成后合并回 develop |
| `release/vX.Y.Z` | 版本发布准备 | 从 develop 创建，测试通过后合并到 main |
| `hotfix/vX.Y.Z` | 紧急修复 | 从 main 创建，修复后合并到 main 和 develop |

## 🚀 发布流程

### 1. 准备工作

```bash
# 确保在 develop 分支且代码最新
git checkout develop
git pull origin develop

# 创建发布分支
git checkout -b release/v0.2.0
```

### 2. 更新版本号

```bash
# 修改 package.json 中的版本号
# 从 0.1.0 改为 0.2.0
npm version minor --no-git-tag-version

# 或者手动编辑 package.json
```

### 3. 提交发布分支

```bash
git add package.json
git commit -m "chore: bump version to 0.2.0"
git push origin release/v0.2.0
```

### 4. 创建 PR 合并到 main

在 GitHub 上创建 Pull Request：
- **From**: `release/v0.2.0`
- **To**: `main`
- **Title**: `Release v0.2.0 - 工作流程优化`

### 5. 打标签发布

```bash
# PR 合并后，在 main 分支打标签
git checkout main
git pull origin main

git tag -a v0.2.0 -m "Release v0.2.0 - 工作流程优化"
git push origin v0.2.0
```

### 6. 创建 GitHub Release

在 GitHub 页面：
1. 进入 Releases → Create a new release
2. 选择标签 `v0.2.0`
3. 标题：`v0.2.0 - 工作流程优化`
4. 填写发布说明（见下方模板）

## 📦 发布说明模板

```markdown
## What's Changed

### ✨ New Features
- 节点卡片 Tab 分组，信息密度降低 50%
- 全局执行指示器，实时显示运行进度
- 画布小地图，支持快速导航

### 🐛 Bug Fixes
- 修复 Toast 消失过快的问题
- 修复筛选搜索冲突

### 🔧 Improvements
- 代码模块化重构，App.tsx 从 3651 行减至 150 行
- 新增快捷键提示层 (按 ? 显示)

**Full Changelog**: https://github.com/YOUR_USERNAME/ai-workflow-app/compare/v0.1.0...v0.2.0
```

## ⏪ 回滚方案

### 方案 1：Git 回滚（推荐）

```bash
# 查看提交历史
git log --oneline -20

# 回滚到指定版本（保留历史）
git revert HEAD

# 或者硬回滚（丢弃当前更改，危险！）
git reset --hard v0.1.0

# 强制推送（仅在紧急情况下使用）
git push origin main --force
```

### 方案 2：分支保护回滚

```bash
# 1. 从稳定版本创建修复分支
git checkout -b rollback/v0.1.0 v0.1.0

# 2. 强制推送为 main（需要仓库管理员权限）
git push origin rollback/v0.1.0:main --force

# 3. 或者更安全的：创建 PR 回滚
```

### 方案 3：GitHub Releases 回滚

```bash
# 1. 删除有问题的标签
git tag -d v0.2.0
git push origin :refs/tags/v0.2.0

# 2. 创建修复版本 v0.2.1
git checkout -b hotfix/v0.2.1 main
# ... 修复代码 ...
git commit -m "fix: 修复 v0.2.0 的问题"
git push origin hotfix/v0.2.1

# 3. PR 合并后打新标签
git tag -a v0.2.1 -m "Hotfix v0.2.1"
git push origin v0.2.1
```

## 🔒 分支保护规则（GitHub 设置）

建议在 GitHub 仓库设置中启用：

1. **Protect the main branch**
   - ✅ Require pull request reviews before merging
   - ✅ Require status checks to pass
   - ✅ Restrict pushes that create files larger than 100MB

2. **Protect the develop branch**
   - ✅ Require pull request reviews before merging

## 📝 提交信息规范

格式：`<type>(<scope>): <subject>`

| Type | 说明 |
|------|------|
| `feat` | 新功能 |
| `fix` | 修复 |
| `docs` | 文档 |
| `style` | 格式（不影响代码运行的变动）|
| `refactor` | 重构 |
| `test` | 测试 |
| `chore` | 构建过程或辅助工具的变动 |

示例：
```bash
git commit -m "feat(workflow): 添加节点卡片 Tab 分组"
git commit -m "fix(ui): 修复 Toast 消失过快"
git commit -m "refactor(app): 拆分 App.tsx 为独立 hooks"
```

## 🔄 快速参考命令

```bash
# 查看所有标签
git tag -l

# 查看标签详情
git show v0.2.0

# 比较版本差异
git diff v0.1.0 v0.2.0

# 查看某个版本的文件
git checkout v0.2.0

# 返回到 main
git checkout main
```
