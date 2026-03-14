const APP = document.querySelector("#app");
const STORAGE_KEY = "ai-workflow-hub-state-v2";
const APP_VERSION = 2;
const RUN_STEP_DELAY = 700;

let appState = loadState();
const runtime = {
  activeExecution: null,
  timers: [],
  toasts: [],
  connectorTimers: [],
  backendStatus: "loading",
  saveTimer: null,
  pendingSave: null
};

const GLOBAL_NAV = [
  { id: "projects", label: "项目", icon: "项目" },
  { id: "templates", label: "模板", icon: "模板" },
  { id: "runs", label: "运行", icon: "运行" },
  { id: "connectors", label: "连接器", icon: "连接" },
  { id: "settings", label: "设置", icon: "设置" }
];

const PROJECT_PAGES = [
  { id: "overview", label: "概览" },
  { id: "assets", label: "素材" },
  { id: "workflow", label: "流程" },
  { id: "outputs", label: "产出" },
  { id: "logs", label: "日志" }
];

const PROJECT_PAGE_SET = new Set(PROJECT_PAGES.map((item) => item.id));

const STATUS_LABELS = {
  active: "进行中",
  complete: "完成",
  completed: "已完成",
  blocked: "阻塞",
  failed: "失败",
  idle: "未开始",
  pending: "待审核",
  queued: "排队中",
  ready: "就绪",
  running: "运行中",
  "needs-fix": "待处理",
  draft: "草稿",
  healthy: "正常",
  warning: "警告",
  "waiting-approval": "等待审核"
};

const LEVEL_LABELS = {
  info: "信息",
  warn: "警告",
  error: "错误"
};

const OUTPUT_FILTER_LABELS = {
  all: "全部",
  text: "文本",
  video: "视频",
  file: "文件"
};

const OUTPUT_TYPE_LABELS = {
  text: "文本",
  video: "视频",
  file: "文件"
};

const LOG_FILTER_LABELS = {
  all: "全部",
  info: "信息",
  warn: "警告"
};

recoverInterruptedState();
ensureState();
render();
initializeApp();

function pad(value) {
  return String(value).padStart(2, "0");
}

function formatDateTime(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatTime(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function uniqueId(prefix) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function createWorkflowNodes() {
  return [
    {
      id: "project_input",
      title: "项目输入",
      type: "输入节点",
      provider: "本地工作区",
      model: "素材库",
      status: "idle",
      summary: "等待整理项目需求和素材。",
      output: "尚未生成标准化变量。",
      prompt: "收集项目需求、整理上传素材，并生成下游提示词可复用的标准变量。",
      retry: "手动",
      approval: "否"
    },
    {
      id: "reference_prompt_generation",
      title: "参考图提示词",
      type: "提示词节点",
      provider: "OpenAI",
      model: "gpt-5.2",
      status: "idle",
      summary: "尚未生成参考图提示词。",
      output: "这里会显示参考图提示词。",
      prompt:
        "根据需求和上传素材生成简洁但视觉细节充足的参考图提示词，保留高级感、材质细节和镜头意图。",
      retry: "自动重试 2 次",
      approval: "可选"
    },
    {
      id: "script_storyboard_generation",
      title: "脚本与分镜",
      type: "脚本节点",
      provider: "Gemini",
      model: "gemini-3.1-pro-preview",
      status: "idle",
      summary: "尚未生成分镜草稿。",
      output: "这里会显示分镜结构。",
      prompt:
        "生成简短的场景结构，包含镜头意图、节奏、机位运动以及旁白或字幕节拍。",
      retry: "自动重试 1 次",
      approval: "是"
    },
    {
      id: "video_prompt_generation",
      title: "视频提示词",
      type: "提示词节点",
      provider: "OpenAI",
      model: "gpt-5.2",
      status: "idle",
      summary: "尚未生成合并后的视频提示词。",
      output: "这里会显示合并后的提示词包。",
      prompt:
        "将参考图提示词和分镜结构合并成一个完整的视频生成提示词，包含镜头、光线、运动、氛围和产品细节描述。",
      retry: "自动重试 2 次",
      approval: "是"
    },
    {
      id: "review_and_edit",
      title: "审核与修改",
      type: "审核节点",
      provider: "人工审核",
      model: "内联编辑器",
      status: "idle",
      summary: "当前没有待审核内容。",
      output: "这里会显示审核通过的提示词包。",
      prompt: "在这里暂停执行，等待操作者审核、修改并确认合并后的提示词包。",
      retry: "手动",
      approval: "必需"
    },
    {
      id: "video_generation",
      title: "视频生成",
      type: "生成节点",
      provider: "浏览器自动化",
      model: "Seedance 2.0 兜底通道",
      status: "idle",
      summary: "尚未提交视频渲染任务。",
      output: "这里会显示视频生成结果。",
      prompt:
        "将审核通过的提示词包和参考素材上传到目标视频工具，提交任务，等待完成后下载结果。",
      retry: "手动或连接器恢复后重试",
      approval: "否"
    },
    {
      id: "export_bundle",
      title: "导出包",
      type: "导出节点",
      provider: "本地工作区",
      model: "打包器",
      status: "idle",
      summary: "尚未导出可移植项目包。",
      output: "这里会显示导出清单。",
      prompt:
        "将选中的产出、提示词版本链路、连接器诊断和运行元数据打包成一个可移植项目包。",
      retry: "自动重试 1 次",
      approval: "否"
    }
  ];
}

function createOutputArtifact({
  id,
  title,
  type,
  node,
  run,
  createdAt,
  provider,
  model,
  preferred,
  summary,
  content,
  publicUrl = null,
  storedPath = null,
  sizeBytes = null,
  mimeType = null
}) {
  return {
    id: id || uniqueId("out"),
    title,
    type,
    node,
    run,
    createdAt,
    provider,
    model,
    preferred: Boolean(preferred),
    summary,
    content,
    publicUrl,
    storedPath,
    sizeBytes,
    mimeType
  };
}

function createPerfumeProject() {
  const workflowNodes = createWorkflowNodes();
  mutateNode(workflowNodes, "project_input", {
    status: "complete",
    summary: "需求已整理为可复用变量。",
    output: "已提取品牌、受众、调性、画幅、CTA 和视觉材质等变量。"
  });
  mutateNode(workflowNodes, "reference_prompt_generation", {
    status: "complete",
    summary: "参考图提示词已定稿到第 3 版。",
    output: "烟熏镜面上的香水瓶、琥珀边缘光、克制的雾气和触感明显的金属反射。"
  });
  mutateNode(workflowNodes, "script_storyboard_generation", {
    status: "complete",
    summary: "分镜已定稿到第 2 版。",
    output: "包含质感开场、瓶身揭示、液体氛围和 CTA 收束的六镜头结构。"
  });
  mutateNode(workflowNodes, "video_prompt_generation", {
    status: "complete",
    summary: "合并后的提示词包已准备完成。",
    output: "已生成包含镜头、光线、转场和节奏要求的完整生产提示词。"
  });
  mutateNode(workflowNodes, "review_and_edit", {
    status: "complete",
    summary: "人工审核已通过合并提示词包。",
    output: "审核版对 CTA 文案做了收紧，并降低了雾气密度。"
  });
  mutateNode(workflowNodes, "video_generation", {
    status: "blocked",
    summary: "下一次渲染前需要先校验浏览器连接器。",
    output: "请先执行连接器健康检查，然后从该节点继续重跑。"
  });
  mutateNode(workflowNodes, "export_bundle", {
    status: "idle",
    summary: "等待新的视频产出后即可导出。",
    output: "导出包将包含提示词、分镜、视频和清单。"
  });

  return {
    id: "proj-01",
    name: "香水故事发布片",
    templateId: "tpl-video-launch",
    templateName: "视频发布流程",
    createdAt: "2026-03-12 08:20",
    updatedAt: "2026-03-12 10:18",
    status: "needs-fix",
    lastRun: "2026-03-12 10:18",
    nextAction: "先校验浏览器连接器，再重跑视频生成节点。",
    brief: {
      goal: "根据香水参考包和品牌需求，制作一支高级感产品发布短片。",
      audience: "25 到 40 岁、偏好高端生活方式内容、以手机观看为主的用户。",
      channel: "竖屏短视频",
      direction: "偏杂志感和电影感，强调触感近景、烟雾转场与克制的超现实运动。"
    },
    assets: [
      {
        id: uniqueId("asset"),
        type: "PDF",
        name: "brand-brief.pdf",
        note: "目标、定位和 CTA"
      },
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "bottle-reference-01.png",
        note: "主视觉瓶身角度参考"
      },
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "moodboard-metal-texture.jpg",
        note: "暖金属高光质感参考"
      },
      {
        id: uniqueId("asset"),
        type: "TXT",
        name: "voiceover-notes.txt",
        note: "节奏和情绪备注"
      }
    ],
    promptVersions: [
      { name: "参考图提示词", version: 3, note: "当前流程默认使用" },
      { name: "分镜草稿", version: 2, note: "修改后已通过" },
      { name: "视频提示词", version: 4, note: "最新合并版本" },
      { name: "审核通过提示词包", version: 2, note: "最近一次人工确认版本" }
    ],
    outputs: [
      createOutputArtifact({
        id: "out-001",
        title: "参考图提示词 v3",
        type: "text",
        node: "reference_prompt_generation",
        run: "run-204",
        createdAt: "2026-03-12 09:58",
        provider: "OpenAI",
        model: "gpt-5.2",
        preferred: false,
        summary: "用于统一调性和材质细节的参考图提示词。",
        content:
          "在烟熏镜面上表现一支高端香水瓶，使用琥珀边缘光、克制雾气和由玻璃微距细节推进到完整轮廓的镜头。整体保持杂志感，突出金属反射与材质触感，避免画面杂乱。"
      }),
      createOutputArtifact({
        id: "out-002",
        title: "分镜草稿 v2",
        type: "text",
        node: "script_storyboard_generation",
        run: "run-204",
        createdAt: "2026-03-12 10:05",
        provider: "Gemini",
        model: "gemini-3.1-pro-preview",
        preferred: false,
        summary: "六镜头结构，已带节奏说明并通过审核。",
        content:
          "镜头 1：抽象金属质感闪烁开场。\n镜头 2：瓶身在细雾中显现。\n镜头 3：瓶盖细节特写，强调边缘光。\n镜头 4：液体光晕在反射底座上流动。\n镜头 5：主视觉居中定格展示。\n镜头 6：品牌语和 CTA 收尾锁版。"
      }),
      createOutputArtifact({
        id: "out-003",
        title: "审核通过提示词包 v2",
        type: "text",
        node: "review_and_edit",
        run: "run-204",
        createdAt: "2026-03-12 10:12",
        provider: "人工审核",
        model: "内联编辑器",
        preferred: true,
        summary: "已通过人工审核，可直接用于视频提交。",
        content:
          "制作一支 20 秒、9:16 画幅的高端香水发布视频。以金属闪烁和烟熏反射开场，推进到玻璃微距细节，再通过克制的雾气揭示瓶身，最后落到居中主视觉和简洁有力的品牌文案与 CTA。整体运动要克制、昂贵、富有触感。"
      }),
      createOutputArtifact({
        id: "out-004",
        title: "视频产出 #2",
        type: "video",
        node: "video_generation",
        run: "run-203",
        createdAt: "2026-03-12 09:14",
        provider: "浏览器自动化",
        model: "Seedance 2.0 兜底通道",
        preferred: true,
        summary: "上一版渲染节奏不错，但 CTA 出现时机稍弱。",
        content: "视频预览占位"
      })
    ],
    recentActivity: [
      {
        time: "10:18",
        title: "视频生成被阻塞",
        note: "浏览器连接器需要先校验。"
      },
      { time: "10:12", title: "审核已完成", note: "CTA 文案已由人工收紧。" },
      {
        time: "10:05",
        title: "分镜已定稿",
        note: "第 2 版已通过，可用于提示词合并。"
      }
    ],
    logs: [
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:18",
        level: "warn",
        message: "浏览器自动化健康检查发现上传选择器发生变化。"
      },
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:12",
        level: "info",
        message: "审核节点完成，已保存审核通过的提示词包。"
      },
      {
        id: uniqueId("log"),
        time: "2026-03-12 10:05",
        level: "info",
        message: "分镜草稿 v2 已生成并标记为通过。"
      },
      {
        id: uniqueId("log"),
        time: "2026-03-12 09:58",
        level: "info",
        message: "已根据标准化变量生成参考图提示词 v3。"
      }
    ]
  };
}

function createWinterProject() {
  const workflowNodes = createWorkflowNodes();
  mutateNode(workflowNodes, "project_input", {
    status: "complete",
    summary: "冬季饮品项目需求已标准化。",
    output: "已提取季节、质感、节奏、CTA 和产品氛围变量。"
  });
  mutateNode(workflowNodes, "reference_prompt_generation", {
    status: "complete",
    summary: "参考图提示词第 1 版已生成。",
    output: "温热饮品、带霜玻璃杯、舒适蒸汽、琥珀背光。"
  });
  mutateNode(workflowNodes, "script_storyboard_generation", {
    status: "blocked",
    summary: "开头镜头缺少足够强的吸引点。",
    output: "分镜草稿在人工审核后被退回。"
  });

  return {
    id: "proj-02",
    name: "冬季饮品短片",
    templateId: "tpl-social-ad",
    templateName: "社媒广告流程",
    createdAt: "2026-03-11 17:10",
    updatedAt: "2026-03-11 18:22",
    status: "needs-fix",
    lastRun: "2026-03-11 18:22",
    nextAction: "先修改分镜开头，再继续重跑。",
    brief: {
      goal: "制作一支温暖治愈的冬季饮品短片，用于推广季节限定新品。",
      audience: "偏好温暖咖啡馆氛围、在社媒刷短视频的普通用户。",
      channel: "15 秒竖屏广告",
      direction: "蒸汽感、玻璃触感、木纹桌面和快速情绪钩子。"
    },
    assets: [
      {
        id: uniqueId("asset"),
        type: "IMG",
        name: "drink-reference.jpg",
        note: "主产品构图参考"
      },
      {
        id: uniqueId("asset"),
        type: "TXT",
        name: "campaign-notes.txt",
        note: "活动优惠与季节文案"
      }
    ],
    promptVersions: [{ name: "参考图提示词", version: 1, note: "初版草稿" }],
    outputs: [
      createOutputArtifact({
        title: "参考图提示词 v1",
        type: "text",
        node: "reference_prompt_generation",
        run: "run-180",
        createdAt: "2026-03-11 18:05",
        provider: "OpenAI",
        model: "gpt-5.2",
        preferred: true,
        summary: "冬季饮品项目的首版参考图提示词。",
        content:
          "一杯温热的季节限定饮品置于有质感的玻璃杯中，蒸汽上升，木桌背景，金色咖啡馆光线，浅景深，突出冷凝水和杯壁触感。"
      })
    ],
    recentActivity: [
      { time: "18:22", title: "分镜被阻塞", note: "开头镜头的吸引力不够强。" }
    ],
    logs: [
      {
        id: uniqueId("log"),
        time: "2026-03-11 18:22",
        level: "warn",
        message: "人工审核退回了分镜草稿，指出开场镜头不够有吸引力。"
      }
    ],
    workflowNodes
  };
}

