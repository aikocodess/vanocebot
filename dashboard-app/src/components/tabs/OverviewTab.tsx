import { useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Activity,
  Award,
  Camera,
  Cookie,
  Flame,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Vote,
  Zap,
} from "lucide-react";
import {
  CONTEST_END_MS,
  MAX_REBIRTH_CAP,
  effectIsGood,
  fmt,
  fmtClock,
  fmtDur,
  fmtFull,
  fmtMult,
  fmtTimeOfDay,
} from "../../lib/format";
import { motionTokens, staggerContainer, staggerItem } from "../../lib/motionTokens";
import type {
  ChartMetric,
  ChartScale,
  DashboardPayload,
  HistoryPoint,
  VojtaCommitInfo,
} from "../../types";
import { GpuProgressBar, MotionButton, MotionCard, SafeAvatar } from "../MotionPrimitives";
import { TelemetryChart } from "../charts/TelemetryChart";

function calcVoteRate(hist: HistoryPoint[], key: "user" | "rival" | "matyas" | "vojtix", cur: number): number | null {
  const pts = hist.filter(h => h[key] != null && h.ts);
  if (pts.length < 2) return null;
  const hrs = (Date.now() / 1000 - pts[0].ts) / 3600;
  if (hrs < 0.1) return null;
  const firstVal = Number(pts[0][key] ?? 0);
  return Math.max(0, cur - firstVal) / hrs;
}

