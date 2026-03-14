#!/bin/bash
# GitHub 仓库连接脚本
# 使用方法:
# 1. 将 YOUR_USERNAME 替换为你的 GitHub 用户名
# 2. 运行: bash GITHUB_CONNECT.sh

# ==================== 配置区域 ====================
# 替换为你的 GitHub 用户名
GITHUB_USERNAME="YOUR_USERNAME"

# 仓库名称（保持默认或修改）
REPO_NAME="ai-workflow-app"

# 使用 HTTPS 还是 SSH (true=SSH, false=HTTPS)
USE_SSH=true

# ==================== 自动生成配置 ====================
if [ "$USE_SSH" = true ]; then
    REMOTE_URL="git@github.com:${GITHUB_USERNAME}/${REPO_NAME}.git"
    echo "使用 SSH 连接: ${REMOTE_URL}"
else
    REMOTE_URL="https://github.com/${GITHUB_USERNAME}/${REPO_NAME}.git"
    echo "使用 HTTPS 连接: ${REMOTE_URL}"
fi

# 检查是否在正确的目录
if [ ! -f "package.json" ]; then
    echo "❌ 错误: 请在 ai-workflow-app 目录下运行此脚本"
    exit 1
fi

# 检查是否已配置远程仓库
current_remote=$(git remote get-url origin 2>/dev/null)
if [ -n "$current_remote" ]; then
    echo "⚠️  已存在远程仓库: ${current_remote}"
    read -p "是否覆盖? (y/N): " confirm
    if [ "$confirm" != "y" ]; then
        echo "已取消"
        exit 0
    fi
    git remote remove origin
fi

# 添加远程仓库
echo ""
echo "🚀 配置远程仓库..."
git remote add origin "${REMOTE_URL}"

# 测试连接
echo ""
echo "🔍 测试连接..."
if [ "$USE_SSH" = true ]; then
    # 测试 SSH 连接
    ssh -T git@github.com 2>&1 | grep -q "successfully authenticated"
    if [ $? -eq 0 ]; then
        echo "✅ SSH 连接成功"
    else
        echo "⚠️  SSH 连接失败，请检查 SSH 密钥配置"
        echo "   指南: https://github.com/settings/keys"
    fi
else
    echo "ℹ️  HTTPS 连接将在推送时提示输入用户名和密码"
fi

# 推送分支
echo ""
echo "📤 推送分支到 GitHub..."
git push -u origin main
git push -u origin develop
git push origin v0.1.0

# 验证
echo ""
echo "✅ 配置完成!"
echo ""
echo "📋 仓库地址:"
echo "   https://github.com/${GITHUB_USERNAME}/${REPO_NAME}"
echo ""
echo "🌿 本地分支:"
git branch -v
echo ""
echo "🏷️  标签:"
git tag -l

echo ""
echo "🎉 接下来:"
echo "   1. 访问 https://github.com/${GITHUB_USERNAME}/${REPO_NAME}"
echo "   2. 点击 Settings → Branches"
echo "   3. 添加分支保护规则（参考 GITHUB_SETUP.md）"
