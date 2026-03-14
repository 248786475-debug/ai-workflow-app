# AI 工作流中心原型

这个目录包含一个可本地运行的 AI 工作流工作台原型，对应以下文档：

- `docs/PRD.md`
- `docs/WIREFRAMES.md`

## 当前实现

- React 19 + TypeScript + Vite 前端
- Tailwind 仪表盘 UI 体系
- 中文界面
- 左侧导航 + 右侧工作区的仪表盘布局
- 亮色 / 暗色 / 跟随系统主题
- 本地 Node 服务持久化到 `data/state.json`
- 本地素材上传写入 `data/uploads`
- 本地导出包写入 `data/exports`
- 浏览器视频节点真实执行接口
- 主页面：
  - 项目
  - 项目概览
  - 素材
  - 流程
  - 产出
  - 日志
  - 模板
  - 运行
  - 连接器
  - 设置
- 本地工作流执行能力：
  - 整条流程执行
  - 单节点重跑
  - 暂停 / 继续 / 取消运行
  - 审核暂停与继续
  - 连接器健康检查
  - 本地产出生成
  - 本地导出包生成
  - 文本节点真实 API 执行
- 视频节点 Playwright / 自定义命令执行
- 浏览器目标预设库（Seedance / Nano Banana / Gemini 网页样板）
- 浏览器目标 CRUD（前端新增 / 编辑 / 复制 / 删除）
- 节点级连接器绑定、启停和顺序调整
- 设置页连接器参数面板，可直接填写 Base URL、API Key、模型与浏览器执行配置
- OpenAI / Gemini 多模型库与节点级模型切换
- OpenAI / Gemini 自定义 Base URL

## 本地运行

在项目目录执行：

```bash
cd "/Volumes/外接/vs code专用/ai-workflow-app"
npm run dev
```

然后在浏览器打开：

`http://127.0.0.1:4173`

说明：

- `npm run dev` 会同时启动前端 Vite dev server 和后端 API watch 进程
- `npm run dev:web` 单独启动前端 HMR
- `npm run dev:api` 单独启动后端 `node --watch`
- `npm run lint` 用于执行前端与后端基础代码检查
- `npm run format:check` 用于检查代码格式
- `npm run validate` 会顺序执行 `check + lint + test + build`
- `npm run test:e2e` 会运行桌面端和小屏布局两套浏览器 E2E
- 如果端口 `4173` 已经被旧进程占用，先结束旧服务后再重新运行

## 真实执行配置

项目已经接入了 OpenAI / Gemini 文本 provider，以及浏览器视频执行器。推荐配置方式是：

1. 直接在应用的“设置 -> 连接器参数 / 浏览器执行配置”里填写并保存
2. 仅在需要批量迁移或兼容旧方案时，再手动编辑本地非敏感配置文件

连接器参数面板现在不会再把已经保存的 API Key 明文回显到前端；界面只显示“已填写 / 未填写”，留空保存时会继续复用已保存的密钥。

### API Key 安全存储

- API Key 不再写入 `data/runtime-config.json`
- macOS 默认写入系统“钥匙串”
- Windows 默认写入当前系统用户的 `DPAPI`
- 其他环境会退回到用户目录下的本地 secrets 文件
- `data/runtime-config.json` 现在只保存 `Base URL / 协议 / 默认模型 / 浏览器配置` 等非敏感参数
- 换一台电脑、换一个系统用户，已保存的 API Key 不会跟着过去；新用户需要在设置页重新填写自己的 key

如果你要手动编辑兼容配置，推荐步骤：

1. 参考 `.env.example` 新建 `.env.local`
2. 只填写非敏感参数，例如默认 `Base URL / 协议 / 模型`
3. 按需启用浏览器执行：
   - 内置 Playwright：设置 `PLAYWRIGHT_CONFIG_PATH`
   - 外部命令连接器：设置 `BROWSER_AUTOMATION_COMMAND`
4. 可选设置默认模型和浏览器参数：
   - `OPENAI_BASE_URL`
   - `OPENAI_API_STYLE`
   - `OPENAI_MODEL`
   - `GEMINI_BASE_URL`
   - `GEMINI_API_STYLE`
   - `GEMINI_MODEL`
   - `PLAYWRIGHT_TARGETS_DIR`
   - `PLAYWRIGHT_DEFAULT_TARGET_ID`
   - `PLAYWRIGHT_HEADLESS`
   - `PLAYWRIGHT_BROWSER_CHANNEL`
   - `PLAYWRIGHT_EXECUTABLE_PATH`
   - `PLAYWRIGHT_USER_DATA_DIR`
   - `BROWSER_AUTOMATION_TIMEOUT_MS`