function createPromptLabProject() {
  return {
    id: "proj-03",
    name: "角色提示词实验室",
    templateId: "tpl-prompt-stack",
    templateName: "提示词堆栈",
    createdAt: "2026-03-12 09:20",
    updatedAt: "2026-03-12 09:20",
    status: "draft",
    lastRun: "仅草稿",
    nextAction: "补充参考素材并明确创意方向。",
    brief: {
      goal: "探索一套面向角色输出的可复用提示词系统。",
      audience: "内部概念探索。",
      channel: "静帧与提示词研究",
      direction: "强调迭代、模块化和风格系统。"
    },
    assets: [],
    promptVersions: [],
    outputs: [],
    recentActivity: [],
    logs: [],
    workflowNodes: createWorkflowNodes()
  };
}

function ensureProjectShape(project) {
  if (!project || typeof project !== "object") {
    return createPromptLabProject();
  }

  if (!Array.isArray(project.assets)) {
    project.assets = [];
  }
  if (!Array.isArray(project.promptVersions)) {
    project.promptVersions = [];
  }
  if (!Array.isArray(project.outputs)) {
    project.outputs = [];
  }
  if (!Array.isArray(project.recentActivity)) {
    project.recentActivity = [];
  }
  if (!Array.isArray(project.logs)) {
    project.logs = [];
  }
  if (
    !Array.isArray(project.workflowNodes) ||
    project.workflowNodes.length === 0
  ) {
    project.workflowNodes = createWorkflowNodes();
  }
  if (!project.brief) {
    project.brief = {
      goal: "",
      audience: "",
      channel: "",
      direction: ""
    };
  }

  return project;
}

function createTemplates() {
  return [
    {
      id: "tpl-video-launch",
      name: "视频发布流程",
      description: "适合从参考素材一路推进到最终宣传视频的产品或品牌发布流程。",
      recommendedFor: "高端产品宣传和品牌发布内容",
      connectors: ["openai", "gemini", "browser"],
      stages: [
        "项目输入",
        "参考图提示词",
        "分镜",
        "视频提示词",
        "审核",
        "视频生成",
        "导出"
      ]
    },
    {
      id: "tpl-social-ad",
      name: "社媒广告流程",
      description: "强调开头吸引力、节奏和 CTA 清晰度的短视频广告流程。",
      recommendedFor: "快速竖屏广告和社媒投放变体",
      connectors: ["openai", "gemini"],
      stages: ["项目输入", "参考图提示词", "分镜", "审核", "导出"]
    },
    {
      id: "tpl-prompt-stack",
      name: "提示词堆栈",
      description:
        "偏研究导向的模板，用于构建分层提示词资产，不强依赖最终视频渲染。",
      recommendedFor: "提示词探索、风格系统和角色实验室",
      connectors: ["openai", "gemini"],
      stages: ["项目输入", "参考图提示词", "分镜", "视频提示词", "审核"]
    }
  ];
}

function createConnectors() {
  return [
    {
      id: "openai",
      name: "OpenAI 接口",
      icon: "OA",
      type: "API 连接器",
      status: "healthy",
      keyState: "已配置",
      lastTest: "2026-03-12 10:12",
      summary: "主要用于提示词生成和多段提示词合成。",
      detail:
        "主要承担参考图提示词生成、视频提示词合成，以及后续结构化输出或图像生成任务。",
      capabilities: ["文本生成", "结构化输出", "图像生成", "长任务执行"],
      diagnostics: ["凭据检查通过", "首选模型可用", "当前无节流告警"]
    },
    {
      id: "gemini",
      name: "Gemini 接口",
      icon: "GM",
      type: "API 连接器",
      status: "healthy",
      keyState: "已配置",
      lastTest: "2026-03-12 10:11",
      summary: "适合长文本分镜扩写和场景拆解。",
      detail:
        "适合长上下文草拟、多输入提示词改写，以及流程中的脚本与分镜变体生成。",
      capabilities: ["长上下文草拟", "场景拆解", "多轮修订", "多模态输入"],
      diagnostics: ["凭据检查通过", "首选模型可用", "长上下文模式可用"]
    },
    {
      id: "browser",
      name: "浏览器自动化",
      icon: "BA",
      type: "兜底连接器",
      status: "warning",
      keyState: "会话已附加",
      lastTest: "2026-03-12 09:42",
      summary: "为没有稳定公开 API 的工具提供兜底接入方式。",
      detail:
        "通过已登录浏览器配置文件执行上传、点击、等待和下载自动化。由于第三方 UI 可能变化，这类连接器应保持隔离。",
      capabilities: [
        "上传文件",
        "执行脚本化界面操作",
        "采集截图",
        "下载产出文件"
      ],
      diagnostics: [
        "登录会话仍然有效",
        "上次运行发现上传选择器变化",
        "下一批任务前需要人工校验"
      ]
    }
  ];
}

function createRuns() {
  return [
    {
      id: "run-204",
      projectId: "proj-01",
      projectName: "香水故事发布片",
      scope: "整条流程",
      status: "blocked",
      startedAt: "2026-03-12 09:56",
      finishedAt: "2026-03-12 10:18",
      currentNodeId: "video_generation",
      summary: "浏览器连接器未校验，流程在视频生成前被阻塞。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词 v3 已保存。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "completed",
          note: "分镜 v2 已通过。"
        },
        {
          nodeId: "video_prompt_generation",
          status: "completed",
          note: "合并提示词包已生成。"
        },
        {
          nodeId: "review_and_edit",
          status: "completed",
          note: "人工审核已保存。"
        },
        {
          nodeId: "video_generation",
          status: "blocked",
          note: "连接器健康检查失败。"
        }
      ]
    },
    {
      id: "run-203",
      projectId: "proj-01",
      projectName: "香水故事发布片",
      scope: "整条流程",
      status: "completed",
      startedAt: "2026-03-12 08:58",
      finishedAt: "2026-03-12 09:14",
      currentNodeId: "export_bundle",
      summary: "上一版渲染已完成，产出可用但还不是最终版本。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词已生成。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "completed",
          note: "分镜已生成。"
        },
        {
          nodeId: "video_prompt_generation",
          status: "completed",
          note: "视频提示词已合并。"
        },
        {
          nodeId: "review_and_edit",
          status: "completed",
          note: "人工审核已保存。"
        },
        {
          nodeId: "video_generation",
          status: "completed",
          note: "视频产出 #2 已下载。"
        }
      ]
    },
    {
      id: "run-180",
      projectId: "proj-02",
      projectName: "冬季饮品短片",
      scope: "整条流程",
      status: "failed",
      startedAt: "2026-03-11 17:58",
      finishedAt: "2026-03-11 18:22",
      currentNodeId: "script_storyboard_generation",
      summary: "首版分镜因开头钩子过弱而在人工审核中被退回。",
      steps: [
        {
          nodeId: "project_input",
          status: "completed",
          note: "需求标准化完成。"
        },
        {
          nodeId: "reference_prompt_generation",
          status: "completed",
          note: "参考图提示词 v1 已保存。"
        },
        {
          nodeId: "script_storyboard_generation",
          status: "failed",
          note: "分镜在审核中被退回。"
        }
      ]
    }
  ];
}

function createDefaultState() {
  const projects = [
    createPerfumeProject(),
    createWinterProject(),
    createPromptLabProject()
  ];
  const templates = createTemplates();
  const connectors = createConnectors();
  const runs = createRuns();

  return {
    version: APP_VERSION,
    ui: {
      page: "projects",
      currentProjectId: projects[0].id,
      selectedNodeId: "video_generation",
      selectedOutputId: projects[0].outputs[0].id,
      compareOutputId: null,
      selectedConnectorId: connectors[2].id,
      selectedRunId: runs[0].id,
      outputFilter: "all",
      logFilter: "all",
      workflowMode: "pipeline",
      modal: null
    },
    data: {
      projects,
      templates,
      connectors,
      runs,
      settings: {
        compactNavigation: false,
        densePanels: false,
        rememberLastProject: true
      }
    }
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultState();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== APP_VERSION) {
      return createDefaultState();
    }
    return parsed;
  } catch (error) {
    return createDefaultState();
  }
}

function saveState() {
  try {
    if (!appState.data.settings.rememberLastProject) {
      const resetState = deepClone(appState);
      resetState.ui.currentProjectId = createDefaultState().ui.currentProjectId;
      resetState.ui.modal = null;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(resetState));
      return;
    }

    const persistable = deepClone(appState);
    persistable.ui.modal = null;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistable));
  } catch (error) {
    // Ignore persistence errors in the prototype.
  }
}

async function initializeApp() {
  try {
    const response = await fetch("/api/state");
    if (response.ok) {
      const serverState = await response.json();
      if (serverState?.version === APP_VERSION) {
        appState = serverState;
      }
      runtime.backendStatus = "ready";
      recoverInterruptedState();
      ensureState();
      render();
      schedulePersist();
      return;
    }

    if (response.status === 404) {
      runtime.backendStatus = "ready";
      schedulePersist();
      render();
      return;
    }

    runtime.backendStatus = "offline";
    toast("后端状态接口响应异常，当前改用浏览器缓存。", "warn");
  } catch (error) {
    runtime.backendStatus = "offline";
    toast("后端存储不可用，当前仅使用浏览器缓存。", "warn");
  }

  render();
}

function buildPersistableState() {
  const persistable = deepClone(appState);
  persistable.ui.modal = null;

  if (!persistable.data.settings.rememberLastProject) {
    persistable.ui.currentProjectId = createDefaultState().ui.currentProjectId;
  }

  return persistable;
}

function schedulePersist() {
  saveState();
  if (runtime.backendStatus !== "ready") {
    return;
  }

  if (runtime.saveTimer) {
    window.clearTimeout(runtime.saveTimer);
  }

  runtime.saveTimer = window.setTimeout(() => {
    runtime.pendingSave = persistStateToServer();
  }, 120);
}

async function persistStateToServer() {
  try {
    const response = await fetch("/api/state", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(buildPersistableState())
    });

    if (!response.ok) {
      runtime.backendStatus = "offline";
    }
  } catch (error) {
    runtime.backendStatus = "offline";
  } finally {
    runtime.pendingSave = null;
  }
}

async function resetServerState() {
  try {
    await fetch("/api/reset", {
      method: "POST"
    });
  } catch (error) {
    runtime.backendStatus = "offline";
  }
}

async function uploadAssetFile(projectId, payload) {
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      projectId,
      ...payload
    })
  });

  if (!response.ok) {
    throw new Error("上传失败");
  }

  const result = await response.json();
  return result.asset;
}

async function exportBundleFile(projectId, fileName, content) {
  if (runtime.backendStatus !== "ready") {
    return null;
  }

  const response = await fetch("/api/export-bundle", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      projectId,
      fileName,
      content
    })
  });

  if (!response.ok) {
    return null;
  }

  const result = await response.json();
  return result.file || null;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const [, base64 = ""] = result.split(",");
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

function recoverInterruptedState() {
  appState.data.projects.forEach((project) => {
    ensureProjectShape(project);
    project.workflowNodes.forEach((node) => {
      if (node.status === "running") {
        node.status = "idle";
        node.summary = "页面刷新后中断，请重新执行该节点。";
        node.output = "执行在完成前被中断。";
      }
    });
  });

  appState.data.runs.forEach((run) => {
    if (run.status === "running" || run.status === "waiting-approval") {
      run.status = "blocked";
      run.finishedAt = formatDateTime();
      run.summary = "运行过程因页面刷新中断，需要手动继续。";
    }
  });
}

