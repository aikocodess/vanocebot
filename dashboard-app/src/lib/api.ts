import type { DashboardPayload, VojtaCommitInfo } from "../types";

export const VOJTA_GH_API = "https://api.github.com/repos/Vojtik1112/vanoce-bot/commits/main";

export const IS_AZURE_LIVE =
  typeof location !== "undefined" &&
  location.protocol.startsWith("http") &&
  !location.hostname.endsWith("github.io") &&
  location.hostname !== "";

export function bootstrapSecretFromUrl(): void {
  if (typeof location === "undefined") return;
  const s = new URLSearchParams(location.search).get("secret");
  if (s) localStorage.setItem("vanoce_azure_secret", s.trim());
}

export function getStoredGistId(): string {
  const qs = typeof location !== "undefined" ? new URLSearchParams(location.search).get("gist") : null;
  const raw = (qs || localStorage.getItem("vanoce_gist") || "").trim();
  if (!raw) return "";
  const m = raw.match(/([0-9a-f]{20,})/i);
  return m ? m[1] : raw;
}

export function getStoredToken(): string {
  return (localStorage.getItem("vanoce_gh_token") || "").trim();
}

export function getStoredAzureSecret(): string {
  return (localStorage.getItem("vanoce_azure_secret") || localStorage.getItem("vanoce_gh_token") || "").trim();
}

export interface FetchStateResult {
  payload: DashboardPayload | null;
  latencyMs: number;
  screenshotB64?: string;
  screenshotMeta?: { updated_str?: string; bytes?: number } | null;
  error?: string;
  waiting?: boolean;
}

