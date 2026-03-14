import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const viteBin = path.join(
  path.dirname(require.resolve("vite/package.json")),
  "bin",
  "vite.js"
);
const cwd = process.cwd();
const apiPort = process.env.API_PORT || "4180";
const webPort = process.env.PORT || "4173";

function spawnProcess(label, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd,
    env: {
      ...process.env,
      ...env
    },
    stdio: "pipe"
  });

  child.stdout.on("data", (chunk) => {
    process.stdout.write(`[${label}] ${chunk}`);
  });
  child.stderr.on("data", (chunk) => {
    process.stderr.write(`[${label}] ${chunk}`);
  });

  return child;
}

const processes = [
  spawnProcess("api", process.execPath, ["scripts/run-api-watch.mjs"], {
    API_PORT: apiPort
  }),
  spawnProcess(
    "web",
    process.execPath,
    [viteBin, "--host", "127.0.0.1", "--port", webPort],
    {
      VITE_API_PROXY_TARGET: `http://127.0.0.1:${apiPort}`
    }
  )
];

let shuttingDown = false;

function shutdown(signal = "SIGTERM") {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  processes.forEach((child) => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

["SIGINT", "SIGTERM"].forEach((signal) => {
  process.on(signal, () => {
    shutdown(signal);
  });
});

processes.forEach((child) => {
  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      shutdown(signal || "SIGTERM");
      process.exit(code ?? 0);
    }
  });
});