function ensureState() {
  if (
    !Array.isArray(appState.data.projects) ||
    appState.data.projects.length === 0
  ) {
    appState = createDefaultState();
  }

  appState.data.projects = appState.data.projects.map((project) =>
    ensureProjectShape(project)
  );
  appState.data.templates = Array.isArray(appState.data.templates)
    ? appState.data.templates
    : createTemplates();
  appState.data.connectors =
    Array.isArray(appState.data.connectors) && appState.data.connectors.length
      ? appState.data.connectors
      : createConnectors();
  appState.data.runs = Array.isArray(appState.data.runs)
    ? appState.data.runs
    : createRuns();
  appState.data.settings = appState.data.settings || {
    compactNavigation: false,
    densePanels: false,
    rememberLastProject: true
  };

  syncAllProjects();

  if (!getCurrentProject()) {
    appState.ui.currentProjectId = appState.data.projects[0].id;
  }

  const project = getCurrentProject();
  if (project) {
    if (
      !project.workflowNodes.some(
        (node) => node.id === appState.ui.selectedNodeId
      )
    ) {
      appState.ui.selectedNodeId = project.workflowNodes[0]?.id || null;
    }

    if (
      !project.outputs.some(
        (output) => output.id === appState.ui.selectedOutputId
      )
    ) {
      appState.ui.selectedOutputId = project.outputs[0]?.id || null;
    }

    if (
      appState.ui.compareOutputId &&
      !project.outputs.some(
        (output) => output.id === appState.ui.compareOutputId
      )
    ) {
      appState.ui.compareOutputId = null;
    }
  }

  if (
    !appState.data.connectors.some(
      (connector) => connector.id === appState.ui.selectedConnectorId
    )
  ) {
    appState.ui.selectedConnectorId = appState.data.connectors[0]?.id || null;
  }

  if (!appState.data.runs.some((run) => run.id === appState.ui.selectedRunId)) {
    appState.ui.selectedRunId = appState.data.runs[0]?.id || null;
  }

  if (
    !PROJECT_PAGE_SET.has(appState.ui.page) &&
    !GLOBAL_NAV.some((item) => item.id === appState.ui.page)
  ) {
    appState.ui.page = "projects";
  }

  if (PROJECT_PAGE_SET.has(appState.ui.page) && !getCurrentProject()) {
    appState.ui.page = "projects";
  }
}

function commit() {
  ensureState();
  render();
  schedulePersist();
}

function syncAllProjects() {
  appState.data.projects.forEach((project) => {
    syncProject(project);
  });
}

function syncProject(project) {
  const latestRun = getLatestRunForProject(project.id);
  project.lastRun = latestRun
    ? latestRun.finishedAt || latestRun.startedAt
    : "仅草稿";
  project.status = deriveProjectStatus(project);
  project.nextAction = deriveNextAction(project);
  project.updatedAt = latestRun
    ? latestRun.finishedAt || latestRun.startedAt
    : project.updatedAt || project.createdAt;
}

function deriveProjectStatus(project) {
  if (
    project.workflowNodes.some(
      (node) => node.status === "blocked" || node.status === "failed"
    )
  ) {
    return "needs-fix";
  }
  if (
    project.outputs.length === 0 &&
    project.workflowNodes.every((node) => node.status === "idle")
  ) {
    return "draft";
  }
  if (project.workflowNodes.every((node) => node.status === "complete")) {
    return "active";
  }
  if (
    project.workflowNodes.some(
      (node) => node.status === "running" || node.status === "pending"
    )
  ) {
    return "active";
  }
  return "active";
}

function deriveNextAction(project) {
  const blocked = project.workflowNodes.find(
    (node) => node.status === "blocked" || node.status === "failed"
  );
  if (blocked) {
    return `先处理“${blocked.title}”，再继续重跑。`;
  }

  const pending = project.workflowNodes.find(
    (node) => node.status === "pending"
  );
  if (pending) {
    return `先审核“${pending.title}”，再继续执行。`;
  }

  const idle = project.workflowNodes.find((node) => node.status === "idle");
  if (idle) {
    return `开始执行“${idle.title}”。`;
  }

  return "检查产出结果，或继续导出项目包。";
}

function mutateNode(nodes, nodeId, patch) {
  const node = nodes.find((item) => item.id === nodeId);
  if (node) {
    Object.assign(node, patch);
  }
}

function getCurrentProject() {
  return (
    appState.data.projects.find(
      (project) => project.id === appState.ui.currentProjectId
    ) || null
  );
}

function getProjectById(projectId) {
  return (
    appState.data.projects.find((project) => project.id === projectId) || null
  );
}

function getCurrentOutputs() {
  const project = getCurrentProject();
  return project ? project.outputs : [];
}

function getCurrentLogs() {
  const project = getCurrentProject();
  return project ? project.logs : [];
}

function getSelectedNode() {
  const project = getCurrentProject();
  return (
    project?.workflowNodes.find(
      (node) => node.id === appState.ui.selectedNodeId
    ) ||
    project?.workflowNodes[0] ||
    null
  );
}

function getSelectedOutput() {
  const outputs = getVisibleOutputs();
  if (!outputs.length) {
    return null;
  }
  return (
    outputs.find((output) => output.id === appState.ui.selectedOutputId) ||
    outputs[0]
  );
}

function getCompareOutput() {
  const project = getCurrentProject();
  if (!project || !appState.ui.compareOutputId) {
    return null;
  }
  return (
    project.outputs.find(
      (output) => output.id === appState.ui.compareOutputId
    ) || null
  );
}

function getSelectedConnector() {
  return (
    appState.data.connectors.find(
      (connector) => connector.id === appState.ui.selectedConnectorId
    ) || null
  );
}

function getSelectedRun() {
  return (
    appState.data.runs.find((run) => run.id === appState.ui.selectedRunId) ||
    null
  );
}

function getVisibleOutputs() {
  const outputs = getCurrentOutputs();
  if (appState.ui.outputFilter === "all") {
    return outputs;
  }
  return outputs.filter((output) => output.type === appState.ui.outputFilter);
}

function getVisibleLogs() {
  const logs = getCurrentLogs();
  if (appState.ui.logFilter === "all") {
    return logs;
  }
  return logs.filter((log) => log.level === appState.ui.logFilter);
}

function getLatestRunForProject(projectId) {
  return appState.data.runs.find((run) => run.projectId === projectId) || null;
}

function getConnector(connectorId) {
  return (
    appState.data.connectors.find(
      (connector) => connector.id === connectorId
    ) || null
  );
}

function getBrowserConnector() {
  return getConnector("browser");
}

function getTemplate(templateId) {
  return (
    appState.data.templates.find((template) => template.id === templateId) ||
    null
  );
}

function getOutputTypeLabel(type) {
  return OUTPUT_TYPE_LABELS[type] || type;
}

function getOutputFilterLabel(filter) {
  return OUTPUT_FILTER_LABELS[filter] || filter;
}

function getLogFilterLabel(filter) {
  return LOG_FILTER_LABELS[filter] || LEVEL_LABELS[filter] || filter;
}

function getNodeTitle(projectId, nodeId) {
  const project = getProjectById(projectId);
  return (
    project?.workflowNodes.find((node) => node.id === nodeId)?.title || nodeId
  );
}

function statusClass(status) {
  return `status-${status}`;
}

function statusChip(status, label = status) {
  const translatedLabel =
    label === status ? STATUS_LABELS[status] || status : label;
  return `<span class="status-chip ${statusClass(status)}">${escapeHtml(translatedLabel)}</span>`;
}

function backendStatusChip() {
  const statusMap = {
    loading: ["pending", "后端加载中"],
    ready: ["healthy", "后端已连接"],
    offline: ["warning", "后端离线"]
  };
  const [status, label] = statusMap[runtime.backendStatus] || [
    "warning",
    "后端状态未知"
  ];
  return statusChip(status, label);
}

function toast(message, tone = "info") {
  const id = uniqueId("toast");
  runtime.toasts.push({ id, message, tone });
  render();
  const timer = window.setTimeout(() => {
    runtime.toasts = runtime.toasts.filter((item) => item.id !== id);
    render();
  }, 3200);
  runtime.timers.push(timer);
}

function closeModal() {
  appState.ui.modal = null;
  commit();
}

function openProjectForm(mode, options = {}) {
  const project = mode === "edit" ? getCurrentProject() : null;
  appState.ui.modal = {
    type: "project-form",
    mode,
    templateId:
      options.templateId ||
      project?.templateId ||
      appState.data.templates[0].id,
    projectId: project?.id || null
  };
  commit();
}

function openAssetForm() {
  appState.ui.modal = {
    type: "asset-form",
    projectId: getCurrentProject()?.id || null
  };
  commit();
}

function openTemplateSaveForm() {
  appState.ui.modal = {
    type: "template-form",
    projectId: getCurrentProject()?.id || null
  };
  commit();
}

function openApprovalModal(execution, approvalText) {
  appState.ui.modal = {
    type: "approval-form",
    projectId: execution.projectId,
    runId: execution.runId,
    nodeId: execution.queue[execution.index],
    draft: approvalText
  };
  commit();
}

function addLog(projectId, level, message) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  if (!project) {
    return;
  }
  project.logs.unshift({
    id: uniqueId("log"),
    time: formatDateTime(),
    level,
    message
  });
  project.logs = project.logs.slice(0, 50);
}

function addActivity(projectId, title, note) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  if (!project) {
    return;
  }
  project.recentActivity.unshift({
    time: formatTime(),
    title,
    note
  });
  project.recentActivity = project.recentActivity.slice(0, 8);
}

function bumpPromptVersion(project, name, note) {
  const existing = project.promptVersions.find((item) => item.name === name);
  if (existing) {
    existing.version += 1;
    existing.note = note;
    return existing.version;
  }

  project.promptVersions.unshift({
    name,
    version: 1,
    note
  });
  return 1;
}

function markOutputPreferred(project, outputId) {
  const selected = project.outputs.find((output) => output.id === outputId);
  if (!selected) {
    return;
  }

  project.outputs.forEach((output) => {
    if (output.type === selected.type) {
      output.preferred = output.id === outputId;
    }
  });
}

function deriveConnectorsForProject(project) {
  const connectorIds = new Set();
  project.workflowNodes.forEach((node) => {
    if (node.provider === "OpenAI") {
      connectorIds.add("openai");
    }
    if (node.provider === "Gemini") {
      connectorIds.add("gemini");
    }
    if (node.provider === "浏览器自动化") {
      connectorIds.add("browser");
    }
  });
  return Array.from(connectorIds);
}

function createProjectFromTemplate({ name, templateId, brief }) {
  const template = getTemplate(templateId) || appState.data.templates[0];
  const projectId = uniqueId("proj");
  const workflowNodes = createWorkflowNodes();

  if (template.id === "tpl-social-ad") {
    mutateNode(workflowNodes, "video_generation", {
      provider: "OpenAI",
      model: "gpt-image-1 / 后续视频供应商",
      prompt: "为短视频广告流程预留的最终媒体生成占位节点。"
    });
  }

  if (template.id === "tpl-prompt-stack") {
    mutateNode(workflowNodes, "video_generation", {
      provider: "浏览器自动化",
      model: "可选",
      prompt: "可选的最终生成节点，该模板主要用于提示词研究和版本沉淀。"
    });
  }

  return {
    id: projectId,
    name,
    templateId: template.id,
    templateName: template.name,
    createdAt: formatDateTime(),
    updatedAt: formatDateTime(),
    status: "draft",
    lastRun: "仅草稿",
    nextAction: "先补充素材，再启动第一次运行。",
    brief,
    assets: [],
    promptVersions: [],
    outputs: [],
    recentActivity: [],
    logs: [],
    workflowNodes
  };
}

function duplicateProject(projectId) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  if (!project) {
    return;
  }
  const copy = deepClone(project);
  copy.id = uniqueId("proj");
  copy.name = `${project.name}（副本）`;
  copy.createdAt = formatDateTime();
  copy.updatedAt = formatDateTime();
  copy.logs.unshift({
    id: uniqueId("log"),
    time: formatDateTime(),
    level: "info",
    message: "项目已在本地完成复制。"
  });
  appState.data.projects.unshift(copy);
  appState.ui.currentProjectId = copy.id;
  appState.ui.page = "overview";
  toast("项目已复制。");
  commit();
}

function createRun(projectId, queue, scope) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  const run = {
    id: uniqueId("run"),
    projectId,
    projectName: project?.name || "未知项目",
    scope,
    status: "running",
    startedAt: formatDateTime(),
    finishedAt: null,
    currentNodeId: queue[0] || null,
    summary:
      scope === "单节点" ? "已开始执行单个节点。" : "已开始执行整条流程。",
    steps: queue.map((nodeId) => ({
      nodeId,
      status: "queued",
      note: "等待执行。"
    }))
  };
  appState.data.runs.unshift(run);
  appState.ui.selectedRunId = run.id;
  return run;
}

function clearExecutionTimers() {
  runtime.timers.forEach((timerId) => window.clearTimeout(timerId));
  runtime.timers = [];
  if (runtime.saveTimer) {
    window.clearTimeout(runtime.saveTimer);
    runtime.saveTimer = null;
  }
}

function getRun(runId) {
  return appState.data.runs.find((run) => run.id === runId) || null;
}

function resetNodesFrom(project, startIndex) {
  project.workflowNodes.slice(startIndex).forEach((node) => {
    node.status = "idle";
    node.summary = `已准备重新执行“${node.title}”。`;
    node.output = "本次重跑尚未生成新结果。";
  });
}

function runWorkflow(projectId, options = {}) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  if (!project) {
    return;
  }

  if (runtime.activeExecution) {
    toast("当前已有运行中的任务。", "warn");
    return;
  }

  const startNodeId = options.startNodeId || project.workflowNodes[0].id;
  const startIndex = project.workflowNodes.findIndex(
    (node) => node.id === startNodeId
  );
  if (startIndex === -1) {
    return;
  }

  const queue =
    options.scope === "single"
      ? [project.workflowNodes[startIndex].id]
      : project.workflowNodes.slice(startIndex).map((node) => node.id);

  if (options.scope !== "single") {
    resetNodesFrom(project, startIndex);
  } else {
    const node = project.workflowNodes[startIndex];
    node.status = "idle";
    node.summary = `已准备重新执行“${node.title}”。`;
    node.output = "本次重跑尚未生成新结果。";
  }

  const run = createRun(
    projectId,
    queue,
    options.scope === "single" ? "单节点" : "整条流程"
  );
  runtime.activeExecution = {
    runId: run.id,
    projectId,
    queue,
    index: 0
  };

  addLog(projectId, "info", `已启动${run.scope}，共 ${queue.length} 个步骤。`);
  addActivity(projectId, "开始执行", `${run.scope} ${run.id} 正在运行。`);
  appState.ui.page = "workflow";
  appState.ui.selectedNodeId = queue[0];
  commit();
  processNextExecutionStep();
}

