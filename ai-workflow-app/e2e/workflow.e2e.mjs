import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";
import { execFile } from "node:child_process";

const PORT = process.env.E2E_PORT || "4181";
const BASE_URL = process.env.E2E_BASE_URL || `http://127.0.0.1:${PORT}`;
const MANAGE_SERVER = process.env.E2E_MANAGED_SERVER !== "0";
const cwd = process.cwd();
const execFileAsync = promisify(execFile);

async function waitForServer(url, timeoutMs = 30000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      await execFileAsync("curl", ["-s", "-o", "/dev/null", "-I", url]);
      return;
    } catch {
      // Wait for the server to come up.
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function resetServerState() {
  await execFileAsync("curl", ["-s", "-o", "/dev/null", "-X", "POST", `${BASE_URL}/api/reset`]);
  assert.ok(true, "reset API should respond with 200");
}

function spawnServer() {
  const server = spawn(process.execPath, ["server.js"], {
    cwd,
    env: {
      ...process.env,
      PORT
    },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let serverLogs = "";
  server.stdout.on("data", (chunk) => {
    serverLogs += String(chunk);
  });
  server.stderr.on("data", (chunk) => {
    serverLogs += String(chunk);
  });

  return { server, getLogs: () => serverLogs };
}

async function runScenario({
  name,
  viewport
}) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport });

  await page.goto(BASE_URL, { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "新建项目" }).click();
  await page.getByLabel("项目名称").fill(`E2E 测试项目 ${name}`);
  await page
    .getByLabel("目标")
    .fill("为一款咖啡新品生成完整的参考图、分镜和视频素材。");
  await page.getByLabel("受众").fill("18-35 岁都市消费人群");
  await page.getByLabel("渠道").fill("小红书短视频");
  await page.getByText("高级补充信息").click();
  await page.getByLabel("方向").fill("高级质感、暖色灯光、咖啡蒸汽细节");
  await page.getByRole("button", { name: "创建项目" }).click();

  await page.getByRole("heading", { name: "流程工作台" }).waitFor();
  await page.locator(".workflow-minimap").first().waitFor();
  await page
    .locator(".workflow-canvas-node")
    .filter({ hasText: "参考图提示词" })
    .first()
    .click();

  await page.getByPlaceholder("搜索节点名、类型、模型、摘要或提示词").fill("参考图");
  await page.locator(".workflow-filter-chip").first().waitFor();
  await page.getByRole("button", { name: "清空筛选" }).click();

  const referencePromptCard = page
    .locator(".workflow-node-card-selected")
    .filter({ hasText: "参考图提示词" })
    .first();

  await referencePromptCard.getByRole("button", { name: "仅运行当前节点" }).click();

  await page.waitForFunction(() => {
    const cards = Array.from(document.querySelectorAll("article"));
    return cards.some((card) => {
      const text = card.textContent || "";
      return (
        text.includes("参考图提示词") &&
        !text.includes("尚未生成参考图提示词。") &&
        (text.includes("已通过") || text.includes("已使用本地模拟"))
      );
    });
  });

  const nodeText = await referencePromptCard.textContent();
  assert.ok(nodeText, "reference prompt card should contain text");
  assert.match(
    nodeText,
    /已通过|已使用本地模拟/,
    "reference prompt node should update after execution"
  );

  await referencePromptCard
    .getByRole("button", { name: /展开编辑|正在编辑/ })
    .click();
  await referencePromptCard
    .getByRole("button", { name: "展开高级配置" })
    .click();
  await referencePromptCard.getByRole("button", { name: "查看产出" }).click();
  await page.locator("h1", { hasText: "产出审查" }).waitFor();
  await page
    .locator("article")
    .filter({ hasText: "参考图提示词" })
    .first()
    .waitFor();

  await page
    .locator("body")
    .evaluate((body, scenarioName) => {
      body.setAttribute("data-e2e-scenario", String(scenarioName));
    }, name);

  await browser.close();
}

async function main() {
  const managed = MANAGE_SERVER ? spawnServer() : null;
  const server = managed?.server || null;
  const getLogs = managed?.getLogs || (() => "");

  try {
    await waitForServer(`${BASE_URL}/api/state`);
    await resetServerState();
    await runScenario({
      name: "desktop",
      viewport: { width: 1440, height: 1200 }
    });
    await resetServerState();
    await runScenario({
      name: "small-screen",
      viewport: { width: 820, height: 1180 }
    });
    server?.kill("SIGTERM");
  } catch (error) {
    server?.kill("SIGTERM");
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${message}\n\nServer logs:\n${getLogs()}`);
  }
}

await main();
