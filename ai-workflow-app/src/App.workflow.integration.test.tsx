import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { createDefaultState, RUN_STEP_DELAY, STORAGE_KEY } from "./lib/dashboard-data";

const apiMocks = vi.hoisted(() => ({
  executeTextNodeApi: vi.fn(),
  executeVideoNodeApi: vi.fn()
}));

vi.mock("./services/api", async () => {
  const actual = await vi.importActual<typeof import("./services/api")>(
    "./services/api"
  );

  return {
    ...actual,
    fetchConnectorRuntime: vi.fn(async () => []),
    fetchBrowserTargets: vi.fn(async () => ({
      defaultTargetId: "seedance-2",
      targets: []
    })),
    fetchRuntimeConfig: vi.fn(async () => ({
      storageMode: "file",
      storagePath: "./data/runtime-config.json",
      profiles: [],
      browserSettings: {
        configPath: "./config/browser-automation.example.json",
        targetsDir: "./config/browser-targets",
        defaultTargetId: "seedance-2",
        headless: "false",
        browserChannel: "chrome",
        executablePath: "",
        userDataDir: "./.playwright-profile",
        timeoutMs: "45000",
        command: ""
      }
    })),
    fetchModelCatalog: vi.fn(async () => []),
    saveState: vi.fn(async () => undefined),
    resetState: vi.fn(async () => undefined),
    saveRuntimeConfig: vi.fn(async (value) => value),
    detectConnectorModelsApi: vi.fn(async () => ({
      models: [],
      detectionSource: "catalog",
      warning: ""
    })),
    testConnectorApi: vi.fn(async (connectorId: string) => ({
      id: connectorId,
      status: "healthy",
      keyState: "已配置",
      summary: "连接器可用。",
      detail: "集成测试健康检查。",
      diagnostics: [],
      executionMode: "live",
      requiredEnv: []
    })),
    uploadAssetFile: vi.fn(async () => ({
      id: "asset-test",
      name: "asset-test.txt",
      type: "TXT",
      note: "test upload"
    })),
    exportBundleFile: vi.fn(async () => null),
    executeTextNodeApi: apiMocks.executeTextNodeApi,
    executeVideoNodeApi: apiMocks.executeVideoNodeApi
  };
});

import App from "./App";