function processNextExecutionStep() {
  if (!runtime.activeExecution) {
    return;
  }

  const execution = runtime.activeExecution;
  const project = appState.data.projects.find(
    (item) => item.id === execution.projectId
  );
  const run = getRun(execution.runId);
  if (!project || !run) {
    runtime.activeExecution = null;
    return;
  }

  if (execution.index >= execution.queue.length) {
    finishExecution("completed", "流程已成功执行完成。");
    return;
  }

  const nodeId = execution.queue[execution.index];
  const node = project.workflowNodes.find((item) => item.id === nodeId);
  const step = run.steps.find((item) => item.nodeId === nodeId);
  if (!node || !step) {
    execution.index += 1;
    processNextExecutionStep();
    return;
  }

  appState.ui.selectedNodeId = nodeId;
  run.currentNodeId = nodeId;

  if (node.type === "审核节点") {
    node.status = "pending";
    node.summary = "流程继续前需要人工审核。";
    node.output = "请打开审核窗口，必要时修改提示词包后再确认。";
    step.status = "pending";
    step.note = "等待人工审核。";
    run.status = "waiting-approval";
    run.summary = "流程因审核而暂停。";
    const approvalText = buildApprovalDraft(project);
    addLog(project.id, "info", "已打开审核节点，等待人工处理。");
    openApprovalModal(execution, approvalText);
    return;
  }

  if (
    node.id === "video_generation" &&
    getBrowserConnector()?.status !== "healthy"
  ) {
    node.status = "blocked";
    node.summary = "提交视频前需要先校验浏览器连接器。";
    node.output = "请先执行连接器健康检查，再从该节点继续重跑。";
    step.status = "blocked";
    step.note = "被浏览器连接器健康状态阻塞。";
    run.status = "blocked";
    run.finishedAt = formatDateTime();
    run.summary = "浏览器连接器异常，流程在视频生成前被阻塞。";
    addLog(project.id, "warn", "浏览器连接器状态异常，视频生成被阻塞。");
    addActivity(project.id, "流程被阻塞", "继续之前需要先执行连接器健康检查。");
    runtime.activeExecution = null;
    toast("浏览器连接器未恢复前，视频生成无法继续。", "warn");
    commit();
    return;
  }

  node.status = "running";
  node.summary = `正在执行“${node.title}”...`;
  node.output = "正在由本地原型执行器处理。";
  step.status = "running";
  step.note = "执行中。";
  run.status = "running";
  run.summary = `正在执行“${node.title}”。`;
  commit();

  const timer = window.setTimeout(() => {
    completeNodeExecution(project.id, nodeId, run.id);
  }, RUN_STEP_DELAY);
  runtime.timers.push(timer);
}

async function completeNodeExecution(projectId, nodeId, runId) {
  const project = appState.data.projects.find((item) => item.id === projectId);
  const run = getRun(runId);
  if (!project || !run) {
    return;
  }

  const node = project.workflowNodes.find((item) => item.id === nodeId);
  const step = run.steps.find((item) => item.nodeId === nodeId);
  if (!node || !step) {
    return;
  }

  const generated = await generateNodeResult(project, node, runId);
  node.status = "complete";
  node.summary = generated.summary;
  node.output = generated.output;
  step.status = "completed";
  step.note = generated.summary;
  run.summary = generated.summary;

  if (generated.outputArtifact) {
    project.outputs.unshift(generated.outputArtifact);
    appState.ui.selectedOutputId = generated.outputArtifact.id;
    if (generated.outputArtifact.preferred) {
      markOutputPreferred(project, generated.outputArtifact.id);
    }
  }

  if (generated.promptVersionName) {
    const version = bumpPromptVersion(
      project,
      generated.promptVersionName,
      generated.promptVersionNote
    );
    if (generated.outputArtifact && generated.outputArtifact.type === "text") {
      generated.outputArtifact.title = `${generated.outputArtifact.title.split(" v")[0]} v${version}`;
    }
  }

  addLog(projectId, "info", `${node.title}已完成。${generated.summary}`);
  addActivity(
    projectId,
    `${node.title}已完成`,
    generated.activityNote || generated.summary
  );
  commit();

  if (runtime.activeExecution && runtime.activeExecution.runId === runId) {
    runtime.activeExecution.index += 1;
    const timer = window.setTimeout(() => {
      processNextExecutionStep();
    }, 260);
    runtime.timers.push(timer);
  }
}

async function generateNodeResult(project, node, runId) {
  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content || "";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content || "";
  const approved = findLatestOutput(project, "review_and_edit")?.content || "";
  const brief = project.brief;

  if (node.id === "project_input") {
    return {
      summary: "项目需求已整理为可复用变量。",
      output: `已从 ${project.assets.length || 0} 个素材中提取目标、受众、渠道、方向、调性和 CTA 变量。`,
      activityNote: "下游节点已可直接复用这些变量。"
    };
  }

  if (node.id === "reference_prompt_generation") {
    const content = [
      `请为“${brief.goal}”生成一段可直接用于参考图生成的高质量提示词。`,
      `受众：${brief.audience}`,
      `渠道：${brief.channel}`,
      `创意方向：${brief.direction}`,
      "视觉关键词：烟熏反射、材质触感、高级光线控制、克制氛围。"
    ].join(" ");
    return {
      summary: "已根据需求和素材生成参考图提示词。",
      output: "参考图提示词已可用于后续提示词合成。",
      outputArtifact: createOutputArtifact({
        title: "参考图提示词",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: false,
        summary: "当前运行最新生成的参考图提示词。",
        content
      }),
      promptVersionName: "参考图提示词",
      promptVersionNote: "已根据最新标准化需求更新。",
      activityNote: "参考图提示词已随当前项目需求更新。"
    };
  }

  if (node.id === "script_storyboard_generation") {
    const content = [
      "镜头 1：用材质细节和氛围建立产品世界观。",
      "镜头 2：通过缓慢揭示和克制运动引出主角物体。",
      "镜头 3：用边缘光突出局部产品细节和触感。",
      "镜头 4：加入情绪和节奏转场镜头。",
      "镜头 5：以高级、平稳的中心构图完成主视觉展示。",
      "镜头 6：用品牌语、CTA 和最终构图收尾。"
    ].join("\n");
    return {
      summary: "已生成包含六个核心节拍的分镜草稿。",
      output: "场景节奏、镜头语言和流程已可用于提示词合并。",
      outputArtifact: createOutputArtifact({
        title: "分镜草稿",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: false,
        summary: "供人工审核的新分镜草稿。",
        content
      }),
      promptVersionName: "分镜草稿",
      promptVersionNote: "最新自动生成的场景结构。",
      activityNote: "分镜已更新为六镜头节拍结构。"
    };
  }

  if (node.id === "video_prompt_generation") {
    const content = [
      `参考方向：${referencePrompt}`,
      "",
      "场景结构：",
      storyboard,
      "",
      `最终要求：生成一支用于${brief.channel}的作品，整体保持“${brief.direction}”的气质，同时确保节奏高级、产品识别清晰。`
    ].join("\n");
    return {
      summary: "已生成合并后的视频提示词包。",
      output: "当前提示词已同时包含视觉风格和场景结构。",
      outputArtifact: createOutputArtifact({
        title: "视频提示词",
        type: "text",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: false,
        summary: "已为人工审核准备好合并后的视频提示词。",
        content
      }),
      promptVersionName: "视频提示词",
      promptVersionNote: "由最新参考图提示词和分镜合并而成。",
      activityNote: "合并后的提示词包已进入审核前状态。"
    };
  }

  if (node.id === "video_generation") {
    return {
      summary: "已提交视频渲染，并生成本地占位结果。",
      output: "最新视频结果已可在“产出”页查看。",
      outputArtifact: createOutputArtifact({
        title: "视频产出",
        type: "video",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: true,
        summary: "连接器校验通过后生成的最新本地视频占位产物。",
        content: "视频预览占位"
      }),
      activityNote: "本地视频产物已加入产出库。"
    };
  }

  if (node.id === "export_bundle") {
    const content = [
      `项目：${project.name}`,
      `运行：${runId}`,
      `需求：${brief.goal}`,
      `最近一次审核通过提示词：${approved || "暂无"}`,
      `产出数量：${project.outputs.length + 1}`,
      "导出内容：提示词、分镜、产出文件、连接器诊断。"
    ].join("\n");
    const exportedFile = await exportBundleFile(
      project.id,
      `${project.name.replace(/\s+/g, "-").toLowerCase()}-bundle.json`,
      JSON.stringify(
        {
          project: {
            id: project.id,
            name: project.name,
            template: project.templateName
          },
          runId,
          brief,
          outputCount: project.outputs.length + 1,
          generatedAt: formatDateTime(),
          notes: "本地原型导出包"
        },
        null,
        2
      )
    );
    return {
      summary: "已导出可移植项目包清单。",
      output: "导出清单现已出现在产出列表中。",
      outputArtifact: createOutputArtifact({
        title: "导出包",
        type: "file",
        node: node.id,
        run: runId,
        createdAt: formatDateTime(),
        provider: node.provider,
        model: node.model,
        preferred: false,
        summary: "描述本次导出项目包内容的清单文件。",
        content,
        publicUrl: exportedFile?.publicUrl || null,
        storedPath: exportedFile?.storedPath || null,
        mimeType: "application/json"
      }),
      activityNote: "项目导出清单已加入产出列表。"
    };
  }

  return {
    summary: "节点已执行完成。",
    output: "执行已完成。"
  };
}

function buildApprovalDraft(project) {
  const latestVideoPrompt = findLatestOutput(
    project,
    "video_prompt_generation"
  )?.content;
  if (latestVideoPrompt) {
    return latestVideoPrompt;
  }

  const referencePrompt =
    findLatestOutput(project, "reference_prompt_generation")?.content ||
    "暂无参考图提示词。";
  const storyboard =
    findLatestOutput(project, "script_storyboard_generation")?.content ||
    "暂无分镜内容。";
  return [
    "审核提示词包草稿",
    "",
    "参考图提示词：",
    referencePrompt,
    "",
    "分镜：",
    storyboard
  ].join("\n");
}

function findLatestOutput(project, nodeId) {
  return project.outputs.find((output) => output.node === nodeId) || null;
}

function approveCurrentDraft(content) {
  const modal = appState.ui.modal;
  if (!modal || modal.type !== "approval-form") {
    return;
  }

  const execution = runtime.activeExecution;
  const project = appState.data.projects.find(
    (item) => item.id === modal.projectId
  );
  const run = getRun(modal.runId);
  if (!execution || !project || !run) {
    return;
  }

  const node = project.workflowNodes.find((item) => item.id === modal.nodeId);
  const step = run.steps.find((item) => item.nodeId === modal.nodeId);
  if (!node || !step) {
    return;
  }

  const version = bumpPromptVersion(
    project,
    "审核通过提示词包",
    "最新人工审核通过版本。"
  );
  const outputArtifact = createOutputArtifact({
    title: `审核通过提示词包 v${version}`,
    type: "text",
    node: node.id,
    run: run.id,
    createdAt: formatDateTime(),
    provider: node.provider,
    model: node.model,
    preferred: true,
    summary: "经过人工审核并确认通过的提示词包。",
    content
  });

  project.outputs.unshift(outputArtifact);
  markOutputPreferred(project, outputArtifact.id);
  node.status = "complete";
  node.summary = "人工审核已通过合并提示词包。";
  node.output = content.slice(0, 180);
  step.status = "completed";
  step.note = "已保存人工审核结果。";
  run.status = "running";
  run.summary = "审核完成，继续执行后续流程。";
  appState.ui.selectedOutputId = outputArtifact.id;
  appState.ui.modal = null;
  addLog(project.id, "info", "审核节点已完成，审核通过提示词包已保存。");
  addActivity(project.id, "审核已完成", "人工已确认通过合并提示词包。");
  commit();

  runtime.activeExecution.index += 1;
  const timer = window.setTimeout(() => {
    processNextExecutionStep();
  }, 260);
  runtime.timers.push(timer);
}

function rejectCurrentDraft() {
  const modal = appState.ui.modal;
  if (!modal || modal.type !== "approval-form") {
    return;
  }

  const execution = runtime.activeExecution;
  const project = appState.data.projects.find(
    (item) => item.id === modal.projectId
  );
  const run = getRun(modal.runId);
  if (!execution || !project || !run) {
    return;
  }

  const node = project.workflowNodes.find((item) => item.id === modal.nodeId);
  const step = run.steps.find((item) => item.nodeId === modal.nodeId);
  if (node && step) {
    node.status = "blocked";
    node.summary = "审核未通过，请修改上游内容后重试。";
    node.output = "当前草稿已被人工退回。";
    step.status = "failed";
    step.note = "人工审核未通过。";
  }

  run.status = "failed";
  run.finishedAt = formatDateTime();
  run.summary = "审核草稿未通过，流程已停止。";
  appState.ui.modal = null;
  runtime.activeExecution = null;
  addLog(project.id, "warn", "人工审核退回了当前草稿，流程已停止。");
  addActivity(project.id, "审核未通过", "需要先修改提示词包后才能继续。");
  toast("审核未通过，流程已停止并等待修改。", "warn");
  commit();
}

function finishExecution(status, summary) {
  if (!runtime.activeExecution) {
    return;
  }

  const run = getRun(runtime.activeExecution.runId);
  const project = appState.data.projects.find(
    (item) => item.id === runtime.activeExecution.projectId
  );
  if (run) {
    run.status = status;
    run.finishedAt = formatDateTime();
    run.summary = summary;
  }
  if (project) {
    addLog(project.id, "info", summary);
    addActivity(project.id, "执行完成", summary);
  }
  runtime.activeExecution = null;
  toast(summary);
  commit();
}

