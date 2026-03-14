import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  readBrowserTargetConfig,
  resolveProjectPath,
  tryLoadPlaywright
} = require("../backend/browser-executor.js");
const { getRuntimeConfig } = require("../backend/runtime-config-store.js");

const targetId = process.argv[2] || "gemini-web-studio";
const runtime = getRuntimeConfig().browser;
const { config } = readBrowserTargetConfig(runtime, targetId);
const playwright = tryLoadPlaywright();

if (!playwright) {
  throw new Error("Playwright is not installed.");
}

const browserTypeName = config.browserType || runtime.browserType || "chromium";
const browserType = playwright[browserTypeName];
const userDataDir = resolveProjectPath(
  runtime.userDataDir || config.launchOptions?.userDataDir || ""
);
const launchOptions = {
  headless: true,
  channel: runtime.browserChannel || config.launchOptions?.channel || undefined,
  executablePath:
    runtime.browserExecutablePath ||
    config.launchOptions?.executablePath ||
    undefined,
  args: Array.isArray(config.launchOptions?.args) ? config.launchOptions.args : []
};

const context = userDataDir
  ? await browserType.launchPersistentContext(userDataDir, launchOptions)
  : await (async () => {
      const browser = await browserType.launch(launchOptions);
      return browser.newContext();
    })();

const page = context.pages?.()[0] || (await context.newPage());
await page.goto(config.targetUrl, {
  timeout: Number(config.timings?.navigationTimeoutMs || 45000),
  waitUntil: "domcontentloaded"
});

async function runDebugSteps() {
  if (!Array.isArray(config.steps)) {
    return;
  }

  for (const step of config.steps) {
    const action = String(step?.action || "").trim();
    if (!action) {
      continue;
    }

    if (action === "waitForTimeout") {
      await page.waitForTimeout(Number(step.value || 1000));
      continue;
    }

    const selectors = Array.isArray(step?.selectors)
      ? step.selectors.filter(Boolean)
      : [];
    if (!selectors.length) {
      continue;
    }

    let matched = null;
    for (const selector of selectors) {
      const locator = page.locator(selector).first();
      try {
        await locator.waitFor({
          state: action === "setInputFiles" ? "attached" : "visible",
          timeout: Number(step.timeoutMs || 12000)
        });
        matched = { selector, locator };
        break;
      } catch {
        // Try next selector.
      }
    }

    if (!matched) {
      continue;
    }

    if (action === "click") {
      await matched.locator.click({ timeout: Number(step.timeoutMs || 12000) });
      continue;
    }
  }
}

async function collectVisibleButtons() {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("button,a,[role='button']"));
    return nodes
      .map((node) => {
        const element = node;
        const rect = element.getBoundingClientRect();
        const text = (element.textContent || "").trim().replace(/\s+/g, " ");
        return {
          tag: element.tagName.toLowerCase(),
          text,
          ariaLabel: element.getAttribute("aria-label") || "",
          title: element.getAttribute("title") || "",
          type: element.getAttribute("type") || "",
          className: element.getAttribute("class") || "",
          dataTestId: element.getAttribute("data-testid") || "",
          visible: rect.width > 0 && rect.height > 0
        };
      })
      .filter((item) => item.visible)
      .slice(0, 60);
  });
}

async function collectVisibleInputs() {
  return page.evaluate(() => {
    const selectors = ["textarea", "input", "[contenteditable='true']", "[role='textbox']"];
    const nodes = Array.from(document.querySelectorAll(selectors.join(",")));
    return nodes
      .map((node) => {
        const element = node;
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          type: element.getAttribute("type") || "",
          placeholder: element.getAttribute("placeholder") || "",
          ariaLabel: element.getAttribute("aria-label") || "",
          role: element.getAttribute("role") || "",
          visible: rect.width > 0 && rect.height > 0
        };
      })
      .filter((item) => item.visible)
      .slice(0, 40);
  });
}

await runDebugSteps();
await page.waitForTimeout(3000);

let promptFillSelector = "";
const promptSelectors = Array.isArray(config.selectors?.promptInput)
  ? config.selectors.promptInput.filter(Boolean)
  : [];
for (const selector of promptSelectors) {
  const locator = page.locator(selector).first();
  try {
    await locator.waitFor({ state: "visible", timeout: 3000 });
    await locator.fill("调试验证提示词");
    promptFillSelector = selector;
    await page.waitForTimeout(1200);
    break;
  } catch {
    // Try next selector.
  }
}

const bodyText = await page.locator("body").innerText().catch(() => "");
const title = await page.title();
const visibleButtons = await collectVisibleButtons().catch(() => []);
const visibleInputs = await collectVisibleInputs().catch(() => []);
const screenshotDir = path.join(process.cwd(), "data", "browser-debug");
await fs.mkdir(screenshotDir, { recursive: true });
const screenshotPath = path.join(screenshotDir, `${targetId}.png`);
await page.screenshot({ path: screenshotPath, fullPage: true });

process.stdout.write(
  `${JSON.stringify(
    {
      ok: true,
      targetId,
      title,
      url: page.url(),
      bodyText: String(bodyText || "").slice(0, 4000),
      promptFillSelector,
      visibleButtons,
      visibleInputs,
      screenshotPath
    },
    null,
    2
  )}\n`
);

await context.close().catch(() => {});