export function OverviewTab({
  payload,
  nowMs,
  chartMetric,
  chartScale,
  onChartMetric,
  onChartScale,
  vojtaCommit,
  vojtaError,
  shotUrl,
  shotMeta,
  onRefreshShot,
  onOpenShot,
  onJumpToEvents,
  sessionStartVotes,
  sessionStartMs,
}: {
  payload: DashboardPayload;
  nowMs: number;
  chartMetric: ChartMetric;
  chartScale: ChartScale;
  onChartMetric: (m: ChartMetric) => void;
  onChartScale: (s: ChartScale) => void;
  vojtaCommit: VojtaCommitInfo | null;
  vojtaError: string | null;
  shotUrl: string | null;
  shotMeta: string;
  onRefreshShot: () => void;
  onOpenShot: () => void;
  onJumpToEvents: () => void;
  sessionStartVotes: number | null;
  sessionStartMs: number;
}) {
  const reduce = useReducedMotion();
  const d = payload.status || {};
  const plan = d.plan || {};
  const tgt = plan.target || null;
  const rb = d.rebirth_status || {};
  const lb = payload.leaderboards || {};
  const hist = payload.history || [];
  const rbHist = payload.rebirth_history || [];
  const players = lb.players || [];
  const projects = lb.projects || [];

  const dt = Math.max(0, Math.min(120, nowMs / 1000 - (d.state_ts || d.ts || nowMs / 1000)));
  const liveCookies = Number(d.cookies || 0) + Number(d.cps || 0) * dt;
  const goldenRes = Number(d.golden_reserve || 0);
  const resPct = goldenRes > 0 ? Math.min(100, (liveCookies / goldenRes) * 100) : 100;
  const goldenIn = d.golden_in != null ? Math.max(0, Math.round(Number(d.golden_in) - dt)) : null;
  const boostLeft = d.boost_left != null ? Math.max(0, Math.round(Number(d.boost_left) - dt)) : 0;
  const milkPct = d.milk_capacity ? Math.min(100, (100 * Number(d.milk || 0)) / Number(d.milk_capacity)) : 0;

  const myId = String(d.user_id || "66");
  const meP = players.find(p => String(p.id) === myId);
  const myVotes = meP ? meP.votes : Number(d.votes_total ?? 0);
  const curRbN = Number(d.rebirths || 0);
  const curMultN = Number(d.rebirth_multiplier || 1);
  const curBonus = Number(d.bonus_bought_total || 0);
  const isCapFarming = curRbN >= MAX_REBIRTH_CAP || curMultN >= 1e250;
  const showShowdown = curRbN >= 1800 || isCapFarming;

  // Max rebirth countdown estimate (#2195 / 1e250)
  const maxRbInfo = useMemo(() => {
    const remRb = Math.max(0, MAX_REBIRTH_CAP - curRbN);
    const pctMax = Math.min(100, (curRbN / MAX_REBIRTH_CAP) * 100);
    if (isCapFarming) return { remRb: 0, pctMax: 100, etaSec: 0 };
    const recent3 = rbHist
      .slice(-3)
      .map(r => Number(r.duration_sec || 0))
      .filter(x => x >= 5);
    const curRunEst = Number(rb.est_total_run_sec || 0);
    const baseDur = Math.max(
      5.5,
      recent3.length ? recent3.reduce((a, b) => a + b, 0) / recent3.length : curRunEst >= 5 ? curRunEst : 120
    );
    let etaSec = Math.max(0, Number(rb.eta_sec ?? baseDur) - dt);
    let dur = baseDur;
    for (let i = curRbN + 1; i < MAX_REBIRTH_CAP; i++) {
      dur = Math.max(5.5, dur * 0.9016);
      etaSec += dur;
    }
    return { remRb, pctMax, etaSec };
  }, [curRbN, isCapFarming, rbHist, rb.est_total_run_sec, rb.eta_sec, dt]);

  const fScore = Number(d.fraud_score || 0);
  const fLim = Number(d.fraud_limit || 1000);
  const ev = d.event;
  const evActive = Boolean(ev?.active);
  const evEndsIn = ev?.ends_in != null ? Math.max(0, Math.round(ev.ends_in - dt)) : 0;

  const remH = Math.max(0, (CONTEST_END_MS - nowMs) / 3600000);
  const myRate = calcVoteRate(hist, "user", myVotes);

  const spyRows = [
    { uid: "59", histKey: "rival" as const, title: "Vojtěch Novák (vojtikkk)", sub: "Žebříček + GitHub" },
    { uid: "1", histKey: "matyas" as const, title: "Matyáš Odehnal (lokkisan)", sub: "/people/1 · Admin" },
    { uid: "12", histKey: "vojtix" as const, title: "Vojtix (vojtix)", sub: "/people/12" },
  ];

  const cbProj = projects.find(p => String(p.id) === "19");
  const phProj = projects.find(p => String(p.id) === String(d.vote_target || 39));
  const maxPlayerVotes = Math.max(...players.slice(0, 5).map(p => p.votes), 1);
  const maxProjectVotes = Math.max(...projects.slice(0, 5).map(p => p.votes), 1);
  const rivalP = players.find(p => String(p.id) === "59");
  const leadDiff = meP && rivalP ? meP.votes - rivalP.votes : null;

  const decisions = (d.recent_decisions || []).slice().reverse();

  return (
    <div>
      {/* Contextual Alert / Active Event Strip */}
      <AnimatePresence mode="wait">
        {d.disqualified ? (
          <motion.div
            key="disq"
            className="alert-strip err"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <span>Účet je označen jako DISQUALIFIED!</span>
            <span className="pill red">STOP</span>
          </motion.div>
        ) : d.fraud_safe_mode ? (
          <motion.div
            key="fraud-guard"
            className="alert-strip warn"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <span>
              Fraud Guard pozastavil klikání (skóre {fScore}/{fLim}).
            </span>
            <span className="pill amber">SAFE MODE</span>
          </motion.div>
        ) : boostLeft > 0 ? (
          <motion.div
            key="fever"
            className="alert-strip fever"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Flame size={16} /> Mléčná horečka ×{d.boost_mult || 3} aktivní — CPS i kliky násobeny!
            </span>
            <span className="pill green mono">{boostLeft} s</span>
          </motion.div>
        ) : evActive && ev ? (
          <motion.div
            key="event"
            className="alert-strip event"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <Sparkles size={16} />
              <strong>Hodinový event: {ev.title || ev.name}</strong>
              {(ev.effects || []).map((ef, idx) => (
                <span key={idx} className={`pill mono ${effectIsGood(ef) ? "green" : "red"}`}>
                  {ef.label || `${ef.type} ×${ef.mult}`}
                </span>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="pill purple mono">zbývá {fmtClock(evEndsIn)}</span>
              <MotionButton className="btn sm" onClick={onJumpToEvents}>
                Detail eventu
              </MotionButton>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Final Showdown & 100-Vote Telegram Milestone Hero (preserves commit 87c1f69) */}
      {showShowdown && (
        <motion.section
          className="showdown-hero"
          initial={{ opacity: 0, y: reduce ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
        >
          <div className="sd-top">
            <div>
              <span className="pill accent">
                {isCapFarming ? "MAX CAP 10²⁵⁰ · FARMA HLASŮ LIVE" : "FINAL SHOWDOWN · ODPOČET DO #2 195"}
              </span>
              <h2 style={{ fontSize: "clamp(20px, 2vw, 27px)", fontWeight: 800, marginTop: 8, letterSpacing: "-0.025em" }}>
                {isCapFarming
                  ? "Rebirth strop 10²⁵⁰ dosažen — sypeme bonusové hlasy!"
                  : `Zbývá ${maxRbInfo.remRb.toLocaleString("cs-CZ")} rebirthů do stropu #2 195`}
              </h2>
              <p className="muted" style={{ fontSize: 13, marginTop: 3 }}>
                Cena bonusového hlasu: <strong className="mono">{fmt(d.bonus_vote_cost)}</strong> · celkem bonusů{" "}
                <strong className="mono">{curBonus}×</strong>
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="sd-big mono">
                {isCapFarming ? `${myVotes.toLocaleString("cs-CZ")} hl.` : fmtClock(maxRbInfo.etaSec)}
              </div>
              <div className="dim mono" style={{ marginTop: 4 }}>
                {isCapFarming
                  ? (() => {
                      const gained = Math.max(0, myVotes - (sessionStartVotes ?? myVotes));
                      const mins = Math.max(0.05, (nowMs - sessionStartMs) / 60000);
                      const pace = (gained / mins).toFixed(1);
                      return gained > 0
                        ? `+${gained} hl. v relaci · ${pace} hl./min`
                        : `Bonusů koupeno: ${curBonus}×`;
                    })()
                  : `Postup ${maxRbInfo.pctMax.toFixed(2)} %`}
              </div>
            </div>
          </div>

          <div className="bar-meta">
            <span>
              {isCapFarming
                ? `Další Telegram milník: ${Math.ceil((curBonus + 1) / 100) * 100} bonusů`
                : `Postup do MAXIMA: ${curRbN.toLocaleString("cs-CZ")} / ${MAX_REBIRTH_CAP.toLocaleString("cs-CZ")}`}
            </span>
            <span className="mono">
              {isCapFarming ? `${curBonus % 100} / 100` : `${maxRbInfo.pctMax.toFixed(2)} %`}
            </span>
          </div>
          <GpuProgressBar
            pct={isCapFarming ? ((curBonus % 100) / 100) * 100 : maxRbInfo.pctMax}
            tone="pink"
            large
          />
        </motion.section>
      )}

      {/* Row 1: 5 Animated KPI Cards */}
      <motion.section
        className="grid g-kpi"
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
      >
        <motion.div variants={staggerItem} className={`card${boostLeft > 0 ? " highlight" : ""}`}>
          <div className="card-head">
            <span className="card-title">
              <Cookie size={13} /> Banka
            </span>
            <span className="pill mono">{d.mode || "v5.4"}</span>
          </div>
          <div className="kpi-val mono">{Math.abs(liveCookies) >= 1e12 ? fmt(liveCookies) : fmtFull(liveCookies)}</div>
          {Math.abs(liveCookies) >= 1e12 && <div className="kpi-exact mono">{fmtFull(liveCookies)}</div>}
          <div className="bar-meta">
            <span>Golden rezerva ({resPct.toFixed(0)} %)</span>
            <span className="mono">{fmt(goldenRes)}</span>
          </div>
          <GpuProgressBar pct={resPct} tone="amber" />
        </motion.div>

        <motion.div variants={staggerItem} className="card">
          <div className="card-head">
            <span className="card-title">
              <Zap size={13} /> Produkce
            </span>
            <span className={`pill mono ${boostLeft > 0 ? "green" : ""}`}>
              {boostLeft > 0 ? `Horečka ×${d.boost_mult} (${boostLeft}s)` : `Mléko ${Math.round(milkPct)} %`}
            </span>
          </div>
          <div className="kpi-val mono">{fmt(d.cps)}/s</div>
          <div className="kpi-sub">
            Efektivně <strong className="mono">{fmt(d.eff_income_sec || plan.eff_income_sec)}/s</strong> · klik{" "}
            <strong className="mono">{fmt(d.click_power)}</strong>
          </div>
          <div className="bar-meta">
            <span>Sklenice mléka</span>
            <span className="mono">{boostLeft > 0 ? "AKTIVNÍ" : `${Math.round(milkPct)} %`}</span>
          </div>
          <GpuProgressBar pct={boostLeft > 0 ? 100 : milkPct} tone={boostLeft > 0 ? "green" : "purple"} />
        </motion.div>

        <motion.div variants={staggerItem} className="card">
          <div className="card-head">
            <span className="card-title">
              <Vote size={13} /> Hlasy
            </span>
            <span className="pill green mono">{meP ? `#${meP.rank} z TOP 10` : "mimo TOP 10"}</span>
          </div>
          <div className="kpi-val mono">{myVotes.toLocaleString("cs-CZ")} hl.</div>
          <div className="kpi-sub">
            Bonusy <strong className="mono">{curBonus}×</strong> · další za{" "}
            <strong className="mono">{fmt(d.bonus_vote_cost)}</strong>
          </div>
          <div className="bar-meta">
            <span>TG milník (každých 100 bonusů)</span>
            <span className="mono">{curBonus % 100}/100</span>
          </div>
          <GpuProgressBar pct={((curBonus % 100) / 100) * 100} tone="pink" />
        </motion.div>

        <motion.div variants={staggerItem} className="card">
          <div className="card-head">
            <span className="card-title">
              <Sparkles size={13} /> Zlatý perníček & Kliky
            </span>
            <span className="pill mono">{d.golden_claimed || 0}×</span>
          </div>
          <div className="kpi-val mono">{goldenIn == null ? "--" : goldenIn <= 0 ? "Aktivní!" : `za ${goldenIn} s`}</div>
          <div className="kpi-sub">
            Zbývá{" "}
            <strong className="mono">
              {d.clicks_left_this_minute ?? "--"}/min · {fmtFull(d.clicks_left_this_hour)}/h
            </strong>
          </div>
          <div className="bar-meta">
            <span>Tempo kliku {d.click_rate_throttled ? "(brzda)" : ""}</span>
            <span className="mono">{Number(d.click_rate_eff || 0).toFixed(2)}/s</span>
          </div>
          <GpuProgressBar pct={Math.min(100, (Number(d.click_rate_eff || 0) / 9.4) * 100)} tone="blue" />
        </motion.div>

        <motion.div variants={staggerItem} className="card">
          <div className="card-head">
            <span className="card-title">
              {fScore === 0 ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />} Fraud ochrana
            </span>
            <span className={`pill ${fScore === 0 ? "green" : fScore < 200 ? "amber" : "red"}`}>
              {d.fraud_safe_mode ? "GUARD" : fScore === 0 ? "OK" : "POZOR"}
            </span>
          </div>
          <div className="kpi-val mono">
            {fScore} / {fLim}
          </div>
          <div className="kpi-sub">
            {d.fraud_flags && Object.values(d.fraud_flags).some(v => v > 0)
              ? Object.entries(d.fraud_flags)
                  .filter(([, v]) => v > 0)
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(" · ")
              : "Čistý účet (0 flagů)"}
          </div>
          <div className="bar-meta">
            <span>Limit guardu 200</span>
            <span className="mono">{((100 * fScore) / Math.max(1, fLim)).toFixed(0)} %</span>
          </div>
          <GpuProgressBar pct={(100 * fScore) / Math.max(1, fLim)} tone={fScore < 200 ? "amber" : "red"} />
        </motion.div>
      </motion.section>

      {/* Row 2: Live Race Bar */}
      <section className="mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Trophy size={13} /> Živý závod o 1. místo (TOP 5 hráčů & TOP 5 her)
            </span>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {d.vote_race && (
                <span className={`pill mono ${d.vote_race.equalize_enabled ? "purple" : ""}`}>
                  {d.vote_race.equalize_enabled ? `Equalize TOP ${d.vote_race.equalize_top_n}: ON` : "Cíl: PixelHop"}
                </span>
              )}
              {leadDiff != null && (
                <span className={`pill mono ${leadDiff >= 0 ? "green" : "amber"}`}>
                  #{meP?.rank} · {leadDiff > 0 ? `+${leadDiff} před Vojtou` : leadDiff < 0 ? `${leadDiff} na Vojtu` : "Remíza"}
                </span>
              )}
            </div>
          </div>
          <div className="grid g-2">
            <div className="race-list">
              {players.slice(0, 5).map(p => {
                const isMe = String(p.id) === myId;
                const isRival = String(p.id) === "59";
                const isMatyas = String(p.id) === "1";
                const pct = Math.max(4, (100 * p.votes) / maxPlayerVotes);
                return (
                  <div key={p.id} className={`race-row${isMe ? " me" : ""}`}>
                    <span className="mono dim">#{p.rank}</span>
                    <SafeAvatar src={p.avatar} fallback={p.name.slice(0, 1).toUpperCase()} />
                    <span className="race-name">
                      {p.name}
                      {isMe ? " (ty)" : ""}
                    </span>
                    <GpuProgressBar
                      pct={pct}
                      tone={isMe ? "pink" : isRival ? "red" : isMatyas ? "amber" : "blue"}
                    />
                    <span className="mono" style={{ textAlign: "right", fontWeight: 700 }}>
                      {p.votes} hl.
                    </span>
                  </div>
                );
              })}
              {players.length === 0 && <div className="dim">Načítám pořadí hráčů…</div>}
            </div>

            <div className="race-list">
              {projects.slice(0, 5).map(p => {
                const isTarget = String(p.id) === String(d.vote_target || 39);
                const isCb = String(p.id) === "19";
                const pct = Math.max(4, (100 * p.votes) / maxProjectVotes);
                return (
                  <div key={p.id} className={`race-row${isTarget ? " me" : ""}`}>
                    <span className="mono dim">#{p.rank}</span>
                    <SafeAvatar src={p.thumb} fallback={p.name.slice(0, 1).toUpperCase()} />
                    <span className="race-name">{p.name}</span>
                    <GpuProgressBar pct={pct} tone={isTarget ? "pink" : isCb ? "amber" : "purple"} />
                    <span className="mono" style={{ textAlign: "right", fontWeight: 700 }}>
                      {p.votes} hl.
                    </span>
                  </div>
                );
              })}
              {projects.length === 0 && <div className="dim">Načítám pořadí her…</div>}
            </div>
          </div>
        </MotionCard>
      </section>

      {/* Row 3: Next Purchase Plan + Rebirth Prediction */}
      <section className="grid g-2 mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Target size={13} /> Další nákup & strategie
            </span>
            <span className={`pill ${tgt?.first_time ? "amber" : "green"}`}>
              {tgt ? (tgt.first_time ? "Nový tier / milník" : tgt.saving ? "Spoří" : "Kupuje") : plan.action || "Čeká"}
            </span>
          </div>
          <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-0.02em" }}>
            {tgt ? `${tgt.icon || ""} ${tgt.name || tgt.key}` : "Žádný aktivní cíl"}
          </div>
          <div className="dim" style={{ marginTop: 4 }}>
            {tgt?.reason || "Nákupy jsou vypnuté nebo probíhá koncová fáze."}
          </div>
          <div className="bar-meta">
            <span>Postup k cíli</span>
            <span className="mono">
              {tgt && tgt.cookies_needed > 0
                ? `${Math.min(100, (liveCookies / tgt.cookies_needed) * 100).toFixed(1)} %`
                : "0 %"}
            </span>
          </div>
          <GpuProgressBar
            pct={tgt && tgt.cookies_needed > 0 ? Math.min(100, (liveCookies / tgt.cookies_needed) * 100) : 0}
            tone="pink"
          />
          <div className="kv-grid cols-4">
            <div>
              <div className="kv-k">ETA</div>
              <div className="kv-v mono">{tgt ? fmtDur(tgt.eta_sec) : "--"}</div>
            </div>
            <div>
              <div className="kv-k">Návratnost</div>
              <div className="kv-v mono">{tgt?.payback_sec ? fmtDur(tgt.payback_sec) : "--"}</div>
            </div>
            <div>
              <div className="kv-k">Cena</div>
              <div className="kv-v mono">{tgt ? fmt(tgt.cost) : "--"}</div>
            </div>
            <div>
              <div className="kv-k">Zisk eff CPS</div>
              <div className="kv-v mono pos">{tgt?.delta_eff_cps ? `+${fmt(tgt.delta_eff_cps)}/s` : "--"}</div>
            </div>
          </div>
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <TrendingUp size={13} /> Rebirth predikce
            </span>
            <span className="pill mono accent">
              #{curRbN} · {fmtMult(curMultN)} → {fmtMult(rb.next_multiplier)}
            </span>
          </div>
          <div className="mono" style={{ fontSize: 19, fontWeight: 800 }}>
            {rb.eta_sec != null
              ? `Za ${fmtDur(Math.max(0, rb.eta_sec - dt))}${rb.eta_at_ts ? ` (cca ${fmtTimeOfDay(rb.eta_at_ts)})` : ""}`
              : "--"}
          </div>
          <div className="dim" style={{ marginTop: 4 }}>
            {rb.eta_source ? `Model: ${rb.eta_source}` : rb.reason || "--"}
          </div>
          <div className="bar-meta">
            <span>{rb.reason || "--"}</span>
            <span className="mono">
              {rb.cost ? `${Math.min(100, (liveCookies / rb.cost) * 100).toFixed(1)} %` : "0 %"}
            </span>
          </div>
          <GpuProgressBar
            pct={rb.cost ? Math.min(100, (liveCookies / rb.cost) * 100) : 0}
            tone="green"
          />
          <div className="kv-grid cols-4">
            <div>
              <div className="kv-k">Cena rebirthu</div>
              <div className="kv-v mono">{fmt(rb.cost)}</div>
            </div>
            <div>
              <div className="kv-k">Zisk bodů</div>
              <div className="kv-v mono pos">
                +{rb.expected_gain ?? "?"} b.
                {Number(d.rebirth_points_mult || 1) > 1 ? ` (×${d.rebirth_points_mult})` : ""}
              </div>
            </div>
            <div>
              <div className="kv-k">Délka běhu</div>
              <div className="kv-v mono">{fmtDur((rb.run_age_sec || 0) + dt)}</div>
            </div>
            <div>
              <div className="kv-k">Strop #{MAX_REBIRTH_CAP}</div>
              <div className="kv-v mono accent-txt">
                {isCapFarming ? "DOSAŽENO" : fmtDur(maxRbInfo.etaSec)}
              </div>
            </div>
          </div>
          {rbHist.length > 0 && (
            <div className="chips" style={{ marginTop: 10 }}>
              {rbHist.slice(-5).map(r => (
                <span key={r.rebirth} className="chip mono">
                  #{r.rebirth}: {fmtDur(r.duration_sec)} ({fmtMult(r.mult)})
                </span>
              ))}
            </div>
          )}
        </MotionCard>
      </section>

      {/* Row 4: Telemetry Chart + Decision Feed */}
      <section className="grid g-2-wide mt">
        <MotionCard>
          <TelemetryChart
            history={hist}
            metric={chartMetric}
            scale={chartScale}
            onMetricChange={onChartMetric}
            onScaleChange={onChartScale}
          />
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Activity size={13} /> Rozhodovací log bota
            </span>
            <span className="pill mono">{decisions.length} událostí</span>
          </div>
          <div className="scroll-list">
            <AnimatePresence mode="popLayout" initial={false}>
              {decisions.map((evItem, idx) => (
                <motion.div
                  key={`${evItem.ts}-${evItem.key}-${idx}`}
                  layout={!reduce}
                  className="feed-item"
                  initial={{ opacity: 0, y: reduce ? 0 : -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: motionTokens.duration.fast }}
                >
                  <span className="mono dim" style={{ minWidth: 44 }}>
                    {fmtTimeOfDay(evItem.ts)}
                  </span>
                  <span
                    className={`pill mono ${
                      evItem.type === "buy"
                        ? "green"
                        : evItem.type === "rebirth"
                          ? "purple"
                          : evItem.type === "vote"
                            ? "accent"
                            : "amber"
                    }`}
                    style={{ fontSize: 10, padding: "1px 6px", textTransform: "uppercase" }}
                  >
                    {evItem.type}
                  </span>
                  <span style={{ color: "var(--text)" }}>{evItem.summary}</span>
                </motion.div>
              ))}
            </AnimatePresence>
            {decisions.length === 0 && <div className="dim">Zatím bez rozhodnutí v aktuální relaci.</div>}
          </div>
        </MotionCard>
      </section>

      {/* Row 5: 3 Rival Spy Cards */}
      <section className="grid g-3 mt">
        {spyRows.map(sp => {
          const p = players.find(x => String(x.id) === sp.uid);
          const gap = p ? myVotes - p.votes : null;
          const rate = p ? calcVoteRate(hist, sp.histKey, p.votes) : null;
          const catchDur =
            gap != null && gap < 0 && rate != null && myRate != null && myRate > rate + 0.05
              ? fmtDur((Math.abs(gap) / (myRate - rate)) * 3600)
              : gap != null && gap >= 0
                ? "Před ním"
                : "--";
          return (
            <MotionCard key={sp.uid}>
              <div className="card-head">
                <span className="card-title">
                  <Award size={13} /> {sp.title}
                </span>
                <span className="pill">{sp.sub}</span>
              </div>
              <div className="kv-grid" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
                <div>
                  <div className="kv-k">Hlasy</div>
                  <div className="kv-v mono">{p ? `${p.votes} hl. (#${p.rank})` : "mimo TOP 10"}</div>
                </div>
                <div>
                  <div className="kv-k">Rozdíl proti tobě</div>
                  <div className={`kv-v mono ${gap != null && gap >= 0 ? "pos" : "neg"}`}>
                    {gap == null ? "--" : gap > 0 ? `+${gap} (vedeš)` : gap < 0 ? `${gap} (ztráta)` : "0 (remíza)"}
                  </div>
                </div>
                <div>
                  <div className="kv-k">Tempo</div>
                  <div className="kv-v mono">{rate != null ? `${rate.toFixed(2)} hl./h` : "sbírám"}</div>
                </div>
                <div>
                  <div className="kv-k">{sp.uid === "12" ? "Odhad na konci" : "Předběhnutí"}</div>
                  <div className="kv-v mono">
                    {sp.uid === "12"
                      ? p && rate != null
                        ? `~${Math.round(p.votes + rate * remH)} hl.`
                        : "--"
                      : catchDur}
                  </div>
                </div>
              </div>

              {sp.uid === "59" && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", fontSize: 12 }}>
                  <div className="dim">Poslední commit (Vojtik1112/vanoce-bot):</div>
                  <div style={{ marginTop: 3 }}>
                    {vojtaCommit ? (
                      <>
                        <a
                          href={vojtaCommit.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mono accent-txt"
                          style={{ fontWeight: 700, textDecoration: "none" }}
                        >
                          {vojtaCommit.shortSha}
                        </a>{" "}
                        {vojtaCommit.message} <span className="dim">({vojtaCommit.dateStr})</span>
                      </>
                    ) : (
                      <span className="dim">{vojtaError || "Kontroluji GitHub…"}</span>
                    )}
                  </div>
                </div>
              )}

              {sp.uid === "1" && (
                <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)", fontSize: 12 }}>
                  <div className="dim">Duel her (CodeBreaker vs PixelHop):</div>
                  <div className="mono" style={{ marginTop: 3, fontWeight: 600 }}>
                    {cbProj && phProj ? (
                      <>
                        CodeBreaker {cbProj.votes} vs PixelHop {phProj.votes} (
                        <span className={phProj.votes >= cbProj.votes ? "pos" : "neg"}>
                          {phProj.votes >= cbProj.votes ? "+" : ""}
                          {phProj.votes - cbProj.votes}
                        </span>
                        )
                      </>
                    ) : (
                      "--"
                    )}
                  </div>
                </div>
              )}
            </MotionCard>
          );
        })}
      </section>

      {/* Row 6: Live Screenshot */}
      <section className="mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Camera size={13} /> Živý snímek soutěžní stránky
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="pill mono">{shotMeta}</span>
              <MotionButton className="btn sm" onClick={onRefreshShot}>
                <RefreshCw size={13} /> Obnovit
              </MotionButton>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            {shotUrl ? (
              <div className="shot-frame" onClick={onOpenShot} role="button" tabIndex={0} onKeyDown={e => e.key === "Enter" && onOpenShot()}>
                <img src={shotUrl} alt="Živý snímek soutěžní stránky" />
              </div>
            ) : (
              <div className="dim" style={{ padding: "32px 16px" }}>
                Čekám na snímek z apolla (screenshotter.py).
              </div>
            )}
          </div>
        </MotionCard>
      </section>
    </div>
  );
}