5. 重新打开本地服务：

```bash
cd "/Volumes/外接/vs code专用/ai-workflow-app"
npm run dev
```

未配置 key 或浏览器执行器时，相关节点会自动回退到本地模拟 / 演示产出，流程仍然可跑通。

当前仓库默认采用的官方最新模型是：

- `OPENAI_MODEL=gpt-5.2`
- `GEMINI_MODEL=gemini-3.1-pro-preview`

同时已接入的模型库还包括：

- OpenAI: `gpt-5.2` / `gpt-5.2-chat-latest` / `gpt-5.2-pro` / `gpt-5-mini` / `gpt-5-nano`
- Gemini: `gemini-3.1-pro-preview` / `gemini-3.1-pro-preview-thinking` / `gemini-3-flash-preview` / `gemini-3.1-flash-lite-preview`

工作流里的“模型库”现在也会统一展示浏览器执行目标：

- 浏览器目标：`Seedance 2.0` / `gemini-3-pro-image-preview` / `Gemini App`
- 在 `video_generation` 节点里切换模型时，会自动同步到对应的浏览器目标入口

说明：

- `gemini-3.1-pro-preview-thinking` 已作为模型库条目加入。
- 在默认官方 Gemini Base URL 下，它会映射到 `gemini-3.1-pro-preview` 执行。
- 如果你使用第三方 Gemini 兼容网关，也可以改成由该网关直接接收这个模型名。

如果你要在图像链路里对齐 Nano Banana Pro，内置浏览器目标预设已经改成：

- `gemini-3-pro-image-preview`

默认 Base URL：

- `OPENAI_BASE_URL=https://api.openai.com/v1`
- `GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta`

协议类型：

- `OPENAI_API_STYLE=openai-responses`
- `GEMINI_API_STYLE=gemini-generate-content`

如果你使用的是“通用网关 Key”，除了改 `BASE_URL`，还要把协议类型一起切到网关支持的格式：

- 官方直连：
  - OpenAI: `OPENAI_BASE_URL=https://api.openai.com/v1` + `OPENAI_API_STYLE=openai-responses`
  - Gemini: `GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta` + `GEMINI_API_STYLE=gemini-generate-content`
- OpenAI 兼容网关：
  - OpenAI: 可改成 `OPENAI_API_STYLE=openai-chat-completions` 或 `openai-responses`
  - Gemini: 如果你的网关也代理 Gemini，可改成 `GEMINI_API_STYLE=openai-chat-completions` 或 `openai-responses`

如果你要接 OpenAI 兼容或 Gemini 兼容网关，可以在设置页的连接器参数弹窗里直接覆盖这些地址和协议类型；`.env.local` 仅作为兼容导入方式保留。

### Playwright 配置示例

项目已提供样板文件：

- `config/browser-automation.example.json`
- `config/browser-targets/seedance-2.json`
- `config/browser-targets/nano-banana-pro.json`
- `config/browser-targets/gemini-web-studio.json`

你可以复制一份并改成自己的选择器配置，例如：

- `targetUrl`：目标工具页面
- `docsUrl`：对应工具的官方文档或帮助页
- `verificationState`：`template / estimated / verified`
- `setupNotes`：首次运行前的登录和准备说明
- `selectors.promptInput`：提示词输入框
- `selectors.uploadInput`：素材上传控件
- `selectors.submitButton`：提交按钮
- `selectors.resultDownloadLink`、`selectors.resultImage` 或 `selectors.resultVideo`：结果抓取入口
- `selectors.statusText`：可选的状态文本

如果目标站点需要登录，建议将 `PLAYWRIGHT_USER_DATA_DIR` 指向本地 profile 目录，这样登录态会保留。

### 多目标预设

现在浏览器连接器不再只依赖单个配置文件。默认会扫描：

- `PLAYWRIGHT_TARGETS_DIR`

目录下的所有 JSON 预设，并在前端里按项目选择当前目标。默认目标由：

- `PLAYWRIGHT_DEFAULT_TARGET_ID`