describe("App workflow integration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    apiMocks.executeTextNodeApi.mockReset();
    apiMocks.executeVideoNodeApi.mockReset();
    apiMocks.executeTextNodeApi.mockImplementation(
      async (input: { connectorId: string; model: string }) => ({
        mode: "live",
        provider: input.connectorId === "gemini" ? "Gemini" : "OpenAI",
        model: input.model,
        text: "集成测试生成的参考图提示词"
      })
    );
    apiMocks.executeVideoNodeApi.mockImplementation(async () => ({
      mode: "simulation",
      provider: "Seedance 2.0",
      model: "Seedance 2.0",
      summary: "集成测试视频节点已模拟完成。",
      output: "集成测试视频结果"
    }));
    const storage = new Map<string, string>();
    const state = createDefaultState();
    state.ui.currentProjectId = state.data.projects[0]?.id || null;
    state.ui.page = "workflow";
    state.ui.selectedNodeId = "reference_prompt_generation";
    const localStorageMock = {
      getItem: vi.fn((key: string) => storage.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => {
        storage.set(key, value);
      }),
      removeItem: vi.fn((key: string) => {
        storage.delete(key);
      }),
      clear: vi.fn(() => {
        storage.clear();
      })
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: localStorageMock
    });
    localStorageMock.setItem(STORAGE_KEY, JSON.stringify(state));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 404,
        json: async () => ({})
      })) as unknown as typeof fetch
    );
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("runs a workflow node from the UI and updates the card summary", async () => {
    await act(async () => {
      render(<App />);
    });

    const card = screen
      .getAllByText("参考图提示词")
      .map((node) => node.closest("article"))
      .find((node): node is HTMLElement =>
        Boolean(
          node?.querySelector('button[type="button"],button:not([type])')
        )
      );

    if (!card) {
      throw new Error("missing workflow node card");
    }

    await act(async () => {
      fireEvent.click(
        within(card).getByRole("button", { name: "仅运行当前节点" })
      );
    });

    await act(async () => {
      vi.advanceTimersByTime(RUN_STEP_DELAY + 300);
      await Promise.resolve();
    });

    expect(
      within(card).getByText(/生成新的参考图提示词/)
    ).toBeInTheDocument();
  });

  it("creates a project with a custom name from the project form", async () => {
    const storage = new Map<string, string>();
    const state = createDefaultState();
    state.ui.page = "projects";
    state.ui.currentProjectId = null;
    state.ui.selectedNodeId = null;

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage.set(key, value);
        }),
        removeItem: vi.fn((key: string) => {
          storage.delete(key);
        }),
        clear: vi.fn(() => {
          storage.clear();
        })
      }
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    await act(async () => {
      render(<App />);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "新建项目" }));
    });

    fireEvent.change(screen.getByLabelText("项目名称"), {
      target: { value: "我的命名项目" }
    });
    fireEvent.change(screen.getByLabelText("目标"), {
      target: { value: "生成一支新的演示视频" }
    });
    fireEvent.change(screen.getByLabelText("受众"), {
      target: { value: "品牌客户" }
    });
    fireEvent.change(screen.getByLabelText("渠道"), {
      target: { value: "小红书" }
    });
    fireEvent.change(screen.getByLabelText("方向"), {
      target: { value: "高级感、暖色灯光、产品特写" }
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "创建项目" }));
    });

    expect(screen.getAllByText("我的命名项目").length).toBeGreaterThan(0);
  });

  it("opens the node context menu on the canvas and creates a new edge", async () => {
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(<App />);
    });

    const sourceNode = Array.from(
      view.container.querySelectorAll(".workflow-canvas-node")
    ).find((node) => node.textContent?.includes("脚本与分镜"));
    const targetNode = Array.from(
      view.container.querySelectorAll(".workflow-canvas-node")
    ).find((node) => node.textContent?.includes("审核与修改"));

    if (!sourceNode || !targetNode) {
      throw new Error("missing workflow canvas nodes");
    }

    await act(async () => {
      fireEvent.contextMenu(sourceNode);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "从这里开始连线" }));
    });

    await act(async () => {
      fireEvent.click(targetNode);
    });

    expect(screen.getByText("连线已创建。")).toBeInTheDocument();
  });

  it("supports manual completion fallback and continues from the workflow card", async () => {
    const storage = new Map<string, string>();
    const state = createDefaultState();
    state.ui.currentProjectId = state.data.projects[0]?.id || null;
    state.ui.page = "workflow";
    state.ui.selectedNodeId = "video_generation";

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage.set(key, value);
        }),
        removeItem: vi.fn((key: string) => {
          storage.delete(key);
        }),
        clear: vi.fn(() => {
          storage.clear();
        })
      }
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    apiMocks.executeVideoNodeApi.mockResolvedValueOnce({
      mode: "manual",
      provider: "Seedance 2.0",
      model: "Seedance 2.0",
      summary: "已切换到即梦网页端手动生成。",
      output: "请打开即梦网页端并提交当前视频提示词。",
      diagnostics: ["manual fallback"],
      requiresManualCompletion: true
    } as any);

    await act(async () => {
      render(<App />);
    });

    const card = screen
      .getAllByText("视频生成")
      .map((node) => node.closest("article"))
      .find((node): node is HTMLElement =>
        Boolean(
          node?.querySelector('button[type="button"],button:not([type])')
        )
      );

    if (!card) {
      throw new Error("missing video generation card");
    }

    await act(async () => {
      fireEvent.click(
        within(card).getByRole("button", { name: "仅运行当前节点" })
      );
    });

    await act(async () => {
      vi.advanceTimersByTime(RUN_STEP_DELAY + 300);
      await Promise.resolve();
    });

    expect(within(card).getByText("手动结果回填")).toBeInTheDocument();

    await act(async () => {
      fireEvent.change(within(card).getByLabelText("回填摘要"), {
        target: { value: "已在即梦网页端完成视频生成。" }
      });
      fireEvent.change(within(card).getByLabelText("回填结果说明"), {
        target: { value: "最终视频已下载到本地素材目录。" }
      });
      fireEvent.click(
        within(card).getByRole("button", { name: "回填结果并继续" })
      );
      await Promise.resolve();
    });

    await act(async () => {
      vi.advanceTimersByTime(500);
      await Promise.resolve();
    });

    expect(within(card).queryByText("手动结果回填")).not.toBeInTheDocument();
    expect(
      within(card).getByText(/已在即梦网页端完成视频生成/)
    ).toBeInTheDocument();
    expect(screen.getByText("手动回填已完成，当前流程已结束。")).toBeInTheDocument();
  });

  it("opens workflow nodes from the runs page", async () => {
    const storage = new Map<string, string>();
    const state = createDefaultState();
    state.ui.page = "runs";
    state.ui.selectedRunId = "run-203";
    state.ui.currentProjectId = "proj-01";

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage.set(key, value);
        }),
        removeItem: vi.fn((key: string) => {
          storage.delete(key);
        }),
        clear: vi.fn(() => {
          storage.clear();
        })
      }
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    await act(async () => {
      render(<App />);
    });

    await act(async () => {
      const buttons = screen.getAllByRole("button", { name: "打开当前节点" });
      fireEvent.click(buttons[buttons.length - 1]!);
    });

    expect(screen.getByRole("heading", { name: "流程工作台" })).toBeInTheDocument();
    expect(screen.getAllByText("视频生成").length).toBeGreaterThan(0);
  });

  it("opens outputs from the runs page", async () => {
    const storage = new Map<string, string>();
    const state = createDefaultState();
    state.ui.page = "runs";
    state.ui.selectedRunId = "run-203";
    state.ui.currentProjectId = "proj-01";

    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage.set(key, value);
        }),
        removeItem: vi.fn((key: string) => {
          storage.delete(key);
        }),
        clear: vi.fn(() => {
          storage.clear();
        })
      }
    });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    await act(async () => {
      render(<App />);
    });

    await act(async () => {
      fireEvent.click(screen.getAllByRole("button", { name: "查看产出" })[0]!);
    });

    expect(screen.getAllByRole("heading", { name: "产出审查" }).length).toBeGreaterThan(0);
    expect(screen.getByText(/视频结果|视频产出/)).toBeInTheDocument();
  });
});
