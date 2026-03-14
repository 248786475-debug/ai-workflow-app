#!/bin/bash
# GitHub 仓库设置脚本
# 用法: bash setup-github.sh YOUR_GITHUB_USERNAME

set -e

GITHUB_USERNAME=${1:-}

if [ -z "$GITHUB_USERNAME" ]; then
    echo "❌ 请提供 GitHub 用户名"
    echo "用法: bash setup-github.sh YOUR_GITHUB_USERNAME"
    echo ""
    echo "例如:"
    echo "  bash setup-github.sh john-doe"
    exit 1
fi

echo "🚀 开始配置 GitHub 仓库..."
echo ""

# 配置 Git 用户信息
CURRENT_NAME=$(git config user.name)
if [ -z "$CURRENT_NAME" ] || [ "$CURRENT_NAME" = "Developer" ]; then
    echo "📝 配置 Git 用户名: $GITHUB_USERNAME"
    git config user.name "$GITHUB_USERNAME"
fi

CURRENT_EMAIL=$(git config user.email)
if [ -z "$CURRENT_EMAIL" ] || [ "$CURRENT_EMAIL" = "dev@example.com" ]; then
    read -p "请输入你的邮箱: " USER_EMAIL
    if [ -n "$USER_EMAIL" ]; then
        git config user.email "$USER_EMAIL"
    fi
fi

# 检查是否已有远程仓库
if git remote get-url origin >/dev/null 2>&1; then
    echo "⚠️  已存在远程仓库，将覆盖..."
    git remote remove origin
fi

# 添加远程仓库
REMOTE_URL="https://github.com/$GITHUB_USERNAME/ai-workflow-app.git"
echo "🔗 添加远程仓库: $REMOTE_URL"
git remote add origin "$REMOTE_URL"

echo ""
echo "✅ 本地配置完成！"
echo ""
echo "📋 接下来请在 GitHub 上执行:"
echo ""
echo "1. 访问 https://github.com/new"
echo "2. 填写 Repository name: ai-workflow-app"
echo "3. 不要勾选 README、.gitignore 或 license"
echo "4. 点击 Create repository"
echo ""
read -p "完成后按 Enter 继续..."

echo ""
echo "📤 推送代码..."
git checkout main
git push -u origin main
git checkout develop
git push -u origin develop
git checkout main
git tag -a v0.1.0 -m "Release v0.1.0"
git push origin v0.1.0

echo ""
echo "✅ 完成！访问: https://github.com/$GITHUB_USERNAME/ai-workflow-app"