function testConnector(connectorId) {
  const connector = getConnector(connectorId);
  if (!connector) {
    return;
  }

  connector.status = "running";
  connector.lastTest = formatDateTime();
  commit();

  const timer = window.setTimeout(() => {
    connector.status = "healthy";
    connector.lastTest = formatDateTime();
    connector.diagnostics.unshift(`${formatTime()} 健康检查已通过。`);
    connector.diagnostics = connector.diagnostics.slice(0, 6);
    if (connector.id === "browser") {
      connector.summary = "浏览器会话已通过上传与提交步骤校验。";
      connector.detail =
        "当前浏览器自动化对本地原型流程可用，但这类能力仍应保持隔离，因为第三方页面随时可能发生变化。";
    }
    toast(`${connector.name} 测试成功。`);
    commit();
  }, 900);

  runtime.connectorTimers.push(timer);
}

function testAllConnectors() {
  appState.data.connectors.forEach((connector) => {
    testConnector(connector.id);
  });
}

async function resetDemoData() {
  clearExecutionTimers();
  runtime.activeExecution = null;
  runtime.toasts = [];
  runtime.connectorTimers.forEach((timerId) => window.clearTimeout(timerId));
  runtime.connectorTimers = [];
  await resetServerState();
  appState = createDefaultState();
  saveState();
  runtime.backendStatus =
    runtime.backendStatus === "offline" ? "offline" : "ready";
  schedulePersist();
  render();
}

function render() {
  ensureState();
  const shellClasses = [
    "app-shell",
    appState.data.settings.compactNavigation ? "compact-nav" : "",
    appState.data.settings.densePanels ? "dense-panels" : ""
  ]
    .filter(Boolean)
    .join(" ");

  APP.innerHTML = `
    <div class="${shellClasses}">
      ${renderGlobalNav()}
      <section class="workspace-shell">
        ${renderTopbar()}
        <div class="workspace-body ${isProjectPage() ? "with-project-nav" : ""}">
          ${isProjectPage() ? renderProjectNav() : ""}
          <main class="page">
            ${renderPage()}
          </main>
        </div>
      </section>
    </div>
    ${renderModal()}
    ${renderToasts()}
  `;
}

function isProjectPage() {
  return PROJECT_PAGE_SET.has(appState.ui.page);
}

function renderGlobalNav() {
  return `
    <aside class="global-nav">
      <div class="brand-badge">AH</div>
      ${GLOBAL_NAV.map((item) => {
        const active =
          item.id === "projects"
            ? isProjectPage() || appState.ui.page === "projects"
            : item.id === appState.ui.page;
        return `
          <button class="nav-button ${active ? "active" : ""}" data-action="navigate" data-page="${item.id}">
            <span class="nav-icon">${escapeHtml(item.icon)}</span>
            <span class="nav-label">${escapeHtml(item.label)}</span>
          </button>
        `;
      }).join("")}
    </aside>
  `;
}

function renderTopbar() {
  const config = getTopbarConfig();
  return `
    <header class="topbar">
      <div class="topbar-main">
        <div class="eyebrow">
          <span class="eyebrow-dot"></span>
          <span>${escapeHtml(config.eyebrow)}</span>
        </div>
        <h1>${escapeHtml(config.title)}</h1>
      </div>
      <div class="topbar-actions">
        ${backendStatusChip()}
        ${config.actions}
      </div>
    </header>
  `;
}

function getTopbarConfig() {
  const project = getCurrentProject();

  if (appState.ui.page === "projects") {
    return {
      eyebrow: "工作区 / 项目总览",
      title: "项目总控台",
      actions: `
        ${statusChip("active", `${appState.data.projects.filter((item) => item.status !== "draft").length} 个进行中`)}
        <button class="button ghost" data-action="navigate" data-page="runs">查看运行记录</button>
        <button class="button primary" data-action="open-project-create">新建项目</button>
      `
    };
  }

  if (appState.ui.page === "templates") {
    return {
      eyebrow: "工作区 / 模板",
      title: "可复用流程模板",
      actions: `
        <span class="tag">已保存 ${appState.data.templates.length} 个模板</span>
        ${project ? '<button class="button ghost" data-action="open-template-save">将当前流程存为模板</button>' : ""}
        <button class="button primary" data-action="open-project-create">新建项目</button>
      `
    };
  }

  if (appState.ui.page === "runs") {
    return {
      eyebrow: "运维 / 运行历史",
      title: "流程运行记录",
      actions: `
        ${statusChip("warning", `${appState.data.runs.filter((run) => run.status === "blocked" || run.status === "failed").length} 条待处理`)}
        <button class="button ghost" data-action="navigate" data-page="connectors">检查连接器</button>
      `
    };
  }

  if (appState.ui.page === "connectors") {
    return {
      eyebrow: "运维 / 连接器健康状态",
      title: "供应商连接器",
      actions: `
        ${statusChip("warning", `${appState.data.connectors.filter((connector) => connector.status !== "healthy").length} 个需关注`)}
        <button class="button ghost" data-action="test-all-connectors">测试全部</button>
        <button class="button primary" data-action="navigate" data-page="runs">查看运行记录</button>
      `
    };
  }

  if (appState.ui.page === "settings") {
    return {
      eyebrow: "工作区 / 本地偏好",
      title: "原型设置",
      actions: `
        <span class="tag">本地优先</span>
        <button class="button accent" data-action="reset-demo">重置演示数据</button>
      `
    };
  }

  if (!project) {
    return {
      eyebrow: "工作区",
      title: "AI 工作流中心",
      actions: ""
    };
  }

  const pageTitles = {
    overview: "项目概览",
    assets: "素材库",
    workflow: "流程工作台",
    outputs: "产出审查",
    logs: "项目日志"
  };

  return {
    eyebrow: `${project.name} / ${project.templateName}`,
    title: pageTitles[appState.ui.page] || "项目",
    actions: `
      ${statusChip(project.status, project.status)}
      <span class="tag">${escapeHtml(project.lastRun)}</span>
      ${
        appState.ui.page === "assets"
          ? '<button class="button ghost" data-action="open-asset-create">新增素材</button>'
          : '<button class="button ghost" data-action="open-project-edit">编辑需求</button>'
      }
      <button class="button primary" data-action="run-workflow" data-scope="all">运行流程</button>
    `
  };
}

function renderProjectNav() {
  const project = getCurrentProject();
  if (!project) {
    return "";
  }

  return `
    <aside class="project-nav">
      <section class="project-summary">
        <strong>${escapeHtml(project.name)}</strong>
        <span>${escapeHtml(project.templateName)}</span>
        <div class="button-row" style="margin-top:12px">
          ${statusChip(project.status, project.status)}
        </div>
      </section>
      ${PROJECT_PAGES.map(
        (item) => `
        <button class="project-tab ${item.id === appState.ui.page ? "active" : ""}" data-action="open-project-page" data-page="${item.id}">
          <span>${escapeHtml(item.label)}</span>
        </button>
      `
      ).join("")}
    </aside>
  `;
}

function renderPage() {
  switch (appState.ui.page) {
    case "projects":
      return renderProjectsPage();
    case "overview":
      return renderOverviewPage();
    case "assets":
      return renderAssetsPage();
    case "workflow":
      return renderWorkflowPage();
    case "outputs":
      return renderOutputsPage();
    case "logs":
      return renderLogsPage();
    case "templates":
      return renderTemplatesPage();
    case "runs":
      return renderRunsPage();
    case "connectors":
      return renderConnectorsPage();
    case "settings":
      return renderSettingsPage();
    default:
      return renderProjectsPage();
  }
}

function renderProjectsPage() {
  const activeProjects = appState.data.projects.filter(
    (project) => project.status !== "draft"
  ).length;
  const needsFix = appState.data.projects.filter(
    (project) => project.status === "needs-fix"
  ).length;
  const totalOutputs = appState.data.projects.reduce(
    (count, project) => count + project.outputs.length,
    0
  );

  return `
    <div class="page-grid">
      <section class="metric-grid">
        <article class="stat-card">
          <strong>项目总数</strong>
          <span>${appState.data.projects.length}</span>
        </article>
        <article class="stat-card">
          <strong>进行中项目</strong>
          <span>${activeProjects}</span>
        </article>
        <article class="stat-card">
          <strong>待处理项目</strong>
          <span>${needsFix}</span>
        </article>
        <article class="stat-card">
          <strong>产出总数</strong>
          <span>${totalOutputs}</span>
        </article>
      </section>

      <section class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">项目集合</h2>
            <p class="panel-subtitle">在一个控制台里统一创建、复制并继续本地工作流项目。</p>
          </div>
          <div class="button-row">
            <button class="chip-button ${appState.data.settings.densePanels ? "active" : ""}" data-action="toggle-setting" data-setting="densePanels">紧凑面板</button>
            <button class="button primary" data-action="open-project-create">新建项目</button>
          </div>
        </div>

        <div class="projects-grid">
          ${appState.data.projects.map((project) => renderProjectCard(project)).join("")}
          <article class="quick-create">
            <div class="project-card-header">
              <div>
                <h3>快速创建</h3>
                <p class="meta">从你最常复用的流程结构直接开始。</p>
              </div>
              <span class="tag">模板</span>
            </div>
            <div class="block-stack">
              <div class="mini-card">
                <strong>推荐起点</strong>
                视频发布流程
              </div>
              <div class="mini-card">
                <strong>连接器</strong>
                OpenAI + Gemini + 浏览器兜底
              </div>
            </div>
            <div class="button-row">
              <button class="button accent" data-action="use-template" data-template-id="tpl-video-launch">从模板创建</button>
            </div>
          </article>
        </div>
      </section>

      <section class="detail-layout">
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">最近运行健康度</h2>
              <p class="panel-subtitle">快速查看哪些流程已完成，哪些流程被阻塞。</p>
            </div>
          </div>
          <div class="activity-list">
            ${appState.data.runs
              .slice(0, 4)
              .map(
                (run) => `
              <button class="list-item list-button" data-action="open-run" data-run-id="${run.id}">
                <div>
                  <strong>${escapeHtml(run.projectName)}</strong>
                  <div class="meta">${escapeHtml(run.summary)}</div>
                </div>
                ${statusChip(run.status, run.status)}
              </button>
            `
              )
              .join("")}
          </div>
        </article>
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">模板覆盖范围</h2>
              <p class="panel-subtitle">当前可直接复用的流程底座。</p>
            </div>
            <button class="button small ghost" data-action="navigate" data-page="templates">查看模板</button>
          </div>
          <div class="activity-list">
            ${appState.data.templates
              .map(
                (template) => `
              <div class="list-item">
                <div>
                  <strong>${escapeHtml(template.name)}</strong>
                  <div class="meta">${escapeHtml(template.recommendedFor)}</div>
                </div>
                <span class="tag">${template.stages.length} 步</span>
              </div>
            `
              )
              .join("")}
          </div>
        </article>
      </section>
    </div>
  `;
}

function renderProjectCard(project) {
  return `
    <article class="card project-card">
      <div class="project-card-header">
        <div>
          <h3>${escapeHtml(project.name)}</h3>
          <p class="meta">${escapeHtml(project.templateName)}</p>
        </div>
        ${statusChip(project.status, project.status)}
      </div>
      <div class="content-list">
        <div class="list-item">
          <span class="meta">最近运行</span>
          <strong>${escapeHtml(project.lastRun)}</strong>
        </div>
        <div class="list-item">
          <span class="meta">素材</span>
          <strong>${project.assets.length}</strong>
        </div>
        <div class="list-item">
          <span class="meta">产出</span>
          <strong>${project.outputs.length}</strong>
        </div>
      </div>
      <p class="helper">${escapeHtml(project.nextAction)}</p>
      <div class="button-row">
        <button class="button small primary" data-action="open-project" data-project-id="${project.id}">打开</button>
        <button class="button small ghost" data-action="duplicate-project" data-project-id="${project.id}">复制</button>
      </div>
    </article>
  `;
}

