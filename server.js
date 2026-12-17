const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 8080);
const PUSH_SECRET = (process.env.PUSH_SECRET || "").trim();
const INDEX_PATH = path.join(__dirname, "index.html");
const GITHUB_HTML_URL = "https://raw.githubusercontent.com/aikocodess/vanocebot/main/index.html";

let cachedHtml = null;
let latestState = null;
let latestShotBuf = null;
let latestShotMeta = null;
let latestCmd = null;
let lastPushTs = 0;

try {
  if (fs.existsSync(INDEX_PATH)) cachedHtml = fs.readFileSync(INDEX_PATH, "utf-8");
} catch {}

function refreshHtmlFromGitHub() {
  https.get(`${GITHUB_HTML_URL}?t=${Date.now()}`, { headers: { "User-Agent": "VanoceBot-Azure/1.0" } }, res => {
    if (res.statusCode !== 200) { res.resume(); return; }
    let body = "";
    res.setEncoding("utf-8");
    res.on("data", c => { body += c; });
    res.on("end", () => {
      if (body.includes("<!doctype html>")) cachedHtml = body;
    });
  }).on("error", () => {});
}
refreshHtmlFromGitHub();
setInterval(refreshHtmlFromGitHub, 60000);

function readBody(req, maxBytes = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function sendJson(res, code, obj) {
  const raw = JSON.stringify(obj);
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-Push-Secret",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(raw);
}

function checkSecret(req) {
  if (!PUSH_SECRET) return true;
  const h = (req.headers["x-push-secret"] || "").trim();
  return h === PUSH_SECRET;
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const p = urlObj.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, X-Push-Secret",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    res.end();
    return;
  }

  if (p === "/health") {
    sendJson(res, 200, { ok: true, has_state: !!latestState, has_html: !!cachedHtml, last_push_ts: lastPushTs });
    return;
  }

  if (p === "/api/state" && req.method === "GET") {
    if (!latestState) {
      sendJson(res, 503, { ok: false, error: "Čekám na první push z apolla..." });
      return;
    }
    sendJson(res, 200, latestState);
    return;
  }

  if (p === "/api/screenshot" && req.method === "GET") {
    if (!latestShotBuf) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("No screenshot yet");
      return;
    }
    res.writeHead(200, {
      "Content-Type": "image/jpeg",
      "Cache-Control": "no-store",
      "X-Shot-Meta": JSON.stringify(latestShotMeta || {}),
      "Access-Control-Allow-Origin": "*",
    });
    res.end(latestShotBuf);
    return;
  }

  if (p === "/api/screenshot/meta" && req.method === "GET") {
    sendJson(res, 200, latestShotMeta || {});
    return;
  }

  if (p === "/api/push" && req.method === "POST") {
    if (!checkSecret(req)) {
      sendJson(res, 401, { ok: false, error: "Unauthorized" });
      return;
    }
    try {
      const raw = await readBody(req);
      const data = JSON.parse(raw.toString("utf-8"));
      if (data.dashboard) {
        latestState = data.dashboard;
        lastPushTs = Math.floor(Date.now() / 1000);
      }
      if (data.screenshot_b64) {
        const b64 = String(data.screenshot_b64).replace(/^data:image\/[a-z]+;base64,/i, "");
        latestShotBuf = Buffer.from(b64, "base64");
        latestShotMeta = data.screenshot_meta || { ts: lastPushTs, bytes: latestShotBuf.length };
      }
      sendJson(res, 200, { ok: true, command: latestCmd });
    } catch (e) {
      sendJson(res, 400, { ok: false, error: String(e.message || e) });
    }
    return;
  }

  if (p === "/api/command" && req.method === "POST") {
    if (!checkSecret(req)) {
      sendJson(res, 401, { ok: false, error: "Unauthorized" });
      return;
    }
    try {
      const raw = await readBody(req, 64 * 1024);
      latestCmd = JSON.parse(raw.toString("utf-8"));
      sendJson(res, 200, { ok: true, id: latestCmd.id || null });
    } catch (e) {
      sendJson(res, 400, { ok: false, error: String(e.message || e) });
    }
    return;
  }

  if ((p === "/" || p === "/index.html") && req.method === "GET") {
    if (!cachedHtml) {
      res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Načítám index.html z GitHubu, zkus za 2 s...");
      refreshHtmlFromGitHub();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
    res.end(cachedHtml);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`VanoceBot live server listening on :${PORT}`);
});
