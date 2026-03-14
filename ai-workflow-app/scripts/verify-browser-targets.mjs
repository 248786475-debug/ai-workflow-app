import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { testConnector } = require("../backend/providers.js");

const requestedTargets = process.argv.slice(2).filter(Boolean);
const targetIds = requestedTargets.length
  ? requestedTargets
  : ["seedance-2", "nano-banana-pro", "gemini-web-studio"];

const results = [];

for (const targetId of targetIds) {
  const result = await testConnector("browser", targetId);
  results.push({
    targetId,
    status: result.status,
    summary: result.summary,
    diagnostics: result.diagnostics
  });
}

process.stdout.write(`${JSON.stringify({ ok: true, results }, null, 2)}\n`);
