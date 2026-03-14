import { spawn } from "node:child_process";

const args =
  String(process.env.AI_WORKFLOW_API_WATCH || "").trim() === "true"
    ? ["--watch", "server.js"]
    : ["server.js"];

const child = spawn(process.execPath, args, {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: process.env.API_PORT || "4180",
    API_ONLY: "1"
  },
  stdio: "inherit"
});

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
