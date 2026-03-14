const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");

const SERVICE_NAME = "ai-workflow-app";
const DEFAULT_FILE_PATH = path.join(
  os.homedir(),
  ".ai-workflow-app",
  "runtime-secrets.json"
);
let degradedDriver = "";
let degradedReason = "";

function resolveDriver() {
  const forced = String(process.env.AI_WORKFLOW_SECRET_DRIVER || "")
    .trim()
    .toLowerCase();
  if (forced) {
    return forced;
  }

  if (process.platform === "darwin") {
    return "keychain";
  }

  if (process.platform === "win32") {
    return "dpapi";
  }

  return "file";
}

function resolveFilePath() {
  const customPath = String(process.env.AI_WORKFLOW_SECRET_FILE || "").trim();
  if (customPath) {
    return customPath;
  }
  const projectRoot = String(process.env.AI_WORKFLOW_PROJECT_ROOT || "").trim();
  if (projectRoot) {
    return path.join(projectRoot, "data", "runtime-secrets.json");
  }
  return DEFAULT_FILE_PATH;
}

function ensureParentDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readJsonFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return {};
    }
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeJsonFile(filePath, payload) {
  ensureParentDir(filePath);
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o600
  });
}

function noteDriverFailure(driver, error) {
  degradedDriver = driver;
  degradedReason =
    error && typeof error.message === "string" ? error.message : String(error || "");
}

function resolveEffectiveDriver() {
  const preferred = resolveDriver();
  if (
    degradedDriver &&
    (preferred === degradedDriver || preferred === "keychain" || preferred === "dpapi")
  ) {
    return "file";
  }
  return preferred;
}

function getKeychainSecret(account) {
  try {
    return execFileSync(
      "security",
      ["find-generic-password", "-s", SERVICE_NAME, "-a", account, "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
  } catch {
    return "";
  }
}

function setKeychainSecret(account, value) {
  execFileSync(
    "security",
    ["add-generic-password", "-U", "-s", SERVICE_NAME, "-a", account, "-w", value],
    { stdio: ["ignore", "ignore", "ignore"] }
  );
}

function deleteKeychainSecret(account) {
  try {
    execFileSync(
      "security",
      ["delete-generic-password", "-s", SERVICE_NAME, "-a", account],
      { stdio: ["ignore", "ignore", "ignore"] }
    );
  } catch {
    // Secret may already be missing.
  }
}

function resolvePowerShellBinary() {
  return process.platform === "win32" ? "powershell.exe" : "powershell";
}

function runPowerShell(script, extraEnv = {}) {
  return execFileSync(
    resolvePowerShellBinary(),
    ["-NoProfile", "-NonInteractive", "-Command", script],
    {
      encoding: "utf8",
      env: { ...process.env, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"]
    }
  ).trim();
}

function protectDpapi(value) {
  const script = [
    "$bytes = [Text.Encoding]::UTF8.GetBytes($env:AI_WORKFLOW_SECRET_VALUE)",
    "$protected = [Security.Cryptography.ProtectedData]::Protect($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)",
    "[Convert]::ToBase64String($protected)"
  ].join(";");
  return runPowerShell(script, { AI_WORKFLOW_SECRET_VALUE: value });
}

function unprotectDpapi(blob) {
  try {
    const script = [
      "$bytes = [Convert]::FromBase64String($env:AI_WORKFLOW_SECRET_BLOB)",
      "$plain = [Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)",
      "[Text.Encoding]::UTF8.GetString($plain)"
    ].join(";");
    return runPowerShell(script, { AI_WORKFLOW_SECRET_BLOB: blob });
  } catch {
    return "";
  }
}

function readFileSecret(account) {
  const filePath = resolveFilePath();
  const payload = readJsonFile(filePath);
  const value = payload?.[account];
  return typeof value === "string" ? value : "";
}

function writeFileSecret(account, value) {
  const filePath = resolveFilePath();
  const payload = readJsonFile(filePath);
  if (value) {
    payload[account] = value;
  } else {
    delete payload[account];
  }
  writeJsonFile(filePath, payload);
}

function readDpapiSecret(account) {
  const filePath = resolveFilePath();
  const payload = readJsonFile(filePath);
  const encrypted = payload?.[account];
  if (typeof encrypted !== "string" || !encrypted) {
    return "";
  }
  return unprotectDpapi(encrypted);
}

function writeDpapiSecret(account, value) {
  const filePath = resolveFilePath();
  const payload = readJsonFile(filePath);
  if (value) {
    payload[account] = protectDpapi(value);
  } else {
    delete payload[account];
  }
  writeJsonFile(filePath, payload);
}

function getSecret(account) {
  const driver = resolveEffectiveDriver();
  if (driver === "keychain") {
    const value = getKeychainSecret(account);
    return value || readFileSecret(account);
  }
  if (driver === "dpapi") {
    const value = readDpapiSecret(account);
    return value || readFileSecret(account);
  }
  return readFileSecret(account);
}

function setSecret(account, value) {
  const normalized = String(value || "").trim();
  const driver = resolveEffectiveDriver();
  if (!normalized) {
    deleteSecret(account);
    return;
  }
  if (driver === "keychain") {
    try {
      setKeychainSecret(account, normalized);
    } catch (error) {
      noteDriverFailure("keychain", error);
      writeFileSecret(account, normalized);
    }
    return;
  }
  if (driver === "dpapi") {
    try {
      writeDpapiSecret(account, normalized);
    } catch (error) {
      noteDriverFailure("dpapi", error);
      writeFileSecret(account, normalized);
    }
    return;
  }
  writeFileSecret(account, normalized);
}

function deleteSecret(account) {
  const driver = resolveEffectiveDriver();
  if (driver === "keychain") {
    try {
      deleteKeychainSecret(account);
    } catch (error) {
      noteDriverFailure("keychain", error);
    }
    writeFileSecret(account, "");
    return;
  }
  if (driver === "dpapi") {
    try {
      writeDpapiSecret(account, "");
    } catch (error) {
      noteDriverFailure("dpapi", error);
    }
    writeFileSecret(account, "");
    return;
  }
  writeFileSecret(account, "");
}

function hasSecret(account) {
  return Boolean(getSecret(account));
}

function getSecretStoreInfo() {
  const preferredDriver = resolveDriver();
  const driver = resolveEffectiveDriver();
  if (preferredDriver === "keychain" && driver === "file") {
    return {
      driver,
      label: "本地回退文件（macOS 钥匙串不可用）",
      location: resolveFilePath(),
      degradedFrom: preferredDriver,
      reason: degradedReason
    };
  }

  if (preferredDriver === "dpapi" && driver === "file") {
    return {
      driver,
      label: "本地回退文件（Windows DPAPI 不可用）",
      location: resolveFilePath(),
      degradedFrom: preferredDriver,
      reason: degradedReason
    };
  }

  if (driver === "keychain") {
    return {
      driver,
      label: "macOS 钥匙串",
      location: `${SERVICE_NAME} / 当前系统用户`,
      degradedFrom: "",
      reason: ""
    };
  }

  if (driver === "dpapi") {
    return {
      driver,
      label: "Windows DPAPI",
      location: resolveFilePath(),
      degradedFrom: "",
      reason: ""
    };
  }

  return {
    driver,
    label: "本地文件",
    location: resolveFilePath(),
    degradedFrom: "",
    reason: ""
  };
}

module.exports = {
  deleteSecret,
  getSecret,
  getSecretStoreInfo,
  hasSecret,
  setSecret
};