function renderOverviewPage() {
  const project = getCurrentProject();
  if (!project) {
    return renderEmptyState("当前未选择项目。");
  }

  return `
    <div class="page-grid">
      <section class="metric-grid">
        <article class="stat-card">
          <strong>状态</strong>
          <span>${escapeHtml(STATUS_LABELS[project.status] || project.status)}</span>
        </article>
        <article class="stat-card">
          <strong>素材</strong>
          <span>${project.assets.length}</span>
        </article>
        <article class="stat-card">
          <strong>提示词版本</strong>
          <span>${project.promptVersions.length}</span>
        </article>
        <article class="stat-card">
          <strong>产出</strong>
          <span>${project.outputs.length}</span>
        </article>
      </section>

      <section class="overview-grid">
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">需求摘要</h2>
              <p class="panel-subtitle">当前项目的核心方向和目标。</p>
            </div>
            <button class="button small ghost" data-action="open-project-edit">编辑需求</button>
          </div>
          <div class="definition-list">
            <div class="list-item"><span class="meta">目标</span><strong>${escapeHtml(project.brief.goal)}</strong></div>
            <div class="list-item"><span class="meta">受众</span><strong>${escapeHtml(project.brief.audience)}</strong></div>
            <div class="list-item"><span class="meta">渠道</span><strong>${escapeHtml(project.brief.channel)}</strong></div>
            <div class="list-item"><span class="meta">方向</span><strong>${escapeHtml(project.brief.direction)}</strong></div>
          </div>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">参考文件</h2>
              <p class="panel-subtitle">已经映射到当前流程中的本地素材。</p>
            </div>
            <button class="button small ghost" data-action="open-project-page" data-page="assets">管理素材</button>
          </div>
          <div class="asset-list">
            ${
              project.assets.length
                ? project.assets
                    .slice(0, 4)
                    .map(
                      (asset) => `
                  <div class="asset-tile">
                    <div class="asset-icon">${escapeHtml(asset.type)}</div>
                    <div>
                      <strong>${escapeHtml(asset.name)}</strong>
                      <div class="meta">${escapeHtml(asset.note)}</div>
                    </div>
                  </div>
                `
                    )
                    .join("")
                : renderInlineEmpty("还没有添加素材。")
            }
          </div>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">最新产出</h2>
              <p class="panel-subtitle">来自本地运行历史的最新结果。</p>
            </div>
            <button class="button small primary" data-action="open-project-page" data-page="outputs">查看产出</button>
          </div>
          <div class="content-list">
            ${
              project.outputs.length
                ? project.outputs
                    .slice(0, 3)
                    .map(
                      (output) => `
                  <button class="list-item list-button" data-action="open-output" data-output-id="${output.id}">
                    <div>
                      <strong>${escapeHtml(output.title)}</strong>
                      <div class="meta">${escapeHtml(output.summary)}</div>
                    </div>
                    <span class="tag">${escapeHtml(getOutputTypeLabel(output.type))}</span>
                  </button>
                `
                    )
                    .join("")
                : renderInlineEmpty("还没有生成任何产出。")
            }
          </div>
        </article>
      </section>

      <section class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">流程快照</h2>
            <p class="panel-subtitle">主生产链路上各节点的当前状态。</p>
          </div>
          <div class="button-row">
            <button class="button small ghost" data-action="run-workflow" data-scope="all">运行全部</button>
            <button class="button small primary" data-action="open-project-page" data-page="workflow">打开流程</button>
          </div>
        </div>
        <div class="workflow-snapshot">
          ${project.workflowNodes
            .map(
              (node) => `
            <article class="snapshot-step">
              <button class="snapshot-step-inner" data-action="open-node" data-node-id="${node.id}">
                <span class="snapshot-step-label">${escapeHtml(node.type)}</span>
                <strong>${escapeHtml(node.title)}</strong>
                ${statusChip(node.status, node.status)}
              </button>
            </article>
          `
            )
            .join("")}
        </div>
      </section>

      <section class="detail-layout">
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">提示词版本</h2>
              <p class="panel-subtitle">跟踪每个可复用提示词资产的修订次数。</p>
            </div>
          </div>
          <div class="content-list">
            ${
              project.promptVersions.length
                ? project.promptVersions
                    .map(
                      (item) => `
                  <div class="list-item">
                    <div>
                      <strong>${escapeHtml(item.name)}</strong>
                      <div class="meta">${escapeHtml(item.note)}</div>
                    </div>
                    <span class="tag">v${item.version}</span>
                  </div>
                `
                    )
                    .join("")
                : renderInlineEmpty("首次运行后会显示提示词版本。")
            }
          </div>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">最近动态</h2>
              <p class="panel-subtitle">为后续继续工作保留必要上下文。</p>
            </div>
          </div>
          <div class="activity-list">
            ${
              project.recentActivity.length
                ? project.recentActivity
                    .map(
                      (item) => `
                  <div class="list-item">
                    <span class="meta">${escapeHtml(item.time)}</span>
                    <div>
                      <strong>${escapeHtml(item.title)}</strong>
                      <div class="meta">${escapeHtml(item.note)}</div>
                    </div>
                  </div>
                `
                    )
                    .join("")
                : renderInlineEmpty("还没有记录任何动态。")
            }
          </div>
        </article>
      </section>
    </div>
  `;
}

function renderAssetsPage() {
  const project = getCurrentProject();
  if (!project) {
    return renderEmptyState("当前未选择项目。");
  }

  const variableList = [
    `目标: ${project.brief.goal}`,
    `受众: ${project.brief.audience}`,
    `渠道: ${project.brief.channel}`,
    `方向: ${project.brief.direction}`
  ];

  return `
    <div class="page-grid">
      <section class="detail-layout">
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">素材库</h2>
              <p class="panel-subtitle">集中管理参考素材、需求说明和提示词辅助文件的本地元数据。</p>
            </div>
            <button class="button primary" data-action="open-asset-create">新增素材</button>
          </div>
          <div class="asset-board">
            ${
              project.assets.length
                ? project.assets
                    .map(
                      (asset) => `
                  <div class="asset-panel">
                    <div class="asset-icon">${escapeHtml(asset.type)}</div>
                    <div>
                      <strong>${escapeHtml(asset.name)}</strong>
                      <div class="meta">${escapeHtml(asset.note)}</div>
                      ${
                        asset.publicUrl
                          ? `<div class="helper">已存到本地${asset.sizeBytes ? ` • ${Math.max(1, Math.round(asset.sizeBytes / 1024))} KB` : ""}</div>
                           <a class="text-link" href="${escapeHtml(asset.publicUrl)}" target="_blank" rel="noreferrer">打开本地文件</a>`
                          : '<div class="helper">当前仅保留演示素材元数据。</div>'
                      }
                    </div>
                  </div>
                `
                    )
                    .join("")
                : renderInlineEmpty("这个项目还没有登记本地素材。")
            }
          </div>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">标准化变量</h2>
              <p class="panel-subtitle">从需求和素材中提取、可供提示词复用的统一变量。</p>
            </div>
          </div>
          <div class="block-stack">
            ${variableList.map((item) => `<div class="mini-card"><strong>${escapeHtml(item.split(":")[0])}</strong>${escapeHtml(item.split(": ").slice(1).join(": "))}</div>`).join("")}
          </div>
          <p class="footer-note">上传的素材会通过内置 Node 服务写入本地 data/uploads 目录。</p>
        </article>
      </section>
    </div>
  `;
}

function renderWorkflowPage() {
  const project = getCurrentProject();
  const selectedNode = getSelectedNode();
  if (!project || !selectedNode) {
    return renderEmptyState("当前未选择项目。");
  }

  return `
    <div class="page-grid">
      <section class="workspace-layout">
        <aside class="workspace-left block-stack">
          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">变量</h2>
                <p class="panel-subtitle">所有节点都可直接读取的标准化变量。</p>
              </div>
            </div>
            <div>
              <span class="variable-chip">目标</span>
              <span class="variable-chip">受众</span>
              <span class="variable-chip">渠道</span>
              <span class="variable-chip">方向</span>
              <span class="variable-chip">素材</span>
            </div>
          </article>

          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">当前流程可见素材</h2>
                <p class="panel-subtitle">本次执行链路可以直接引用的参考包。</p>
              </div>
            </div>
            <div class="block-stack">
              ${
                project.assets.length
                  ? project.assets
                      .map(
                        (asset) => `
                    <div class="mini-card">
                      <strong>${escapeHtml(asset.name)}</strong>
                      <div class="meta">${escapeHtml(asset.note)}</div>
                    </div>
                  `
                      )
                      .join("")
                  : renderInlineEmpty("建议先补充素材，再执行首次完整流程。")
              }
            </div>
          </article>

          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">提示词工具包</h2>
                <p class="panel-subtitle">用于风格、节奏和导出说明的可复用块。</p>
              </div>
            </div>
            <div class="block-stack">
              <div class="mini-card">
                <strong>风格块</strong>
                高级打光、可触材质感、克制氛围。
              </div>
              <div class="mini-card">
                <strong>镜头语法</strong>
                使用简短场景标签、明确机位动词和清晰运动提示。
              </div>
              <div class="mini-card">
                <strong>导出说明</strong>
                包含提示词链路、连接器诊断和首选产出信息。
              </div>
            </div>
          </article>
        </aside>

        <section class="workspace-center">
          <article class="panel">
            <div class="pipeline-toolbar">
              <div>
                <h2 class="panel-title">执行流程</h2>
                <p class="panel-subtitle">可以本地运行整条链路，也可以在修改后单独重跑某一步。</p>
              </div>
              <div class="button-row">
                <button class="chip-button ${appState.ui.workflowMode === "pipeline" ? "active" : ""}" data-action="set-workflow-mode" data-mode="pipeline">管线视图</button>
                <button class="chip-button ${appState.ui.workflowMode === "canvas" ? "active" : ""}" data-action="set-workflow-mode" data-mode="canvas">画布视图</button>
                <button class="button ghost" data-action="open-template-save">保存为模板</button>
                <button class="button primary" data-action="run-workflow" data-scope="all">运行全部</button>
              </div>
            </div>
            <div class="pipeline-flow ${appState.ui.workflowMode === "canvas" ? "canvas-flow" : ""}">
              ${project.workflowNodes.map((node) => renderNodeCard(node)).join("")}
            </div>
          </article>

          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">执行控制台</h2>
                <p class="panel-subtitle">当前项目的运行日志和面向操作者的诊断信息。</p>
              </div>
              <div class="button-row">
                <button class="button small ghost" data-action="open-project-page" data-page="logs">查看日志</button>
                <button class="button small ghost" data-action="navigate" data-page="connectors">检查连接器</button>
              </div>
            </div>
            <div class="logs-panel">
              ${getCurrentLogs()
                .slice(0, 5)
                .map(
                  (log) => `
                <div class="log-row">
                  <strong>${escapeHtml(log.time.split(" ")[1] || log.time)}</strong>
                  ${statusChip(log.level === "warn" ? "warning" : log.level === "error" ? "failed" : "healthy", LEVEL_LABELS[log.level] || log.level)}
                  <span>${escapeHtml(log.message)}</span>
                </div>
              `
                )
                .join("")}
            </div>
          </article>
        </section>

        <aside class="workspace-right">
          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">节点检查器</h2>
                <p class="panel-subtitle">查看所选节点的供应商、提示词、重试策略和最新输出。</p>
              </div>
              <button class="button small ghost" data-action="run-workflow" data-scope="single" data-node-id="${selectedNode.id}">运行节点</button>
            </div>

            <section class="inspector-section">
              <h4>摘要</h4>
              <div class="value-box">
                <strong>${escapeHtml(selectedNode.title)}</strong>
                <div class="meta">${escapeHtml(selectedNode.type)}</div>
                <div class="button-row" style="margin-top:12px">
                  ${statusChip(selectedNode.status, selectedNode.status)}
                  <span class="tag">${escapeHtml(selectedNode.provider)}</span>
                </div>
              </div>
            </section>

            <section class="inspector-section">
              <h4>配置</h4>
              <div class="value-box">
                <div class="list-item"><span class="meta">供应商</span><strong>${escapeHtml(selectedNode.provider)}</strong></div>
                <div class="list-item"><span class="meta">模型</span><strong>${escapeHtml(selectedNode.model)}</strong></div>
                <div class="list-item"><span class="meta">重试</span><strong>${escapeHtml(selectedNode.retry)}</strong></div>
                <div class="list-item"><span class="meta">审核</span><strong>${escapeHtml(selectedNode.approval)}</strong></div>
              </div>
            </section>

            <section class="inspector-section">
              <h4>提示词</h4>
              <div class="prompt-box">${escapeHtml(selectedNode.prompt)}</div>
            </section>

            <section class="inspector-section">
              <h4>最新输出</h4>
              <div class="preview-box">${escapeHtml(selectedNode.output)}</div>
            </section>

            <div class="button-row">
              <button class="button ghost" data-action="open-project-page" data-page="outputs">查看产出</button>
              ${
                selectedNode.type === "审核节点" &&
                selectedNode.status === "pending"
                  ? '<button class="button ghost" data-action="reopen-approval">继续审核</button>'
                  : ""
              }
              ${selectedNode.id === "video_generation" ? '<button class="button accent" data-action="navigate" data-page="connectors">修复连接器</button>' : ""}
            </div>
          </article>
        </aside>
      </section>
    </div>
  `;
}

function renderNodeCard(node) {
  return `
    <article class="node-card ${node.id === appState.ui.selectedNodeId ? "active" : ""}">
      <div class="node-card-header">
        <div>
          <div class="node-type">${escapeHtml(node.type)}</div>
          <h3>${escapeHtml(node.title)}</h3>
        </div>
        ${statusChip(node.status, node.status)}
      </div>
      <p class="meta">${escapeHtml(node.provider)} • ${escapeHtml(node.model)}</p>
      <div class="node-output">${escapeHtml(node.summary)}</div>
      <div class="button-row">
        <button class="button small ghost" data-action="open-node" data-node-id="${node.id}">查看</button>
        <button class="button small primary" data-action="run-workflow" data-scope="single" data-node-id="${node.id}">运行节点</button>
      </div>
    </article>
  `;
}

function renderOutputsPage() {
  const project = getCurrentProject();
  const selectedOutput = getSelectedOutput();
  const compareOutput = getCompareOutput();
  if (!project) {
    return renderEmptyState("当前未选择项目。");
  }

  return `
    <div class="page-grid">
      <section class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">产出审查</h2>
            <p class="panel-subtitle">按工作流链路查看生成的文本、视频和导出包结果。</p>
          </div>
          <div class="filter-row">
            ${["all", "text", "video", "file"]
              .map(
                (filter) => `
              <button class="chip-button ${appState.ui.outputFilter === filter ? "active" : ""}" data-action="set-output-filter" data-filter="${filter}">
                ${escapeHtml(getOutputFilterLabel(filter))}
              </button>
            `
              )
              .join("")}
            <button class="button primary" data-action="run-workflow" data-scope="all">再次运行</button>
          </div>
        </div>

        <div class="outputs-layout">
          <aside class="outputs-list">
            ${
              getVisibleOutputs().length
                ? getVisibleOutputs()
                    .map(
                      (output) => `
                  <article class="output-item ${selectedOutput?.id === output.id ? "active" : ""}">
                    <div class="output-item-header">
                      <div>
                        <h3>${escapeHtml(output.title)}</h3>
                        <p class="meta">${escapeHtml(output.run)} • ${escapeHtml(getOutputTypeLabel(output.type))}</p>
                      </div>
                      ${output.preferred ? '<span class="tag">首选</span>' : ""}
                    </div>
                    <p class="helper">${escapeHtml(output.summary)}</p>
                    <div class="button-row">
                      <button class="button small ghost" data-action="open-output" data-output-id="${output.id}">打开</button>
                      <button class="button small ghost" data-action="toggle-compare-output" data-output-id="${output.id}">
                        ${appState.ui.compareOutputId === output.id ? "取消对比" : "对比"}
                      </button>
                    </div>
                  </article>
                `
                    )
                    .join("")
                : renderInlineEmpty("当前筛选条件下没有匹配的产出。")
            }
          </aside>

          <section class="output-preview-layout">
            ${selectedOutput ? renderSelectedOutput(selectedOutput, compareOutput) : renderEmptyState("当前未选择产出。")}
          </section>
        </div>
      </section>
    </div>
  `;
}

