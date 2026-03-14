# GitHub 仓库设置指南

## 🚀 快速开始

### 1. 在 GitHub 创建仓库

1. 访问 https://github.com/new
2. 填写仓库信息：
   - **Repository name**: `ai-workflow-app`（或你喜欢的名字）
   - **Description**: AI 工作流编排工作台
   - **Visibility**: 选择 Public 或 Private
   - **Initialize**: ❌ 不要勾选 "Add a README file"
3. 点击 **Create repository**

### 2. 本地仓库连接 GitHub

```bash
# 进入项目目录
cd "/Volumes/外接/vs code专用/ai-workflow-app"

# 添加远程仓库（替换 YOUR_USERNAME 为你的 GitHub 用户名）
git remote add origin https://github.com/YOUR_USERNAME/ai-workflow-app.git

# 或者使用 SSH（推荐）
git remote add origin git@github.com:YOUR_USERNAME/ai-workflow-app.git
```

### 3. 首次推送

```bash
# 添加所有文件
git add .

# 创建首次提交
git commit -m "feat: initial commit - AI workflow orchestration workspace"

# 推送到 main 分支
git branch -M main
git push -u origin main
```

### 4. 创建 develop 分支

```bash
# 创建并切换到 develop 分支
git checkout -b develop

# 推送到远程
git push -u origin develop
```

## 🌿 分支保护设置（推荐）

在 GitHub 仓库页面设置分支保护：

### 1. 进入设置
Settings → Branches → Add rule

### 2. 保护 main 分支

**Branch name pattern**: `main`

勾选以下选项：
- ✅ **Require a pull request before merging**
  - ✅ Require approvals: 1
  - ✅ Dismiss stale PR approvals when new commits are pushed
- ✅ **Require status checks to pass before merging**
  - 搜索并添加: `build`, `test`
- ✅ **Restrict pushes that create files larger than 100MB**
- ✅ **Include administrators**（强制管理员也遵守规则）

### 3. 保护 develop 分支

**Branch name pattern**: `develop`

- ✅ **Require a pull request before merging**
  - ✅ Require approvals: 1

## 🏷️ 首次版本发布

### 发布 v0.1.0

```bash
# 确保在 main 分支
git checkout main
git pull origin main

# 打标签
git tag -a v0.1.0 -m "Release v0.1.0 - Initial release"

# 推送标签
git push origin v0.1.0
```

然后在 GitHub 创建 Release：
1. 进入仓库 → Releases → Create a new release
2. 选择标签 `v0.1.0`
3. 标题：`v0.1.0 - Initial release`
4. 描述：填写变更内容
5. 点击 **Publish release**

## 📦 后续版本发布

### 使用脚本发布（推荐）

```bash
# 发布修订版本: 0.1.0 -> 0.1.1
npm run release:patch

# 发布次要版本: 0.1.0 -> 0.2.0
npm run release:minor

# 发布主要版本: 0.1.0 -> 1.0.0
npm run release:major
```

脚本会自动：
1. 创建发布分支
2. 更新版本号
3. 更新 CHANGELOG
4. 推送分支到 GitHub
5. 提示后续操作

### 手动发布流程

```bash
# 1. 从 develop 创建发布分支
git checkout develop
git pull origin develop
git checkout -b release/v0.2.0

# 2. 更新版本号
npm version minor --no-git-tag-version

# 3. 提交并推送
git add package.json
git commit -m "chore: bump version to 0.2.0"
git push origin release/v0.2.0

# 4. 在 GitHub 创建 PR: release/v0.2.0 → main
# 5. PR 合并后，在 main 分支打标签
git checkout main
git pull origin main
git tag -a v0.2.0 -m "Release v0.2.0"
git push origin v0.2.0
```

## ⏪ 回滚操作

### 使用脚本回滚

```bash
# 回滚到指定版本
npm run rollback 0.1.0
```

### 手动回滚

```bash
# 查看历史版本
git tag -l

# 回滚到 v0.1.0
git checkout main
git pull origin main
git checkout -b hotfix/rollback v0.1.0

# 更新版本号为修复版本
# 编辑 package.json: "version": "0.1.1"
git add package.json
git commit -m "chore: rollback to v0.1.0 as v0.1.1"
git push origin hotfix/rollback

# 创建 PR: hotfix/rollback → main
# 合并后打标签
git tag -a v0.1.1 -m "Hotfix v0.1.1 - Rollback"
git push origin v0.1.1
```

## 🔑 SSH 密钥配置（推荐）

使用 SSH 可以避免每次推送都输入密码：

```bash
# 生成 SSH 密钥
ssh-keygen -t ed25519 -C "your-email@example.com"

# 复制公钥
cat ~/.ssh/id_ed25519.pub

# 添加到 GitHub
# 访问: https://github.com/settings/keys
# 点击: New SSH key
# 粘贴公钥并保存

# 测试连接
ssh -T git@github.com
```

## 📝 常用命令速查

```bash
# 查看远程仓库
git remote -v

# 查看分支
git branch -a

# 查看标签
git tag -l

# 查看提交历史
git log --oneline --graph --all

# 比较版本差异
git diff v0.1.0 v0.2.0

# 切换到指定版本
git checkout v0.1.0

# 返回 main
git checkout main

# 拉取最新代码
git pull origin main

# 强制推送（仅在紧急情况下使用）
git push origin main --force
```

## 🆘 常见问题

### Q: 推送被拒绝 "rejected: non-fast-forward"

A: 远程有更新，先拉取再推送：
```bash
git pull origin main --rebase
git push origin main
```

### Q: 误删了标签如何恢复

A: 从远程重新拉取：
```bash
git fetch origin --tags
```

### Q: 如何撤销最后一次提交

A: 
```bash
# 保留更改（回到暂存区）
git reset --soft HEAD~1

# 丢弃更改（危险！）
git reset --hard HEAD~1
```

### Q: CI/CD 构建失败

A: 检查 GitHub Actions：
1. 进入仓库 → Actions 标签
2. 查看失败的 workflow
3. 检查错误日志

## 📚 相关文档

- [RELEASE.md](./RELEASE.md) - 详细发布流程
- [CHANGELOG.md](./CHANGELOG.md) - 版本变更日志
