#!/usr/bin/env node
/**
 * 开发服务器 - 局域网访问版本
 * 允许同一WiFi下的其他设备访问
 */

import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { networkInterfaces } from "node:os";

const require = createRequire(import.meta.url);
const viteBin = path.join(
  path.dirname(require.resolve("vite/package.json")),
  "bin",
  "vite.js"
);
const cwd = process.cwd();
const apiPort = process.env.API_PORT || "4180";
const webPort = process.env.PORT || "4173";

// 获取本机IP地址
function getLocalIP() {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      // 获取IPv4且不是内部地址
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "0.0.0.0";
}

const localIP = getLocalIP();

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
    API_PORT: apiPort,
    HOST: "0.0.0.0"
  }),
  spawnProcess(
    "web",
    process.execPath,
    [viteBin, "--host", "0.0.0.0", "--port", webPort],
    {
      VITE_API_PROXY_TARGET: `http://127.0.0.1:${apiPort}`
    }
  )
];

console.log(`
🚀 开发服务器已启动（局域网模式）

📱 本机访问:     http://localhost:${webPort}
🌐 局域网访问:   http://${localIP}:${webPort}

同一WiFi下的其他设备可以通过上面的局域网地址访问
`);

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