function renderSelectedOutput(selectedOutput, compareOutput) {
  return `
    <article class="panel">
      <div class="panel-title-row">
        <div>
          <h2 class="panel-title">${escapeHtml(selectedOutput.title)}</h2>
          <p class="panel-subtitle">${escapeHtml(selectedOutput.provider)} • ${escapeHtml(selectedOutput.model)} • ${escapeHtml(selectedOutput.createdAt)}</p>
        </div>
        <div class="button-row">
          <button class="button ghost" data-action="open-node" data-node-id="${selectedOutput.node}">打开节点</button>
          <button class="button ghost" data-action="pin-output" data-output-id="${selectedOutput.id}">设为首选</button>
          ${selectedOutput.publicUrl ? `<a class="button ghost" href="${escapeHtml(selectedOutput.publicUrl)}" target="_blank" rel="noreferrer">打开文件</a>` : ""}
          <button class="button accent" data-action="run-workflow" data-scope="single" data-node-id="${selectedOutput.node}">重跑来源节点</button>
        </div>
      </div>
      ${compareOutput && compareOutput.id !== selectedOutput.id ? renderCompareOutputs(selectedOutput, compareOutput) : renderOutputPreview(selectedOutput)}
    </article>
    <section class="detail-layout">
      <article class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">元数据</h2>
            <p class="panel-subtitle">每个产出都和它的运行记录及来源节点保持绑定。</p>
          </div>
        </div>
        <div class="definition-list">
          <div class="list-item"><span class="meta">节点</span><strong>${escapeHtml(getNodeTitle(getCurrentProject()?.id, selectedOutput.node))}</strong></div>
          <div class="list-item"><span class="meta">运行</span><strong>${escapeHtml(selectedOutput.run)}</strong></div>
          <div class="list-item"><span class="meta">供应商</span><strong>${escapeHtml(selectedOutput.provider)}</strong></div>
          <div class="list-item"><span class="meta">模型</span><strong>${escapeHtml(selectedOutput.model)}</strong></div>
          <div class="list-item"><span class="meta">创建时间</span><strong>${escapeHtml(selectedOutput.createdAt)}</strong></div>
          ${selectedOutput.storedPath ? `<div class="list-item"><span class="meta">存储路径</span><strong>${escapeHtml(selectedOutput.storedPath)}</strong></div>` : ""}
        </div>
      </article>
      <article class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">审查操作</h2>
            <p class="panel-subtitle">本地筛选、置顶和对比辅助工具。</p>
          </div>
        </div>
        <div class="button-row">
          <button class="button small ghost" data-action="toggle-compare-output" data-output-id="${selectedOutput.id}">
            ${appState.ui.compareOutputId === selectedOutput.id ? "停止对比" : "对比这个产出"}
          </button>
          <button class="button small ghost" data-action="pin-output" data-output-id="${selectedOutput.id}">设为首选</button>
        </div>
        <p class="footer-note">${escapeHtml(selectedOutput.summary)}</p>
      </article>
    </section>
  `;
}

function renderOutputPreview(output) {
  if (output.type === "text" || output.type === "file") {
    return `
      <div class="output-text-view">
        ${escapeHtml(output.content)}
        ${output.publicUrl ? `\n\n打开本地文件：${escapeHtml(output.publicUrl)}` : ""}
      </div>
    `;
  }

  return `
    <div class="hero-preview ${escapeHtml(output.type)}">
      <div class="hero-preview-content">
        <span class="hero-label">${escapeHtml(output.type === "video" ? "视频预览" : "媒体预览")}</span>
        <div class="play-ring">${escapeHtml(output.type === "video" ? "播放" : "文件")}</div>
        <div class="meta" style="color:#ffffff; max-width:420px;">这里是 ${escapeHtml(output.title)} 的原型预览区域。</div>
      </div>
    </div>
  `;
}

function renderCompareOutputs(left, right) {
  return `
    <div class="output-compare">
      <div class="compare-card">
        <div class="compare-header">
          <strong>${escapeHtml(left.title)}</strong>
          <span class="tag">当前版本</span>
        </div>
        ${renderOutputPreview(left)}
      </div>
      <div class="compare-card">
        <div class="compare-header">
          <strong>${escapeHtml(right.title)}</strong>
          <button class="button small ghost" data-action="toggle-compare-output" data-output-id="${right.id}">清除</button>
        </div>
        ${renderOutputPreview(right)}
      </div>
    </div>
  `;
}

function renderLogsPage() {
  const project = getCurrentProject();
  if (!project) {
    return renderEmptyState("当前未选择项目。");
  }

  return `
    <div class="page-grid">
      <section class="panel">
        <div class="panel-title-row">
          <div>
            <h2 class="panel-title">项目日志</h2>
            <p class="panel-subtitle">记录当前项目的操作轨迹和运行情况。</p>
          </div>
          <div class="filter-row">
            ${["all", "info", "warn"]
              .map(
                (filter) => `
              <button class="chip-button ${appState.ui.logFilter === filter ? "active" : ""}" data-action="set-log-filter" data-filter="${filter}">
                ${escapeHtml(getLogFilterLabel(filter))}
              </button>
            `
              )
              .join("")}
          </div>
        </div>
        <div class="logs-panel">
          ${
            getVisibleLogs().length
              ? getVisibleLogs()
                  .map(
                    (log) => `
                <div class="log-row">
                  <strong>${escapeHtml(log.time)}</strong>
                  ${statusChip(log.level === "warn" ? "warning" : "healthy", LEVEL_LABELS[log.level] || log.level)}
                  <span>${escapeHtml(log.message)}</span>
                </div>
              `
                  )
                  .join("")
              : renderInlineEmpty("当前筛选条件下没有匹配日志。")
          }
        </div>
      </section>
    </div>
  `;
}

function renderTemplatesPage() {
  return `
    <div class="page-grid">
      <section class="connector-grid">
        ${appState.data.templates
          .map(
            (template) => `
          <article class="connector-card">
            <div class="connector-card-header">
              <div>
                <h3>${escapeHtml(template.name)}</h3>
                <p class="meta">${escapeHtml(template.recommendedFor)}</p>
              </div>
              <span class="tag">${template.stages.length} 步</span>
            </div>
            <p class="helper">${escapeHtml(template.description)}</p>
            <div class="capability-list">
              ${template.stages.map((stage) => `<span>${escapeHtml(stage)}</span>`).join("")}
            </div>
            <div class="button-row" style="margin-top:16px">
              <button class="button small primary" data-action="use-template" data-template-id="${template.id}">使用模板</button>
            </div>
          </article>
        `
          )
          .join("")}
      </section>
    </div>
  `;
}

function renderRunsPage() {
  const selectedRun = getSelectedRun();
  return `
    <div class="page-grid">
      <section class="runs-layout">
        <aside class="run-list">
          ${appState.data.runs
            .map(
              (run) => `
            <article class="run-card ${selectedRun?.id === run.id ? "active" : ""}">
              <div class="project-card-header">
                <div>
                  <h3>${escapeHtml(run.projectName)}</h3>
                  <p class="meta">${escapeHtml(run.startedAt)}</p>
                </div>
                ${statusChip(run.status, run.status)}
              </div>
              <p class="helper">${escapeHtml(run.summary)}</p>
              <div class="button-row">
                <button class="button small ghost" data-action="open-run" data-run-id="${run.id}">查看</button>
                <button class="button small primary" data-action="open-project-from-run" data-project-id="${run.projectId}">打开项目</button>
              </div>
            </article>
          `
            )
            .join("")}
        </aside>

        <section>
          ${selectedRun ? renderRunDetails(selectedRun) : renderEmptyState("当前未选择运行记录。")}
        </section>
      </section>
    </div>
  `;
}

function renderRunDetails(run) {
  return `
    <article class="panel">
      <div class="panel-title-row">
        <div>
          <h2 class="panel-title">${escapeHtml(run.projectName)}</h2>
          <p class="panel-subtitle">${escapeHtml(run.scope)} • ${escapeHtml(run.startedAt)}${run.finishedAt ? ` 至 ${escapeHtml(run.finishedAt)}` : ""}</p>
        </div>
        ${statusChip(run.status, run.status)}
      </div>
      <div class="definition-list">
        <div class="list-item"><span class="meta">运行 ID</span><strong>${escapeHtml(run.id)}</strong></div>
        <div class="list-item"><span class="meta">当前节点</span><strong>${escapeHtml(run.currentNodeId ? getNodeTitle(run.projectId, run.currentNodeId) : "无")}</strong></div>
        <div class="list-item"><span class="meta">摘要</span><strong>${escapeHtml(run.summary)}</strong></div>
      </div>
      <section class="inspector-section">
        <h4>步骤</h4>
        <div class="run-steps">
          ${run.steps
            .map(
              (step) => `
            <div class="list-item">
              <div>
                <strong>${escapeHtml(getNodeTitle(run.projectId, step.nodeId))}</strong>
                <div class="meta">${escapeHtml(step.note)}</div>
              </div>
              ${statusChip(step.status, step.status)}
            </div>
          `
            )
            .join("")}
        </div>
      </section>
    </article>
  `;
}

function renderConnectorsPage() {
  const selectedConnector = getSelectedConnector();
  return `
    <div class="page-grid">
      <section class="connector-grid">
        ${appState.data.connectors
          .map(
            (connector) => `
          <article class="connector-card ${selectedConnector?.id === connector.id ? "active" : ""}">
            <div class="connector-card-header">
              <div style="display:grid; grid-template-columns:44px minmax(0,1fr); gap:12px; align-items:center;">
                <div class="connector-icon">${escapeHtml(connector.icon)}</div>
                <div>
                  <h3>${escapeHtml(connector.name)}</h3>
                  <p class="meta">${escapeHtml(connector.type)}</p>
                </div>
              </div>
              ${statusChip(connector.status, connector.status)}
            </div>
            <p class="helper">${escapeHtml(connector.summary)}</p>
            <div class="content-list">
              <div class="list-item"><span class="meta">凭据</span><strong>${escapeHtml(connector.keyState)}</strong></div>
              <div class="list-item"><span class="meta">最近测试</span><strong>${escapeHtml(connector.lastTest)}</strong></div>
            </div>
            <div class="button-row">
              <button class="button small ghost" data-action="open-connector" data-connector-id="${connector.id}">查看</button>
              <button class="button small primary" data-action="test-connector" data-connector-id="${connector.id}">测试</button>
            </div>
          </article>
        `
          )
          .join("")}
      </section>

      ${
        selectedConnector
          ? `
        <section class="detail-layout">
          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">${escapeHtml(selectedConnector.name)}</h2>
                <p class="panel-subtitle">${escapeHtml(selectedConnector.type)}</p>
              </div>
              ${statusChip(selectedConnector.status, selectedConnector.status)}
            </div>
            <div class="value-box">
              <strong>连接器职责</strong>
              <p class="meta">${escapeHtml(selectedConnector.detail)}</p>
            </div>
            <section class="inspector-section">
              <h4>能力</h4>
              <div class="capability-list">
                ${selectedConnector.capabilities.map((capability) => `<span>${escapeHtml(capability)}</span>`).join("")}
              </div>
            </section>
          </article>

          <article class="panel">
            <div class="panel-title-row">
              <div>
                <h2 class="panel-title">诊断</h2>
                <p class="panel-subtitle">自动化运行前用于判断健康度的细节信息。</p>
              </div>
            </div>
            <div class="activity-list">
              ${selectedConnector.diagnostics
                .map(
                  (item) => `
                <div class="list-item"><strong>${escapeHtml(item)}</strong></div>
              `
                )
                .join("")}
            </div>
            <div class="button-row" style="margin-top:16px">
              <button class="button small ghost" data-action="test-connector" data-connector-id="${selectedConnector.id}">执行健康检查</button>
              <button class="button small primary" data-action="navigate" data-page="runs">查看运行记录</button>
            </div>
          </article>
        </section>
      `
          : ""
      }
    </div>
  `;
}

function renderSettingsPage() {
  return `
    <div class="page-grid">
      <section class="setting-grid">
        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">布局</h2>
              <p class="panel-subtitle">这个原型在本地浏览时的界面偏好。</p>
            </div>
          </div>
          <div class="setting-list">
            ${renderSettingRow("紧凑导航", "compactNavigation", appState.data.settings.compactNavigation)}
            ${renderSettingRow("紧凑面板", "densePanels", appState.data.settings.densePanels)}
          </div>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">持久化</h2>
              <p class="panel-subtitle">控制刷新后本地状态的保留方式。</p>
            </div>
          </div>
          <div class="setting-list">
            ${renderSettingRow("记住上次项目", "rememberLastProject", appState.data.settings.rememberLastProject)}
          </div>
          <p class="footer-note">后端状态：${escapeHtml(runtime.backendStatus === "ready" ? "已连接" : runtime.backendStatus === "loading" ? "加载中" : "离线")}。浏览器会缓存状态，且在本地服务可用时同步到 data/state.json。</p>
        </article>

        <article class="panel">
          <div class="panel-title-row">
            <div>
              <h2 class="panel-title">重置</h2>
              <p class="panel-subtitle">只有在你要恢复演示初始状态时才使用这个操作。</p>
            </div>
          </div>
          <div class="button-row">
            <button class="button accent" data-action="reset-demo">重置演示数据</button>
          </div>
        </article>
      </section>
    </div>
  `;
}

function renderSettingRow(label, settingKey, value) {
  return `
    <div class="setting-row">
      <div>
        <strong>${escapeHtml(label)}</strong>
        <div class="meta">${value ? "已启用" : "已关闭"}</div>
      </div>
      <button class="chip-button ${value ? "active" : ""}" data-action="toggle-setting" data-setting="${settingKey}">
        ${value ? "开" : "关"}
      </button>
    </div>
  `;
}

