import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  BarChart3,
  Bot,
  ExternalLink,
  Flame,
  LayoutDashboard,
  MessageSquare,
  Moon,
  Power,
  RefreshCw,
  Scale,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  IS_AZURE_LIVE,
  bootstrapSecretFromUrl,
  dispatchRemoteCommand,
  fetchDashboardState,
  fetchLiveScreenshot,
  fetchVojtaCommit,
  getStoredAzureSecret,
  getStoredGistId,
  getStoredToken,
} from "./lib/api";
import { CONTEST_END_MS, FINALE_START_MS, fmtClock, fmtDur } from "./lib/format";
import { motionTokens } from "./lib/motionTokens";
import { playSfx } from "./lib/sound";
import type {
  ChartMetric,
  ChartScale,
  DashboardPayload,
  TabId,
  ThemeMode,
  ToastItem,
  VojtaCommitInfo,
} from "./types";
import {
  AccessibleModal,
  FireworksCanvas,
  type FireworksHandle,
  MotionButton,
  ScrollProgressLine,
  ToastStack,
} from "./components/MotionPrimitives";
import { OverviewTab } from "./components/tabs/OverviewTab";
import { MarketEventsTab } from "./components/tabs/MarketEventsTab";
import { BakeryTreeTab } from "./components/tabs/BakeryTreeTab";
import { SocialTab } from "./components/tabs/SocialTab";
import { AnalyticsTab } from "./components/tabs/AnalyticsTab";

bootstrapSecretFromUrl();

const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: "overview", label: "Přehled", icon: LayoutDashboard },
  { id: "market", label: "Trh & Eventy", icon: TrendingUp },
  { id: "bakery", label: "Pekárna & Strom", icon: Store },
  { id: "social", label: "Žebříčky & Chat", icon: MessageSquare },
  { id: "analytics", label: "Engine & Analytika", icon: BarChart3 },
];

