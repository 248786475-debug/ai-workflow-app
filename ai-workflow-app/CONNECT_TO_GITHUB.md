# 连接 GitHub 操作指南

## 🚀 快速开始（3 分钟）

### 步骤 1: 获取 GitHub 用户名

在终端运行以下命令查看/设置 Git 用户名：
```bash
git config user.name
```

如果为空，先设置：
```bash
git config --global user.name "你的GitHub用户名"
git config --global user.email "你的邮箱@example.com"
```

### 步骤 2: 在 GitHub 创建仓库

1. 访问 https://github.com/new
2. 填写信息：
   - **Repository name**: `ai-workflow-app`
   - **Description**: AI 工作流编排工作台
   - **Visibility**: Public 或 Private
   - ❌ 不要勾选 "Add a README file"
   - ❌ 不要勾选 "Add .gitignore"
   - ❌ 不要勾选 "Add a license"
3. 点击 **Create repository**

### 步骤 3: 推送代码

创建仓库后，GitHub 会显示类似以下的命令：

```bash
# 进入项目目录
cd "/Volumes/外接/vs code专用/ai-workflow-app"

# 添加远程仓库（替换 YOUR_USERNAME 为你的用户名）
git remote add origin https://github.com/YOUR_USERNAME/ai-workflow-app.git

# 推送代码
git push -u origin main
git push -u origin develop

# 推送标签
git push origin v0.1.0
```

### 步骤 4: 验证

```bash
# 查看远程仓库
git remote -v

# 查看分支
git branch -a

# 查看标签
git tag -l
```

---

## 🏷️ 发布 v0.1.0

### 方法 A: 使用脚本（推荐）

```bash
# 使用我们提供的发布脚本
npm run release:patch
```

### 方法 B: 手动发布

```bash
# 1. 确保在 main 分支
git checkout main

# 2. 打标签
git tag -a v0.1.0 -m "Release v0.1.0 - Initial release"

# 3. 推送标签
git push origin v0.1.0
```

### 在 GitHub 创建 Release

1. 访问 `https://github.com/YOUR_USERNAME/ai-workflow-app/releases`
2. 点击 **Create a new release**
3. 选择标签 `v0.1.0`
4. 标题: `v0.1.0 - Initial release`
5. 描述：
   ```markdown
   ## ✨ Features
   - React 19 + TypeScript + Vite 前端架构
   - Tailwind 仪表盘 UI 系统
   - 工作流节点管理
   - 连接器集成 (OpenAI/Gemini/Browser)
   - 代码模块化重构
   ```
6. 点击 **Publish release**

---

## 🔧 SSH 配置（可选但推荐）

使用 SSH 可以避免每次输入密码：

```bash
# 生成 SSH 密钥
ssh-keygen -t ed25519 -C "你的邮箱@example.com"

# 复制公钥
cat ~/.ssh/id_ed25519.pub

# 添加到 GitHub: https://github.com/settings/keys

# 测试连接
ssh -T git@github.com
```

成功后，使用 SSH 地址：
```bash
git remote set-url origin git@github.com:YOUR_USERNAME/ai-workflow-app.git
```

---

## ✅ 完成检查清单

- [ ] GitHub 仓库已创建
- [ ] 远程仓库已配置 (`git remote -v`)
- [ ] main 分支已推送
- [ ] develop 分支已推送
- [ ] v0.1.0 标签已推送
- [ ] GitHub Release 已创建

---

## 🆘 常见问题

### Q: 推送被拒绝 "rejected: non-fast-forward"

```bash
# 先拉取再推送
git pull origin main --rebase
git push origin main
```

### Q: 认证失败

如果使用 HTTPS，需要：
1. 使用 Personal Access Token 代替密码
2. 或在 GitHub → Settings → Developer settings → Personal access tokens 创建 Token

### Q: 如何删除远程标签重新发布

```bash
# 删除本地标签
git tag -d v0.1.0

# 删除远程标签
git push origin :refs/tags/v0.1.0

# 重新创建并推送
git tag -a v0.1.0 -m "Release v0.1.0"
git push origin v0.1.0
```