function renderEmptyState(text) {
  return `<div class="empty-state">${escapeHtml(text)}</div>`;
}

function renderInlineEmpty(text) {
  return `<div class="empty-inline">${escapeHtml(text)}</div>`;
}

function renderModal() {
  const modal = appState.ui.modal;
  if (!modal) {
    return "";
  }

  if (modal.type === "project-form") {
    return renderProjectFormModal(modal);
  }

  if (modal.type === "asset-form") {
    return renderAssetFormModal();
  }

  if (modal.type === "template-form") {
    return renderTemplateFormModal();
  }

  if (modal.type === "approval-form") {
    return renderApprovalModal(modal);
  }

  return "";
}

function renderProjectFormModal(modal) {
  const project = modal.mode === "edit" ? getCurrentProject() : null;
  const brief = project?.brief || {
    goal: "",
    audience: "",
    channel: "",
    direction: ""
  };

  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2>${escapeHtml(modal.mode === "edit" ? "编辑项目" : "新建项目")}</h2>
            <p class="panel-subtitle">在运行流程之前先整理并保存本地需求。</p>
          </div>
          <button class="button ghost" data-action="close-modal">关闭</button>
        </div>
        <form data-form="project-form">
          <div class="form-grid">
            <div class="field">
              <label for="project-name">项目名称</label>
              <input id="project-name" name="name" value="${escapeHtml(project?.name || "")}" required />
            </div>
            <div class="field">
              <label for="project-template">模板</label>
              <select id="project-template" name="templateId">
                ${appState.data.templates
                  .map(
                    (template) => `
                  <option value="${template.id}" ${template.id === modal.templateId ? "selected" : ""}>${escapeHtml(template.name)}</option>
                `
                  )
                  .join("")}
              </select>
            </div>
            <div class="field field-span-2">
              <label for="project-goal">目标</label>
              <textarea id="project-goal" name="goal" required>${escapeHtml(brief.goal)}</textarea>
            </div>
            <div class="field">
              <label for="project-audience">受众</label>
              <textarea id="project-audience" name="audience" required>${escapeHtml(brief.audience)}</textarea>
            </div>
            <div class="field">
              <label for="project-channel">渠道</label>
              <input id="project-channel" name="channel" value="${escapeHtml(brief.channel)}" required />
            </div>
            <div class="field field-span-2">
              <label for="project-direction">方向</label>
              <textarea id="project-direction" name="direction" required>${escapeHtml(brief.direction)}</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="button ghost" data-action="close-modal">取消</button>
            <button type="submit" class="button primary">${escapeHtml(modal.mode === "edit" ? "保存修改" : "创建项目")}</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderAssetFormModal() {
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2>新增素材</h2>
            <p class="panel-subtitle">把本地参考文件登记到项目的素材元数据中。</p>
          </div>
          <button class="button ghost" data-action="close-modal">关闭</button>
        </div>
        <form data-form="asset-form">
          <div class="form-grid">
            <div class="field">
              <label for="asset-name">素材名称</label>
              <input id="asset-name" name="name" placeholder="香水瓶参考图-02.png" required />
            </div>
            <div class="field">
              <label for="asset-type">类型</label>
              <select id="asset-type" name="type">
                <option value="IMG">图片</option>
                <option value="PDF">PDF</option>
                <option value="TXT">文本</option>
                <option value="VID">视频</option>
              </select>
            </div>
            <div class="field field-span-2">
              <label for="asset-file">本地文件</label>
              <input id="asset-file" name="file" type="file" />
            </div>
            <div class="field field-span-2">
              <label for="asset-note">说明</label>
              <textarea id="asset-note" name="note" placeholder="这个素材会给流程提供什么参考" required></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="button ghost" data-action="close-modal">取消</button>
            <button type="submit" class="button primary">添加素材</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderTemplateFormModal() {
  const project = getCurrentProject();
  return `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h2>保存模板</h2>
            <p class="panel-subtitle">把当前流程结构保存成可复用的本地模板。</p>
          </div>
          <button class="button ghost" data-action="close-modal">关闭</button>
        </div>
        <form data-form="template-form">
          <div class="form-grid">
            <div class="field">
              <label for="template-name">模板名称</label>
              <input id="template-name" name="name" value="${escapeHtml(project ? `${project.name} 模板` : "")}" required />
            </div>
            <div class="field">
              <label for="template-recommended">适用场景</label>
              <input id="template-recommended" name="recommendedFor" value="${escapeHtml(project?.templateName || "")}" required />
            </div>
            <div class="field field-span-2">
              <label for="template-description">描述</label>
              <textarea id="template-description" name="description" required>从 ${escapeHtml(project?.name || "当前项目")} 提炼出来的可复用流程模板。</textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="button ghost" data-action="close-modal">取消</button>
            <button type="submit" class="button primary">保存模板</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderApprovalModal(modal) {
  return `
    <div class="modal-backdrop">
      <div class="modal-card modal-card-wide">
        <div class="modal-header">
          <div>
            <h2>需要审核</h2>
            <p class="panel-subtitle">可以编辑合并后的提示词包，然后选择通过或退回当前草稿。</p>
          </div>
          <button class="button ghost" data-action="close-modal">关闭</button>
        </div>
        <form data-form="approval-form">
          <div class="field">
            <label for="approval-content">审核用提示词包</label>
            <textarea id="approval-content" name="content" class="approval-textarea">${escapeHtml(modal.draft)}</textarea>
          </div>
          <div class="modal-footer">
            <button type="button" class="button ghost" data-action="reject-approval">退回</button>
            <button type="submit" class="button primary">通过并继续</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderToasts() {
  if (!runtime.toasts.length) {
    return "";
  }
  return `
    <div class="toast-stack">
      ${runtime.toasts
        .map(
          (item) => `
        <div class="toast toast-${escapeHtml(item.tone)}">${escapeHtml(item.message)}</div>
      `
        )
        .join("")}
    </div>
  `;
}

APP.addEventListener("click", (event) => {
  const actionTarget = event.target.closest("[data-action]");
  if (!actionTarget) {
    return;
  }

  const action = actionTarget.getAttribute("data-action");
  if (!action) {
    return;
  }

  switch (action) {
    case "navigate":
      appState.ui.page = actionTarget.getAttribute("data-page");
      commit();
      return;
    case "open-project-page":
      appState.ui.page = actionTarget.getAttribute("data-page");
      commit();
      return;
    case "open-project":
      appState.ui.currentProjectId =
        actionTarget.getAttribute("data-project-id");
      appState.ui.page = "overview";
      commit();
      return;
    case "duplicate-project":
      duplicateProject(actionTarget.getAttribute("data-project-id"));
      return;
    case "open-project-create":
      openProjectForm("create");
      return;
    case "open-project-edit":
      openProjectForm("edit");
      return;
    case "open-asset-create":
      openAssetForm();
      return;
    case "open-template-save":
      openTemplateSaveForm();
      return;
    case "open-node":
      appState.ui.selectedNodeId = actionTarget.getAttribute("data-node-id");
      appState.ui.page = "workflow";
      commit();
      return;
    case "run-workflow":
      runWorkflow(appState.ui.currentProjectId, {
        scope: actionTarget.getAttribute("data-scope") || "all",
        startNodeId: actionTarget.getAttribute("data-node-id") || undefined
      });
      return;
    case "open-output":
      appState.ui.selectedOutputId =
        actionTarget.getAttribute("data-output-id");
      appState.ui.page = "outputs";
      commit();
      return;
    case "set-output-filter":
      appState.ui.outputFilter = actionTarget.getAttribute("data-filter");
      appState.ui.selectedOutputId =
        getVisibleOutputs()[0]?.id ||
        getCurrentProject()?.outputs[0]?.id ||
        null;
      commit();
      return;
    case "toggle-compare-output":
      {
        const outputId = actionTarget.getAttribute("data-output-id");
        appState.ui.compareOutputId =
          appState.ui.compareOutputId === outputId ? null : outputId;
        commit();
      }
      return;
    case "pin-output":
      {
        const project = getCurrentProject();
        if (project) {
          markOutputPreferred(
            project,
            actionTarget.getAttribute("data-output-id")
          );
          toast("已更新首选产出。");
          commit();
        }
      }
      return;
    case "set-log-filter":
      appState.ui.logFilter = actionTarget.getAttribute("data-filter");
      commit();
      return;
    case "set-workflow-mode":
      appState.ui.workflowMode = actionTarget.getAttribute("data-mode");
      commit();
      return;
    case "open-connector":
      appState.ui.selectedConnectorId =
        actionTarget.getAttribute("data-connector-id");
      commit();
      return;
    case "test-connector":
      testConnector(actionTarget.getAttribute("data-connector-id"));
      return;
    case "test-all-connectors":
      testAllConnectors();
      return;
    case "open-run":
      appState.ui.selectedRunId = actionTarget.getAttribute("data-run-id");
      appState.ui.page = "runs";
      commit();
      return;
    case "open-project-from-run":
      appState.ui.currentProjectId =
        actionTarget.getAttribute("data-project-id");
      appState.ui.page = "overview";
      commit();
      return;
    case "use-template":
      openProjectForm("create", {
        templateId: actionTarget.getAttribute("data-template-id")
      });
      return;
    case "toggle-setting":
      {
        const setting = actionTarget.getAttribute("data-setting");
        appState.data.settings[setting] = !appState.data.settings[setting];
        commit();
      }
      return;
    case "reset-demo":
      if (window.confirm("要重置全部本地演示数据，并恢复到初始原型状态吗？")) {
        resetDemoData();
      }
      return;
    case "close-modal":
      if (appState.ui.modal?.type === "approval-form") {
        appState.ui.modal = null;
        toast("审核仍处于待处理状态，可从审核节点重新打开。", "warn");
        commit();
        return;
      }
      appState.ui.modal = null;
      commit();
      return;
    case "reopen-approval":
      {
        const execution = runtime.activeExecution;
        const project = getCurrentProject();
        const approvalNode = getSelectedNode();
        if (execution && project && approvalNode?.type === "审核节点") {
          openApprovalModal(
            execution,
            findLatestOutput(project, "review_and_edit")?.content ||
              buildApprovalDraft(project)
          );
        }
      }
      return;
    case "reject-approval":
      rejectCurrentDraft();
      return;
    default:
      return;
  }
});

APP.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) {
    return;
  }

  const formName = form.getAttribute("data-form");
  if (!formName) {
    return;
  }

  event.preventDefault();
  const formData = new FormData(form);

  if (formName === "project-form") {
    const modal = appState.ui.modal;
    const payload = {
      name: String(formData.get("name") || "").trim(),
      templateId: String(formData.get("templateId") || "").trim(),
      brief: {
        goal: String(formData.get("goal") || "").trim(),
        audience: String(formData.get("audience") || "").trim(),
        channel: String(formData.get("channel") || "").trim(),
        direction: String(formData.get("direction") || "").trim()
      }
    };

    if (!payload.name) {
      toast("项目名称不能为空。", "warn");
      return;
    }

    if (modal?.mode === "edit") {
      const project = getCurrentProject();
      const template = getTemplate(payload.templateId);
      if (project) {
        project.name = payload.name;
        project.templateId = payload.templateId;
        project.templateName = template?.name || project.templateName;
        project.brief = payload.brief;
        project.updatedAt = formatDateTime();
        addLog(project.id, "info", "项目需求已在本地更新。");
        addActivity(project.id, "项目已更新", "需求内容和模板设置已修改。");
        appState.ui.modal = null;
        commit();
      }
      return;
    }

    const newProject = createProjectFromTemplate(payload);
    appState.data.projects.unshift(newProject);
    appState.ui.currentProjectId = newProject.id;
    appState.ui.page = "overview";
    appState.ui.selectedNodeId = newProject.workflowNodes[0].id;
    appState.ui.selectedOutputId = null;
    appState.ui.modal = null;
    toast("已在本地创建新项目。");
    commit();
    return;
  }

  if (formName === "asset-form") {
    const project = getCurrentProject();
    if (!project) {
      return;
    }
    const file = formData.get("file");
    const assetName = String(formData.get("name") || "").trim();
    const assetType = String(formData.get("type") || "IMG");
    const assetNote = String(formData.get("note") || "").trim();

    if (file instanceof File && file.size > 0) {
      try {
        const contentBase64 = await fileToBase64(file);
        const uploaded = await uploadAssetFile(project.id, {
          fileName: assetName || file.name,
          assetId: uniqueId("asset"),
          type: assetType,
          note: assetNote,
          mimeType: file.type || "application/octet-stream",
          contentBase64
        });
        project.assets.unshift(uploaded);
        addLog(project.id, "info", `素材“${uploaded.name}”已上传到本地存储。`);
        addActivity(project.id, "素材已上传", uploaded.name);
      } catch (error) {
        toast("素材上传失败，请检查本地服务后重试。", "warn");
        return;
      }
    } else {
      project.assets.unshift({
        id: uniqueId("asset"),
        name: assetName,
        type: assetType,
        note: assetNote
      });
      addLog(
        project.id,
        "info",
        `素材“${project.assets[0].name}”已写入本地元数据。`
      );
      addActivity(project.id, "素材已添加", project.assets[0].name);
    }

    appState.ui.modal = null;
    toast("素材已保存到本地。");
    commit();
    return;
  }

  if (formName === "template-form") {
    const project = getCurrentProject();
    if (!project) {
      return;
    }

    appState.data.templates.unshift({
      id: uniqueId("tpl"),
      name: String(formData.get("name") || "").trim(),
      description: String(formData.get("description") || "").trim(),
      recommendedFor: String(formData.get("recommendedFor") || "").trim(),
      connectors: deriveConnectorsForProject(project),
      stages: project.workflowNodes.map((node) => node.title)
    });
    appState.ui.modal = null;
    appState.ui.page = "templates";
    toast("当前流程已保存为新模板。");
    commit();
    return;
  }

  if (formName === "approval-form") {
    approveCurrentDraft(String(formData.get("content") || "").trim());
  }
});
