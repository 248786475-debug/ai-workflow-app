const http = require("http");
const fs = require("fs");
const path = require("path");
const {
  createBrowserTargetRuntime,
  deleteBrowserTargetRuntime,
  detectConnectorModels,
  executeImageGeneration,
  executeVideoGeneration,
  executeTextGeneration,
  getEditableRuntimeConfig,
  getBrowserTargetRuntime,
  listBrowserTargetsRuntime,
  listConnectorRuntime,
  listModelCatalogRuntime,
  saveEditableRuntimeConfig,
  testConnector,
  updateBrowserTargetRuntime
} = require("./backend/providers");

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);
const apiOnly = process.env.API_ONLY === "1";
const distDir = path.join(__dirname, "dist");
const publicDir = path.join(__dirname, "public");
const dataDir = path.join(__dirname, "data");
const uploadsDir = path.join(dataDir, "uploads");
const exportsDir = path.join(dataDir, "exports");
const stateFile = path.join(dataDir, "state.json");

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".mjs": "text/javascript; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".webp": "image/webp"
};

function getStaticRoot() {
  return fs.existsSync(distDir) ? distDir : publicDir;
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const type = mimeTypes[ext] || "application/octet-stream";
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
      return;
    }

    res.writeHead(200, { "Content-Type": type });
    res.end(contents);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sanitizeFileName(fileName) {
  return (
    String(fileName || "asset")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 120) || "asset"
  );
}

function extensionForMimeType(mimeType) {
  const normalized = String(mimeType || "").toLowerCase();
  if (normalized === "video/mp4") {
    return ".mp4";
  }
  if (normalized === "video/webm") {
    return ".webm";
  }
  if (normalized === "video/quicktime") {
    return ".mov";
  }
  if (normalized === "image/png") {
    return ".png";
  }
  if (normalized === "image/jpeg") {
    return ".jpg";
  }
  if (normalized === "application/json") {
    return ".json";
  }
  return ".bin";
}

async function persistArtifactFile(projectId, artifact, fallbackFileName) {
  if (!artifact || typeof artifact !== "object") {
    return null;
  }

  const rawFileName = String(
    artifact.fileName || fallbackFileName || "artifact"
  ).trim();
  const fileNameWithExt = path.extname(rawFileName)
    ? rawFileName
    : `${rawFileName}${extensionForMimeType(artifact.mimeType)}`;
  const safeProjectId = sanitizeFileName(projectId || "project");
  const safeFileName = sanitizeFileName(fileNameWithExt);
  const projectExportDir = path.join(exportsDir, safeProjectId);
  await fs.promises.mkdir(projectExportDir, { recursive: true });
  const storedName = `${Date.now()}-${safeFileName}`;
  const storedPath = path.join(projectExportDir, storedName);

  let sizeBytes = Number(artifact.sizeBytes || 0) || null;
  if (artifact.contentBase64) {
    const buffer = Buffer.from(String(artifact.contentBase64), "base64");
    await fs.promises.writeFile(storedPath, buffer);
    sizeBytes = buffer.byteLength;
  } else if (artifact.sourcePath) {
    await fs.promises.copyFile(String(artifact.sourcePath), storedPath);
    const stats = await fs.promises.stat(storedPath);
    sizeBytes = Number(stats.size || 0) || null;
  } else {
    return null;
  }

  return {
    fileName: safeFileName,
    mimeType: artifact.mimeType || null,
    publicUrl: `/exports/${safeProjectId}/${storedName}`,
    sizeBytes,
    storedPath
  };
}

async function ensureDirectories() {
  await fs.promises.mkdir(uploadsDir, { recursive: true });
  await fs.promises.mkdir(exportsDir, { recursive: true });
}

async function readJsonBody(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 50 * 1024 * 1024) {
      throw new Error("Request body too large");
    }
  }

  if (!body) {
    return {};
  }

  return JSON.parse(body);
}

function resolveStaticPath(urlPath) {
  const staticRoot = getStaticRoot();
  const cleanPath = decodeURIComponent(urlPath.split("?")[0]);
  const requestPath = cleanPath === "/" ? "/index.html" : cleanPath;
  const absolutePath = path.join(staticRoot, requestPath);
  if (!absolutePath.startsWith(staticRoot)) {
    return null;
  }
  return absolutePath;
}

