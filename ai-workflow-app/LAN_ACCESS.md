# 局域网访问指南

让其他电脑/手机在同一WiFi下访问你的 ai-workflow-app

## 🏠 方案 1: 同一WiFi/局域网内访问

### 步骤 1: 查看你的电脑IP地址

```bash
# macOS
ifconfig | grep "inet " | grep -v 127.0.0.1

# 或者
ipconfig getifaddr en0
```

你会看到类似 `192.168.1.5` 的地址

### 步骤 2: 启动开发服务器（支持局域网）

```bash
cd "/Volumes/外接/vs code专用/ai-workflow-app"

# 方式 A: 只启动前端（不含后端API）
npm run dev:lan

# 方式 B: 完整启动（前端+后端，推荐）
npm run dev
# 然后修改 scripts/dev.mjs 中的 host 配置
```

### 步骤 3: 其他设备访问

在其他电脑的浏览器输入：
```
http://192.168.1.5:4173
```

（将 192.168.1.5 替换为你实际的IP地址）

---

## ☁️ 方案 2: 部署到云服务器（互联网访问）

### 选项 A: 免费方案

| 平台 | 特点 | 链接 |
|------|------|------|
| **Vercel** | 前端托管，免费，自动部署 | https://vercel.com |
| **Netlify** | 前端托管，免费，功能丰富 | https://netlify.com |
| **Railway** | 全栈部署，免费额度 | https://railway.app |
| **Render** | 免费Web服务 | https://render.com |

**限制**：需要改造后端，不支持本地文件存储

### 选项 B: 自己的服务器

```bash
# 1. 购买云服务器（阿里云/腾讯云/AWS等）

# 2. 服务器上克隆代码
git clone https://github.com/248786475-debug/ai-workflow-app.git
cd ai-workflow-app

# 3. 安装依赖
npm install

# 4. 构建前端
npm run build

# 5. 启动服务
npm start

# 6. 配置Nginx反向代理（推荐）
```

---

## 🔗 方案 3: 内网穿透（临时共享）

不需要服务器，让互联网访问你的本地电脑

### 使用 ngrok（最简单）

```bash
# 1. 安装 ngrok
brew install ngrok

# 2. 注册账号 https://ngrok.com 获取 token
ngrok config add-authtoken YOUR_TOKEN

# 3. 启动项目
npm run dev

# 4. 新终端窗口，启动内网穿透
ngrok http 4173

# 5. 你会得到一个链接，比如：
# https://xxxx.ngrok-free.app
# 任何人都可以访问！
```

### 使用 Cloudflare Tunnel（免费稳定）

```bash
# 1. 安装 cloudflared
brew install cloudflared

# 2. 登录
cloudflared tunnel login

# 3. 创建隧道
cloudflared tunnel create ai-workflow-app

# 4. 运行隧道
cloudflared tunnel run --url http://localhost:4173
```

---

## 📱 各方案对比

| 方案 | 难度 | 成本 | 稳定性 | 适用场景 |
|------|------|------|--------|---------|
| 局域网 | ⭐ 简单 | 免费 | ⭐⭐⭐ 稳定 | 同一WiFi下演示 |
| 云服务器 | ⭐⭐⭐ 复杂 | 付费 | ⭐⭐⭐⭐⭐ 非常稳定 | 长期使用 |
| 内网穿透 | ⭐⭐ 中等 | 免费 | ⭐⭐ 有时不稳定 | 临时分享 |

---

## 🎯 推荐配置

### 快速演示（给同事/朋友看）

```bash
# 使用 ngrok，2分钟搞定
npm run dev
ngrok http 4173
# 分享生成的链接
```

### 正式使用

1. 购买云服务器（阿里云轻量应用服务器 ~50元/月）
2. 部署到服务器
3. 绑定域名
4. 配置 HTTPS

---

## ⚠️ 安全提醒

- **不要**将 `npm run dev` 暴露到互联网（有安全风险）
- 使用 `npm run build` + `npm start` 用于生产环境
- 内网穿透链接是公开的，任何人都能访问，用完即关

---

## 🔧 当前已支持的命令

```bash
# 本地开发（仅本机访问）
npm run dev

# 局域网开发（同一WiFi可访问）
npm run dev:lan

# 生产构建
npm run build

# 生产启动
npm start

# 局域网生产启动
npm run start:lan
```
