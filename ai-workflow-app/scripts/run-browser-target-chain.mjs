import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { executeVideoGeneration } = require("../backend/providers.js");

const args = new Map();
for (let index = 2; index < process.argv.length; index += 1) {
  const current = process.argv[index];
  const next = process.argv[index + 1];
  if (current.startsWith("--")) {
    args.set(current.slice(2), next && !next.startsWith("--") ? next : "");
    if (next && !next.startsWith("--")) {
      index += 1;
    }
  }
}

const targetId = args.get("target") || "seedance-2";
const prompt =
  args.get("prompt") ||
  "请生成一段极简高级产品广告视频，镜头聚焦产品材质与暖色灯光氛围。";
const projectId = args.get("project-id") || "manual-browser-chain";
const projectName = args.get("project-name") || "浏览器真实链路测试";
const runId = args.get("run-id") || `run-${Date.now()}`;

const result = await executeVideoGeneration({
  approvedPrompt: "",
  assets: [],
  model: args.get("model") || targetId,
  projectId,
  projectName,
  prompt,
  referencePrompt: args.get("reference-prompt") || "",
  runId,
  storyboard: args.get("storyboard") || "",
  targetId,
  videoPrompt: args.get("video-prompt") || prompt
});

process.stdout.write(`${JSON.stringify({ ok: true, targetId, result }, null, 2)}\n`);