export async function fetchDashboardState(): Promise<FetchStateResult> {
  const t0 = performance.now();
  if (IS_AZURE_LIVE) {
    const r = await fetch(`/api/state?t=${Date.now()}`, { cache: "no-store" });
    const latencyMs = Math.round(performance.now() - t0);
    if (r.status === 503) {
      return { payload: null, latencyMs, waiting: true, error: "Azure běží — čekám na první push z apolla" };
    }
    if (!r.ok) {
      return { payload: null, latencyMs, error: `Azure HTTP ${r.status}` };
    }
    const data = (await r.json()) as DashboardPayload;
    return { payload: data?.status ? data : null, latencyMs };
  }

  const gid = getStoredGistId();
  if (!gid) {
    return { payload: null, latencyMs: 0, waiting: true, error: "Nepřipojeno — otevři Nastavení Gistu" };
  }

  const tok = getStoredToken();
  let data: DashboardPayload | null = null;
  let screenshotB64: string | undefined;
  let screenshotMeta: { updated_str?: string; bytes?: number } | null = null;

  if (tok) {
    const r = await fetch(`https://api.github.com/gists/${gid}?t=${Date.now()}`, {
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${tok}` },
    });
    if (r.ok) {
      const g = (await r.json()) as { files?: Record<string, { content?: string }> };
      const f = g.files?.["dashboard.json"] || (g.files ? Object.values(g.files)[0] : undefined);
      if (f?.content) data = JSON.parse(f.content) as DashboardPayload;
      if (g.files?.["screenshot.txt"]?.content) screenshotB64 = g.files["screenshot.txt"].content;
      if (g.files?.["screenshot_meta.json"]?.content) {
        try {
          screenshotMeta = JSON.parse(g.files["screenshot_meta.json"].content) as { updated_str?: string; bytes?: number };
        } catch {
          screenshotMeta = null;
        }
      }
    }
  }

  if (!data) {
    const r = await fetch(`https://gist.githubusercontent.com/raw/${gid}/dashboard.json?t=${Date.now()}`);
    if (!r.ok) return { payload: null, latencyMs: Math.round(performance.now() - t0), error: `Gist HTTP ${r.status}` };
    data = (await r.json()) as DashboardPayload;
  }

  const latencyMs = Math.round(performance.now() - t0);
  if (!data?.status) {
    return { payload: null, latencyMs, waiting: true, error: `Gist připojen (${gid.slice(0, 8)}…), čekám na data` };
  }
  return { payload: data, latencyMs, screenshotB64, screenshotMeta };
}

export async function fetchLiveScreenshot(): Promise<{
  url: string;
  meta: string;
  isObjectUrl: boolean;
} | null> {
  if (IS_AZURE_LIVE) {
    const r = await fetch(`/api/screenshot?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return null;
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    let metaStr = "Live";
    try {
      const h = r.headers.get("X-Shot-Meta");
      if (h) {
        const m = JSON.parse(h) as { updated_str?: string; bytes?: number };
        const kb = m.bytes ? ` · ${Math.round(m.bytes / 1024)} KB` : "";
        metaStr = `${m.updated_str || "Live"}${kb}`;
      }
    } catch {
      metaStr = "Live";
    }
    return { url, meta: metaStr, isObjectUrl: true };
  }

  const gid = getStoredGistId();
  if (!gid) return null;
  const r = await fetch(`https://gist.githubusercontent.com/raw/${gid}/screenshot.txt?t=${Date.now()}`);
  if (!r.ok) return null;
  const b64 = await r.text();
  if (!b64.startsWith("data:image/")) return null;
  let metaStr = "Gist";
  try {
    const rm = await fetch(`https://gist.githubusercontent.com/raw/${gid}/screenshot_meta.json?t=${Date.now()}`);
    if (rm.ok) {
      const m = (await rm.json()) as { updated_str?: string; bytes?: number };
      metaStr = `${m.updated_str || "Gist"}${m.bytes ? ` · ${Math.round(m.bytes / 1024)} KB` : ""}`;
    }
  } catch {
    metaStr = "Gist";
  }
  return { url: b64, meta: metaStr, isObjectUrl: false };
}

export async function dispatchRemoteCommand(
  payload: Record<string, unknown>
): Promise<{ ok: boolean; needAuth?: boolean; message: string }> {
  const cmd = { id: String(Date.now()), ts: Math.round(Date.now() / 1000), ...payload };
  if (IS_AZURE_LIVE) {
    const sec = getStoredAzureSecret();
    const r = await fetch("/api/command", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(sec ? { "X-Push-Secret": sec } : {}),
      },
      body: JSON.stringify(cmd),
    });
    if (r.status === 401) {
      return { ok: false, needAuth: true, message: "Chybí Azure secret — vlož ho v Nastavení nebo ?secret=..." };
    }
    if (!r.ok) return { ok: false, message: `HTTP ${r.status}` };
    return { ok: true, message: "Apollo provede do 3 s" };
  }

  const gid = getStoredGistId();
  const tok = getStoredToken();
  if (!gid || !tok) {
    return { ok: false, needAuth: true, message: "Chybí GitHub token nebo Gist ID v Nastavení." };
  }
  const r = await fetch(`https://api.github.com/gists/${gid}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${tok}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ files: { "commands.json": { content: JSON.stringify(cmd) } } }),
  });
  if (!r.ok) return { ok: false, message: `HTTP ${r.status}` };
  return { ok: true, message: "Apollo provede do 15 s" };
}

export async function fetchVojtaCommit(): Promise<{ commit?: VojtaCommitInfo; error?: string }> {
  const tok = getStoredToken();
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const r = await fetch(VOJTA_GH_API, { headers });
  if (!r.ok) {
    return {
      error: r.status === 403 ? "GitHub API limit (vlož token v Nastavení)" : `HTTP ${r.status}`,
    };
  }
  const c = (await r.json()) as {
    sha?: string;
    html_url?: string;
    commit?: { message?: string; author?: { date?: string } };
  };
  const sha = c.sha || "";
  return {
    commit: {
      sha,
      shortSha: sha.slice(0, 7),
      message: (c.commit?.message || "").split("\n")[0],
      dateStr: c.commit?.author?.date ? new Date(c.commit.author.date).toLocaleString("cs-CZ") : "",
      url: c.html_url || `https://github.com/Vojtik1112/vanoce-bot/commit/${sha}`,
    },
  };
}