export function App() {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<TabId>(() => {
    const saved = localStorage.getItem("vanoce_tab") as TabId | null;
    return saved && TABS.some(t => t.id === saved) ? saved : "overview";
  });
  const [theme, setTheme] = useState<ThemeMode>(() =>
    localStorage.getItem("vanoce_theme") === "dark" ? "dark" : "light"
  );
  const [fxEnabled, setFxEnabled] = useState<boolean>(() => localStorage.getItem("vanoce_hype_mode") !== "0");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => localStorage.getItem("vanoce_sound") === "1");
  const [chartMetric, setChartMetric] = useState<ChartMetric>(
    () => (localStorage.getItem("vanoce_chart_metric") as ChartMetric | null) || "cps"
  );
  const [chartScale, setChartScale] = useState<ChartScale>(
    () => (localStorage.getItem("vanoce_chart_scale") === "lin" ? "lin" : "log")
  );

  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [connStatus, setConnStatus] = useState<{ state: "ok" | "warn" | "err"; text: string }>({
    state: "warn",
    text: "Připojování…",
  });
  const [latencyMs, setLatencyMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [vojtaCommit, setVojtaCommit] = useState<VojtaCommitInfo | null>(null);
  const [vojtaError, setVojtaError] = useState<string | null>(null);

  const [shotUrl, setShotUrl] = useState<string | null>(null);
  const [shotMeta, setShotMeta] = useState("Čekám na snímek");
  const shotObjUrlRef = useRef<string | null>(null);

  const [configOpen, setConfigOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [gistInput, setGistInput] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const fxRef = useRef<FireworksHandle | null>(null);
  const prevStateRef = useRef<{
    rebirths: number | null;
    votes: number | null;
    golden: number | null;
    decisionTs: number;
    vojtaSha: string | null;
    sessionStartVotes: number | null;
    sessionStartMs: number;
  }>({
    rebirths: null,
    votes: null,
    golden: null,
    decisionTs: 0,
    vojtaSha: null,
    sessionStartVotes: null,
    sessionStartMs: Date.now(),
  });

  const pushToast = useCallback((title: string, message: string, kind: "ok" | "warn" | "info" = "ok") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-3), { id, title, message, kind }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4500);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("vanoce_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("vanoce_tab", tab);
  }, [tab]);

  useEffect(() => {
    localStorage.setItem("vanoce_hype_mode", fxEnabled ? "1" : "0");
  }, [fxEnabled]);

  useEffect(() => {
    localStorage.setItem("vanoce_sound", soundEnabled ? "1" : "0");
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem("vanoce_chart_metric", chartMetric);
  }, [chartMetric]);

  useEffect(() => {
    localStorage.setItem("vanoce_chart_scale", chartScale);
  }, [chartScale]);

  // Smooth 100ms live clock & cookie interpolation
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  const loadState = useCallback(async () => {
    try {
      const res = await fetchDashboardState();
      setLatencyMs(res.latencyMs);
      if (res.screenshotB64) {
        setShotUrl(res.screenshotB64);
        const kb = res.screenshotMeta?.bytes ? ` · ${Math.round(res.screenshotMeta.bytes / 1024)} KB` : "";
        setShotMeta(`${res.screenshotMeta?.updated_str || "Gist"}${kb}`);
      }
      if (!res.payload) {
        setConnStatus({
          state: res.waiting ? "warn" : "err",
          text: res.error || "Čekám na data",
        });
        return;
      }

      const data = res.payload;
      setPayload(data);

      const d = data.status;
      const age = Math.max(0, Math.round(Date.now() / 1000 - (d.ts || data.updated_at || Date.now() / 1000)));
      setConnStatus({
        state: age > 90 ? "err" : age > 35 ? "warn" : "ok",
        text: `Živá data · ${data.updated_str || ""} (před ${age} s)`,
      });

      const prev = prevStateRef.current;
      const myId = String(d.user_id || "66");
      const meP = (data.leaderboards?.players || []).find(p => String(p.id) === myId);
      const curVotes = meP ? meP.votes : (d.votes_total ?? null);

      if (prev.sessionStartVotes == null && curVotes != null && curVotes > 0) {
        prev.sessionStartVotes = curVotes;
        prev.sessionStartMs = Date.now();
      }
      if (prev.rebirths !== null && d.rebirths != null && d.rebirths > prev.rebirths) {
        pushToast(`Rebirth #${d.rebirths} dokončen!`, `Násobič ×${d.rebirth_multiplier}, body: ${d.rebirth_points}`);
        playSfx("rebirth", soundEnabled);
        fxRef.current?.burst(52);
      }
      if (d.rebirths != null) prev.rebirths = d.rebirths;

      if (prev.votes !== null && curVotes !== null && curVotes > prev.votes) {
        const dv = curVotes - prev.votes;
        pushToast(`+${dv} nový hlas připsán!`, `Celkem ${curVotes} hlasů`);
        playSfx("vote", soundEnabled);
        fxRef.current?.burst(38);
      }
      if (curVotes != null) prev.votes = curVotes;

      if (prev.golden !== null && (d.golden_claimed || 0) > prev.golden) {
        playSfx("golden", soundEnabled);
      }
      if (d.golden_claimed != null) prev.golden = d.golden_claimed;

      const decs = d.recent_decisions || [];
      if (decs.length > 0) {
        const newest = decs[decs.length - 1];
        if (prev.decisionTs > 0 && newest.ts > prev.decisionTs) {
          pushToast(
            newest.type === "target" ? "Nový cíl nákupu" : "Rozhodnutí bota",
            newest.summary,
            newest.type === "target" ? "warn" : "ok"
          );
          if (newest.type === "buy") playSfx("buy", soundEnabled);
        }
        prev.decisionTs = Math.max(prev.decisionTs, newest.ts || 0);
      }
    } catch (e) {
      setConnStatus({
        state: "err",
        text: `Chyba spojení (${e instanceof Error ? e.message : String(e)})`,
      });
    }
  }, [pushToast, soundEnabled]);

  const loadShot = useCallback(async () => {
    try {
      const res = await fetchLiveScreenshot();
      if (!res) return;
      if (shotObjUrlRef.current) {
        URL.revokeObjectURL(shotObjUrlRef.current);
        shotObjUrlRef.current = null;
      }
      if (res.isObjectUrl) shotObjUrlRef.current = res.url;
      setShotUrl(res.url);
      setShotMeta(res.meta);
    } catch {
      // ignore screenshot errors
    }
  }, []);

  const loadVojta = useCallback(async () => {
    try {
      const res = await fetchVojtaCommit();
      if (res.commit) {
        setVojtaCommit(res.commit);
        setVojtaError(null);
        const prevSha = prevStateRef.current.vojtaSha;
        if (prevSha && prevSha !== res.commit.sha) {
          pushToast("Vojtěch pushnul nový commit!", `${res.commit.shortSha}: ${res.commit.message}`, "warn");
          playSfx("alert", soundEnabled);
        }
        prevStateRef.current.vojtaSha = res.commit.sha;
      } else if (res.error) {
        setVojtaError(res.error);
      }
    } catch {
      // ignore network errors
    }
  }, [pushToast, soundEnabled]);

  useEffect(() => {
    void loadState();
    void loadShot();
    void loadVojta();
    const tState = window.setInterval(() => void loadState(), IS_AZURE_LIVE ? 3000 : 15000);
    const tShot = window.setInterval(() => void loadShot(), IS_AZURE_LIVE ? 15000 : 30000);
    const tGh = window.setInterval(() => void loadVojta(), 60000);
    return () => {
      window.clearInterval(tState);
      window.clearInterval(tShot);
      window.clearInterval(tGh);
    };
  }, [loadState, loadShot, loadVojta]);

  const sendCommand = useCallback(
    async (cmdPayload: Record<string, unknown>, label: string) => {
      const res = await dispatchRemoteCommand(cmdPayload);
      if (res.needAuth) {
        pushToast("Vyžadováno ověření", res.message, "warn");
        setGistInput(getStoredGistId());
        setTokenInput(IS_AZURE_LIVE ? getStoredAzureSecret() : getStoredToken());
        setConfigOpen(true);
        return;
      }
      pushToast(res.ok ? `Odesláno: ${label}` : "Chyba příkazu", res.message, res.ok ? "ok" : "warn");
    },
    [pushToast]
  );

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (k === "1") setTab("overview");
      else if (k === "2") setTab("market");
      else if (k === "3") setTab("bakery");
      else if (k === "4") setTab("social");
      else if (k === "5") setTab("analytics");
      else if (k === "t") setTheme(prev => (prev === "light" ? "dark" : "light"));
      else if (k === "m") setSoundEnabled(prev => !prev);
      else if (k === "f") setFxEnabled(prev => !prev);
      else if (k === "l") setChartScale(prev => (prev === "log" ? "lin" : "log"));
      else if (k === "r") {
        void loadState();
        pushToast("Obnovuji data", "Stahuji čerstvý stav…", "info");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loadState, pushToast]);

  const ctrl = payload?.control || {};
  const d = payload?.status;
  const ev = d?.event;
  const dt = d ? Math.max(0, Math.min(120, nowMs / 1000 - (d.state_ts || d.ts || nowMs / 1000))) : 0;
  const contestRemSec = Math.max(0, (CONTEST_END_MS - nowMs) / 1000);
  const finaleRemSec = Math.max(0, (FINALE_START_MS - nowMs) / 1000);
  const evCountdown = ev?.active
    ? Math.max(0, Math.round(Number(ev.ends_in || 0) - dt))
    : ev?.next_in != null
      ? Math.max(0, Math.round(Number(ev.next_in) - dt))
      : null;

  const renderTabContent = () => {
    if (!payload) {
      return (
        <div className="card" style={{ padding: 36, textAlign: "center" }}>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{connStatus.text}</div>
          <div className="dim">
            {IS_AZURE_LIVE
              ? "Dashboard je připojen na Azure Container App (refresh 3 s)."
              : "Pro GitHub Pages klikni na Nastavení a vlož Gist ID."}
          </div>
        </div>
      );
    }

    switch (tab) {
      case "overview":
        return (
          <OverviewTab
            payload={payload}
            nowMs={nowMs}
            chartMetric={chartMetric}
            chartScale={chartScale}
            onChartMetric={setChartMetric}
            onChartScale={setChartScale}
            vojtaCommit={vojtaCommit}
            vojtaError={vojtaError}
            shotUrl={shotUrl}
            shotMeta={shotMeta}
            onRefreshShot={() => void loadShot()}
            onOpenShot={() => setLightboxOpen(true)}
            onJumpToEvents={() => setTab("market")}
            sessionStartVotes={prevStateRef.current.sessionStartVotes}
            sessionStartMs={prevStateRef.current.sessionStartMs}
          />
        );
      case "market":
        return <MarketEventsTab payload={payload} nowMs={nowMs} />;
      case "bakery":
        return <BakeryTreeTab payload={payload} nowMs={nowMs} />;
      case "social":
        return <SocialTab payload={payload} />;
      case "analytics":
        return (
          <AnalyticsTab
            payload={payload}
            latencyMs={latencyMs}
            onCopySuccess={() => pushToast("JSON zkopírován", "Snapshot telemetrie uložen do schránky.")}
          />
        );
      default: {
        const _exhaustive: never = tab;
        throw new Error(`Unhandled tab: ${String(_exhaustive)}`);
      }
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <ScrollProgressLine />
      <FireworksCanvas enabled={fxEnabled} handleRef={fxRef} />
      <ToastStack toasts={toasts} />

      <div className="shell">
        <header className="cmd-header">
          <div className="cmd-top">
            <div className="brand-cluster">
              <div className="brand-mark">
                <div>
                  <div className="brand-title">VanoceBot</div>
                  <div className="brand-sub">
                    <span className={`live-dot ${connStatus.state === "ok" ? "" : connStatus.state}`} />
                    <span>{connStatus.text}</span>
                    {latencyMs > 0 && <span className="mono">· {latencyMs} ms</span>}
                  </div>
                </div>
              </div>
            </div>

            <div className="status-pills">
              <span className="pill mono">Konec soutěže: {fmtDur(contestRemSec)}</span>
              <span className={`pill mono ${d?.finale_active || finaleRemSec <= 0 ? "amber" : ""}`}>
                <Flame size={12} />
                {d?.finale_active || finaleRemSec <= 0 ? "2× FINÁLE AKTIVNÍ" : `2× Finále za ${fmtDur(finaleRemSec)}`}
              </span>
              {evCountdown != null && (
                <button
                  type="button"
                  className={`pill clickable mono ${ev?.active ? "purple" : ""}`}
                  onClick={() => setTab("market")}
                  title="Otevřít panel Trh & Eventy"
                >
                  <Sparkles size={12} />
                  {ev?.active
                    ? `${ev.title || "Event"} (${fmtClock(evCountdown)})`
                    : `Další event za ${fmtClock(evCountdown)}`}
                </button>
              )}
            </div>
          </div>

          <div className="cmd-bottom">
            <nav className="nav-tabs" aria-label="Hlavní navigace">
              {TABS.map(t => {
                const Icon = t.icon;
                const active = tab === t.id;
                const badge =
                  t.id === "social" && payload?.chat_messages?.length
                    ? payload.chat_messages.length
                    : t.id === "market" && ev?.active
                      ? "LIVE"
                      : null;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`nav-tab${active ? " active" : ""}`}
                    onClick={() => setTab(t.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-nav-tab"
                        className="nav-tab-pill"
                        transition={motionTokens.spring.snappy}
                      />
                    )}
                    <Icon size={14} />
                    <span>{t.label}</span>
                    {badge != null && <span className="tab-count mono">{badge}</span>}
                  </button>
                );
              })}
            </nav>

            <div className="toolbar">
              <MotionButton
                className={`btn sm${ctrl.buy !== false ? " on-green" : ""}`}
                onClick={() =>
                  void sendCommand({ action: "set_control", buy: ctrl.buy === false }, `Nákupy ${ctrl.buy === false ? "ON" : "OFF"}`)
                }
              >
                <ShoppingCart size={12} /> Nákupy: {ctrl.buy !== false ? "ON" : "OFF"}
              </MotionButton>

              <MotionButton
                className={`btn sm${ctrl.turbo !== false ? " on-green" : ""}`}
                onClick={() =>
                  void sendCommand({ action: "set_control", turbo: ctrl.turbo === false }, `Turbo ${ctrl.turbo === false ? "ON" : "OFF"}`)
                }
              >
                <Zap size={12} /> Turbo: {ctrl.turbo !== false ? "ON" : "OFF"}
              </MotionButton>

              <MotionButton
                className={`btn sm${ctrl.auto_rebirth !== false ? " on" : ""}`}
                onClick={() =>
                  void sendCommand(
                    { action: "set_control", auto_rebirth: ctrl.auto_rebirth === false },
                    `Auto-RB ${ctrl.auto_rebirth === false ? "ON" : "OFF"}`
                  )
                }
              >
                <Bot size={12} /> Auto-RB: {ctrl.auto_rebirth !== false ? "ON" : "OFF"}
              </MotionButton>

              <MotionButton
                className={`btn sm${ctrl.equalize_top5 !== false ? " on" : ""}`}
                title="Dynamicky vyrovnává TOP 10 her"
                onClick={() =>
                  void sendCommand(
                    { action: "set_control", equalize_top5: ctrl.equalize_top5 === false },
                    `Equalize TOP10 ${ctrl.equalize_top5 === false ? "ON" : "OFF"}`
                  )
                }
              >
                <Scale size={12} /> Eq10: {ctrl.equalize_top5 !== false ? "ON" : "OFF"}
              </MotionButton>

              <div className="sep" />

              <MotionButton
                className="btn sm"
                onClick={() => {
                  if (confirm("Naplánovat jednorázový rebirth hned po dosažení ceny?")) {
                    void sendCommand({ action: "rebirth_go" }, "Rebirth teď");
                  }
                }}
              >
                <RefreshCw size={12} /> Rebirth
              </MotionButton>

              <MotionButton
                className="btn sm"
                onClick={() => {
                  if (confirm("Restartovat mainbot3 na apollu?")) {
                    void sendCommand({ action: "restart" }, "Restart bota");
                  }
                }}
              >
                <Power size={12} />
              </MotionButton>

              <MotionButton
                className="btn sm primary"
                onClick={() => {
                  if (confirm("Stáhnout novou verzi bota z GitHubu (selfupdate) a restartovat?")) {
                    void sendCommand({ action: "selfupdate" }, "SelfUpdate");
                  }
                }}
              >
                <Upload size={12} /> Update
              </MotionButton>

              <div className="sep" />

              <MotionButton
                className={`btn sm icon-only${fxEnabled ? " on" : ""}`}
                title="Efekty & ohňostroje (klávesa F)"
                onClick={() => setFxEnabled(v => !v)}
              >
                <Sparkles size={13} />
              </MotionButton>

              <MotionButton
                className={`btn sm icon-only${soundEnabled ? " on" : ""}`}
                title="Zvuky (klávesa M)"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playSfx("vote", true);
                }}
              >
                {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
              </MotionButton>

              <MotionButton
                className="btn sm icon-only"
                title="Přepnout světlý / tmavý motiv (klávesa T)"
                onClick={() => setTheme(prev => (prev === "light" ? "dark" : "light"))}
              >
                {theme === "light" ? <Moon size={13} /> : <Sun size={13} />}
              </MotionButton>

              <a
                className="btn sm icon-only"
                href="https://projekts.spst.cz/vanocni-soutez"
                target="_blank"
                rel="noopener noreferrer"
                title="Otevřít Vánoční soutěž"
              >
                <ExternalLink size={13} />
              </a>

              <MotionButton
                className="btn sm icon-only"
                title="Nastavení připojení"
                onClick={() => {
                  setGistInput(getStoredGistId());
                  setTokenInput(IS_AZURE_LIVE ? getStoredAzureSecret() : getStoredToken());
                  setConfigOpen(true);
                }}
              >
                <Settings size={13} />
              </MotionButton>
            </div>
          </div>
        </header>

        <main>
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: reduce ? 0 : motionTokens.distance.sm }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -motionTokens.distance.sm }}
              transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
            >
              {renderTabContent()}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="kbd-footer">
          <span>
            <kbd>1</kbd>–<kbd>5</kbd> Sekce
          </span>
          <span>
            <kbd>T</kbd> Motiv (Light/Dark)
          </span>
          <span>
            <kbd>L</kbd> Log/Lin graf
          </span>
          <span>
            <kbd>F</kbd> FX efekty
          </span>
          <span>
            <kbd>M</kbd> Zvuk
          </span>
          <span>
            <kbd>R</kbd> Obnovit
          </span>
        </footer>
      </div>

      {/* Accessible Config Modal */}
      <AccessibleModal open={configOpen} onClose={() => setConfigOpen(false)} titleId="cfg-modal-title">
        <h2 id="cfg-modal-title" style={{ fontSize: 17, fontWeight: 800, marginBottom: 6 }}>
          Nastavení připojení
        </h2>
        <p className="dim" style={{ marginBottom: 14 }}>
          {IS_AZURE_LIVE
            ? "Pro vzdálené ovládání na Azure Container App vlož X-Push-Secret (ukládá se lokálně v prohlížeči)."
            : "Gist ID slouží pro čtení živých dat. GitHub token je potřeba jen pro ovládací tlačítka."}
        </p>
        {!IS_AZURE_LIVE && (
          <div style={{ marginBottom: 12 }}>
            <label htmlFor="cfg-gist" className="dim" style={{ display: "block", marginBottom: 4 }}>
              Gist ID
            </label>
            <input
              id="cfg-gist"
              className="input mono"
              value={gistInput}
              onChange={e => setGistInput(e.target.value)}
              placeholder="96cec0b0af9ab8f96f8141ebeaf09abc"
            />
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <label htmlFor="cfg-tok" className="dim" style={{ display: "block", marginBottom: 4 }}>
            {IS_AZURE_LIVE ? "Azure Push Secret" : "GitHub token (pro ovládání)"}
          </label>
          <input
            id="cfg-tok"
            type="password"
            className="input mono"
            value={tokenInput}
            onChange={e => setTokenInput(e.target.value)}
            placeholder={IS_AZURE_LIVE ? "secret..." : "ghp_..."}
          />
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <MotionButton className="btn" onClick={() => setConfigOpen(false)}>
            Zavřít
          </MotionButton>
          <MotionButton
            className="btn primary"
            onClick={() => {
              if (!IS_AZURE_LIVE) {
                if (gistInput.trim()) localStorage.setItem("vanoce_gist", gistInput.trim());
                else localStorage.removeItem("vanoce_gist");
              }
              if (IS_AZURE_LIVE) {
                if (tokenInput.trim()) localStorage.setItem("vanoce_azure_secret", tokenInput.trim());
                else localStorage.removeItem("vanoce_azure_secret");
              } else {
                if (tokenInput.trim()) localStorage.setItem("vanoce_gh_token", tokenInput.trim());
                else localStorage.removeItem("vanoce_gh_token");
              }
              setConfigOpen(false);
              void loadState();
              void loadVojta();
            }}
          >
            Uložit
          </MotionButton>
        </div>
      </AccessibleModal>

      {/* Accessible Screenshot Lightbox Modal */}
      <AccessibleModal open={lightboxOpen} onClose={() => setLightboxOpen(false)} titleId="shot-modal-title" wide>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <span id="shot-modal-title" style={{ fontSize: 13, fontWeight: 700 }}>
            Živý snímek stránky ({shotMeta})
          </span>
          <MotionButton className="btn sm" onClick={() => setLightboxOpen(false)}>
            Zavřít (Esc)
          </MotionButton>
        </div>
        {shotUrl && (
          <img
            src={shotUrl}
            alt="Zvětšený snímek soutěžní stránky"
            style={{ maxWidth: "90vw", maxHeight: "82vh", borderRadius: 10, display: "block" }}
          />
        )}
      </AccessibleModal>
    </MotionConfig>
  );
}