function resolveDataPath(baseDir, urlPath, publicPrefix) {
  const relativePath = decodeURIComponent(urlPath.replace(publicPrefix, ""));
  const absolutePath = path.join(baseDir, relativePath);
  if (!absolutePath.startsWith(baseDir)) {
    return null;
  }
  return absolutePath;
}

async function handleApi(req, res, pathname) {
  const browserTargetMatch = pathname.match(
    /^\/api\/browser-targets\/([^/]+)$/
  );

  if (pathname === "/api/state" && req.method === "GET") {
    try {
      const contents = await fs.promises.readFile(stateFile, "utf8");
      sendJson(res, 200, JSON.parse(contents));
    } catch (error) {
      if (error.code === "ENOENT") {
        sendJson(res, 404, { error: "STATE_NOT_FOUND" });
        return;
      }
      sendJson(res, 500, { error: "STATE_READ_FAILED" });
    }
    return true;
  }

  if (pathname === "/api/state" && req.method === "PUT") {
    try {
      const payload = await readJsonBody(req);
      await ensureDirectories();
      await fs.promises.writeFile(
        stateFile,
        `${JSON.stringify(payload, null, 2)}\n`,
        "utf8"
      );
      sendJson(res, 200, { ok: true });
    } catch (error) {
      sendJson(res, 400, {
        error: "STATE_WRITE_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/reset" && req.method === "POST") {
    try {
      await fs.promises.rm(stateFile, { force: true });
      await fs.promises.rm(uploadsDir, { recursive: true, force: true });
      await fs.promises.rm(exportsDir, { recursive: true, force: true });
      await ensureDirectories();
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 500, { error: "RESET_FAILED" });
    }
    return true;
  }

  if (pathname === "/api/upload" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const projectId = sanitizeFileName(payload.projectId || "project");
      const fileName = sanitizeFileName(payload.fileName || "asset.bin");
      const mimeType = String(payload.mimeType || "application/octet-stream");
      const contentBase64 = String(payload.contentBase64 || "");
      const note = String(payload.note || "");
      const type = String(payload.type || "FILE");

      if (!contentBase64) {
        sendJson(res, 400, { error: "MISSING_FILE_CONTENT" });
        return true;
      }

      await ensureDirectories();
      const projectUploadDir = path.join(uploadsDir, projectId);
      await fs.promises.mkdir(projectUploadDir, { recursive: true });
      const storedName = `${Date.now()}-${fileName}`;
      const storedPath = path.join(projectUploadDir, storedName);
      const buffer = Buffer.from(contentBase64, "base64");
      await fs.promises.writeFile(storedPath, buffer);

      sendJson(res, 200, {
        ok: true,
        asset: {
          id: payload.assetId || `asset-${Date.now()}`,
          name: payload.fileName || fileName,
          type,
          note,
          mimeType,
          sizeBytes: buffer.byteLength,
          storedPath,
          publicUrl: `/uploads/${projectId}/${storedName}`
        }
      });
    } catch (error) {
      sendJson(res, 400, { error: "UPLOAD_FAILED", message: error.message });
    }
    return true;
  }

  if (pathname === "/api/export-bundle" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const projectId = sanitizeFileName(payload.projectId || "project");
      const fileName = sanitizeFileName(payload.fileName || "bundle.json");
      const content = String(payload.content || "");
      await ensureDirectories();
      const projectExportDir = path.join(exportsDir, projectId);
      await fs.promises.mkdir(projectExportDir, { recursive: true });
      const storedName = `${Date.now()}-${fileName}`;
      const storedPath = path.join(projectExportDir, storedName);
      await fs.promises.writeFile(storedPath, content, "utf8");
      sendJson(res, 200, {
        ok: true,
        file: {
          storedPath,
          publicUrl: `/exports/${projectId}/${storedName}`
        }
      });
    } catch (error) {
      sendJson(res, 400, { error: "EXPORT_FAILED", message: error.message });
    }
    return true;
  }

  if (pathname === "/api/connectors/runtime" && req.method === "GET") {
    try {
      sendJson(res, 200, {
        ok: true,
        connectors: listConnectorRuntime()
      });
    } catch (error) {
      sendJson(res, 500, {
        error: "CONNECTOR_RUNTIME_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/model-catalog" && req.method === "GET") {
    try {
      sendJson(res, 200, listModelCatalogRuntime());
    } catch (error) {
      sendJson(res, 500, {
        error: "MODEL_CATALOG_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/runtime-config" && req.method === "GET") {
    try {
      sendJson(res, 200, {
        ok: true,
        ...getEditableRuntimeConfig()
      });
    } catch (error) {
      sendJson(res, 500, {
        error: "RUNTIME_CONFIG_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/runtime-config" && req.method === "PUT") {
    try {
      const payload = await readJsonBody(req);
      sendJson(res, 200, {
        ok: true,
        ...(await saveEditableRuntimeConfig(payload.values || payload))
      });
    } catch (error) {
      sendJson(res, 400, {
        error: "RUNTIME_CONFIG_SAVE_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (
    pathname === "/api/runtime-config/detect-models" &&
    req.method === "POST"
  ) {
    try {
      const payload = await readJsonBody(req);
      sendJson(res, 200, await detectConnectorModels(payload));
    } catch (error) {
      sendJson(res, 400, {
        error: "MODEL_DETECTION_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/connectors/test" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const connectorId = String(payload.connectorId || "").trim();
      if (!connectorId) {
        sendJson(res, 400, { error: "MISSING_CONNECTOR_ID" });
        return true;
      }

      const result = await testConnector(
        connectorId,
        payload.targetId ? String(payload.targetId) : undefined
      );
      sendJson(res, 200, { ok: true, connector: result });
    } catch (error) {
      sendJson(res, 502, {
        error: "CONNECTOR_TEST_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/browser-targets" && req.method === "GET") {
    try {
      sendJson(res, 200, {
        ok: true,
        ...listBrowserTargetsRuntime()
      });
    } catch (error) {
      sendJson(res, 500, {
        error: "BROWSER_TARGETS_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (browserTargetMatch && req.method === "GET") {
    try {
      const targetId = decodeURIComponent(browserTargetMatch[1]);
      sendJson(res, 200, {
        ok: true,
        ...getBrowserTargetRuntime(targetId)
      });
    } catch (error) {
      sendJson(res, 404, {
        error: "BROWSER_TARGET_NOT_FOUND",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/browser-targets" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      sendJson(res, 201, {
        ok: true,
        ...(await createBrowserTargetRuntime(payload.config || payload))
      });
    } catch (error) {
      sendJson(res, 400, {
        error: "BROWSER_TARGET_CREATE_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (browserTargetMatch && req.method === "PUT") {
    try {
      const payload = await readJsonBody(req);
      const targetId = decodeURIComponent(browserTargetMatch[1]);
      sendJson(res, 200, {
        ok: true,
        ...(await updateBrowserTargetRuntime(
          targetId,
          payload.config || payload
        ))
      });
    } catch (error) {
      sendJson(res, 400, {
        error: "BROWSER_TARGET_UPDATE_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (browserTargetMatch && req.method === "DELETE") {
    try {
      const targetId = decodeURIComponent(browserTargetMatch[1]);
      sendJson(res, 200, {
        ok: true,
        ...(await deleteBrowserTargetRuntime(targetId))
      });
    } catch (error) {
      sendJson(res, 404, {
        error: "BROWSER_TARGET_DELETE_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/execute-text" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const connectorId = String(payload.connectorId || "").trim();
      const prompt = String(payload.prompt || "").trim();

      if (!connectorId || !prompt) {
        sendJson(res, 400, { error: "MISSING_EXECUTION_INPUT" });
        return true;
      }

      const result = await executeTextGeneration({
        connectorId,
        model: payload.model ? String(payload.model) : undefined,
        prompt,
        instructions: payload.instructions
          ? String(payload.instructions)
          : undefined,
        maxOutputTokens: Number(payload.maxOutputTokens || 900)
      });

      sendJson(res, 200, {
        ok: true,
        result
      });
    } catch (error) {
      sendJson(res, 502, {
        error: "TEXT_EXECUTION_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/execute-video" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const projectId = String(payload.projectId || "").trim();
      const prompt = String(payload.prompt || "").trim();

      if (!projectId || !prompt) {
        sendJson(res, 400, { error: "MISSING_VIDEO_EXECUTION_INPUT" });
        return true;
      }

      const result = await executeVideoGeneration({
        approvedPrompt: payload.approvedPrompt
          ? String(payload.approvedPrompt)
          : "",
        assets: Array.isArray(payload.assets) ? payload.assets : [],
        model: payload.model ? String(payload.model) : undefined,
        projectId,
        projectName: payload.projectName ? String(payload.projectName) : "",
        prompt,
        referencePrompt: payload.referencePrompt
          ? String(payload.referencePrompt)
          : "",
        runId: payload.runId ? String(payload.runId) : "",
        storyboard: payload.storyboard ? String(payload.storyboard) : "",
        targetId: payload.targetId ? String(payload.targetId) : undefined,
        videoPrompt: payload.videoPrompt ? String(payload.videoPrompt) : ""
      });

      const artifactFile = await persistArtifactFile(
        projectId,
        result.artifact,
        `${sanitizeFileName(payload.projectName || "video-output") || "video-output"}${extensionForMimeType(result.artifact?.mimeType)}`
      );

      sendJson(res, 200, {
        ok: true,
        result: {
          ...result,
          artifactFile
        }
      });
    } catch (error) {
      sendJson(res, 502, {
        error: "VIDEO_EXECUTION_FAILED",
        message: error.message
      });
    }
    return true;
  }

  if (pathname === "/api/execute-image" && req.method === "POST") {
    try {
      const payload = await readJsonBody(req);
      const projectId = String(payload.projectId || "").trim();
      const prompt = String(payload.prompt || "").trim();
      const connectorId = String(payload.connectorId || "").trim();

      if (!projectId || !prompt || !connectorId) {
        sendJson(res, 400, { error: "MISSING_IMAGE_EXECUTION_INPUT" });
        return true;
      }

      const result = await executeImageGeneration({
        connectorId,
        assets: Array.isArray(payload.assets) ? payload.assets : [],
        model: payload.model ? String(payload.model) : undefined,
        projectId,
        projectName: payload.projectName ? String(payload.projectName) : "",
        prompt,
        referencePrompt: payload.referencePrompt
          ? String(payload.referencePrompt)
          : "",
        runId: payload.runId ? String(payload.runId) : "",
        storyboard: payload.storyboard ? String(payload.storyboard) : "",
        targetId: payload.targetId ? String(payload.targetId) : undefined
      });

      const artifactFile = await persistArtifactFile(
        projectId,
        result.artifact,
        `${sanitizeFileName(payload.projectName || "image-output") || "image-output"}${extensionForMimeType(result.artifact?.mimeType)}`
      );

      sendJson(res, 200, {
        ok: true,
        result: {
          ...result,
          artifactFile
        }
      });
    } catch (error) {
      sendJson(res, 502, {
        error: "IMAGE_EXECUTION_FAILED",
        message: error.message
      });
    }
    return true;
  }

  return false;
}

const server = http.createServer(async (req, res) => {
  const requestUrl = new URL(
    req.url || "/",
    `http://${req.headers.host || `${host}:${port}`}`
  );
  const { pathname } = requestUrl;

  if (pathname.startsWith("/api/")) {
    await handleApi(req, res, pathname);
    if (!res.writableEnded) {
      sendJson(res, 404, { error: "NOT_FOUND" });
    }
    return;
  }

  if (pathname.startsWith("/uploads/")) {
    const filePath = resolveDataPath(uploadsDir, pathname, "/uploads/");
    if (!filePath) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (error, stats) => {
      if (!error && stats.isFile()) {
        sendFile(res, filePath);
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    });
    return;
  }

  if (pathname.startsWith("/exports/")) {
    const filePath = resolveDataPath(exportsDir, pathname, "/exports/");
    if (!filePath) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    fs.stat(filePath, (error, stats) => {
      if (!error && stats.isFile()) {
        sendFile(res, filePath);
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
    });
    return;
  }

  if (apiOnly) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("API only");
    return;
  }

  const absolutePath = resolveStaticPath(pathname);
  if (!absolutePath) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(absolutePath, (error, stats) => {
    if (!error && stats.isFile()) {
      sendFile(res, absolutePath);
      return;
    }

    sendFile(res, path.join(getStaticRoot(), "index.html"));
  });
});

server.listen(port, host, () => {
  process.stdout.write(
    `AI Workflow Hub prototype running at http://${host}:${port}${apiOnly ? " (api-only)" : ""}\n`
  );
});