控制。这样你可以为 `Seedance 2.0`、`Nano Banana Pro`、`Gemini 网页工作台` 维护各自的选择器，而不用在不同项目之间来回改同一个文件。

现在仓库自带的这些预设已经换成官方入口 URL，并附带文档链接、登录要求和准备说明：

- `seedance-2`：即梦 AI / Seedance 2.0
- `nano-banana-pro`：Google AI Studio / Nano Banana
- `gemini-web-studio`：Gemini 网页端

浏览器目标现在有三种验证级别：

- `已验证·自动`：提示词输入和提交控件都已确认，可直接尝试自动执行
- `已验证·半自动`：提示词输入已确认，提交控件仍可能需人工接管
- `已验证·手动`：入口和手动接管路径已确认，但通常仍依赖登录态或人工提交

如果某个目标需要登录，`verified` 只代表“这台机器上的入口 / 选择器 / 手动接管路径已核实”，不代表换电脑后仍可直接使用。

### 在界面里管理浏览器目标

现在可以直接在“设置 -> 浏览器目标库”里完成：

- 新增目标
- 编辑目标
- 复制目标
- 删除目标
- 设置默认目标
- 绑定到当前项目

编辑器使用 JSON 形式保存完整配置，保存后会直接写入：

- `config/browser-targets/<id>.json`

这样你不需要每次都手动去文件夹里找配置文件。

### 浏览器目标调试脚本

项目内置了 3 个调试脚本，用来核对真实页面：

- `node scripts/verify-browser-targets.mjs`
  - 对浏览器目标执行实时校验，并把结果更新回目标配置
- `node scripts/inspect-browser-target.mjs <target-id>`
  - 打开目标页面、执行预设步骤、尝试写入一段测试提示词，并输出可见按钮 / 输入框 / 截图
- `node scripts/run-browser-target-chain.mjs --target <target-id>`
  - 直接跑一次浏览器媒体链路，方便验证自动执行或手动降级链路

调试截图默认写到：

- `data/browser-debug/`

### 自定义命令连接器

如果你不想把页面编排写进项目里，可以设置：

- `BROWSER_AUTOMATION_COMMAND`

服务端会把一段 JSON 写到命令的标准输入。命令成功时，标准输出建议返回：

```json
{
  "provider": "OpenClaw",
  "model": "Seedance 2.0",
  "summary": "视频已生成并下载完成。",
  "output": "任务执行成功。",
  "artifact": {
    "fileName": "seedance-output.mp4",
    "mimeType": "video/mp4",
    "sourcePath": "/absolute/path/to/video.mp4"
  }
}
```

也可以返回 `contentBase64` 代替 `sourcePath`。

## 本地数据

当内置服务运行时：

- 应用状态会同步到 `data/state.json`
- 连接器非敏感配置会同步到 `data/runtime-config.json`
- 上传素材会写入 `data/uploads/<project-id>/`
- 导出包会写入 `data/exports/<project-id>/`

注意：

- `data/runtime-config.json` 不再保存明文 API Key
- 已保存的 API Key 存在当前系统用户的安全存储中，不会自动跟随项目目录迁移

## 当前阶段

目前已经从早期静态原型迁移到 React 仪表盘 UI，并接入了基础真实执行层，但浏览器自动化仍依赖你补齐目标站点选择器或外部命令脚本。

已完成：

- 仪表盘 UI 系统导入
- 主题切换与统一视觉令牌
- 项目创建与编辑
- 本地素材元数据管理与真实上传
- 工作流执行与审核闭环
- 产出查看与首选产出置顶
- 模板保存与复用
- 运行历史
- 连接器状态同步与健康检查
- 浏览器缓存 + 服务端 JSON 同步
- 本地导出包写入
- OpenAI / Gemini 真实文本执行
- 视频节点真实执行接口（Playwright / 外部命令）
- 浏览器多目标预设与项目级切换
- 浏览器目标前端管理与本地 CRUD
- 节点级连接器选择、浏览器目标覆盖、节点启停和顺序调整
- 流程运行的暂停 / 继续 / 取消
- 设置页连接器参数与浏览器执行配置表单

下一步建议：

- 补齐具体站点的 Playwright 选择器和等待策略
- 接入更多视频 / 图像工具的专用连接器模板
- 把异步视频任务改成轮询 / 回调式运行记录
- 再考虑 Tauri 打包与跨电脑安装
