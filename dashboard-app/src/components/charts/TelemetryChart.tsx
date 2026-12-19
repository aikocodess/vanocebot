import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { fmt } from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { ChartMetric, ChartScale, HistoryPoint } from "../../types";

interface SeriesDef {
  key: string;
  label: string;
  color: string;
  vals: Array<number | null>;
}

const METRIC_LABELS: Array<{ id: ChartMetric; label: string }> = [
  { id: "cps", label: "CPS" },
  { id: "cookies", label: "Banka" },
  { id: "votes", label: "Hlasy" },
  { id: "bonus_cost", label: "Cena hlasu" },
];

export function TelemetryChart({
  history,
  metric,
  scale,
  onMetricChange,
  onScaleChange,
}: {
  history: HistoryPoint[];
  metric: ChartMetric;
  scale: ChartScale;
  onMetricChange: (m: ChartMetric) => void;
  onScaleChange: (s: ChartScale) => void;
}) {
  const reduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const pts = useMemo(() => (history || []).filter(h => h && h.ts != null), [history]);
  const isLog = scale === "log" && metric !== "votes" && metric !== "bonus_cost";

  const W = 720;
  const H = 265;
  const padL = 66;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const computed = useMemo(() => {
    if (pts.length < 2) return null;
    const tMin = pts[0].ts;
    const tMax = pts[pts.length - 1].ts;
    const tSpan = Math.max(1, tMax - tMin);
    const xOf = (ts: number) => padL + ((ts - tMin) / tSpan) * plotW;

    let series: SeriesDef[];
    switch (metric) {
      case "votes":
        series = [
          { key: "user", label: "Ty", color: "#ec4899", vals: pts.map(p => Number(p.user ?? p.votes_total ?? 0)) },
          { key: "rival", label: "Vojta", color: "#f43f5e", vals: pts.map(p => (p.rival != null ? Number(p.rival) : null)) },
          { key: "matyas", label: "Matyáš", color: "#f59e0b", vals: pts.map(p => (p.matyas != null ? Number(p.matyas) : null)) },
          { key: "vojtix", label: "Vojtix", color: "#6366f1", vals: pts.map(p => (p.vojtix != null ? Number(p.vojtix) : null)) },
        ];
        break;
      case "cookies":
        series = [{ key: "cookies", label: "Banka", color: "#db2777", vals: pts.map(p => Number(p.cookies || 0)) }];
        break;
      case "bonus_cost":
        series = [{ key: "bonus_cost", label: "Cena bonus hlasu", color: "#a855f7", vals: pts.map(p => (p.bonus_cost != null ? Number(p.bonus_cost) : null)) }];
        break;
      case "cps":
        series = [{ key: "cps", label: "CPS", color: "#ec4899", vals: pts.map(p => Number(p.cps || 0)) }];
        break;
      default: {
        const _exhaustive: never = metric;
        throw new Error(`Unhandled chart metric: ${String(_exhaustive)}`);
      }
    }

    const allNums = series.flatMap(s => s.vals).filter((v): v is number => v != null && !Number.isNaN(v));
    const rawMax = Math.max(...allNums, 1);
    const positiveNums = allNums.filter(v => (isLog ? v > 0 : true));
    const rawMin = positiveNums.length ? Math.min(...positiveNums) : isLog ? 1 : 0;

    const yTrans = (v: number) => (isLog ? Math.log10(Math.max(1, v)) : v);
    const yMinT = isLog
      ? Math.floor(yTrans(Math.max(1, rawMin)) * 2) / 2
      : metric === "votes"
        ? Math.max(0, Math.floor(rawMin - 2))
        : metric === "bonus_cost"
          ? rawMin * 0.999
          : 0;
    const yMaxT = isLog
      ? Math.ceil(yTrans(Math.max(10, rawMax)) * 2) / 2
      : rawMax * (metric === "votes" ? 1.03 : metric === "bonus_cost" ? 1.001 : 1.06);
    const ySpanT = Math.max(1e-6, yMaxT - yMinT);
    const yOf = (v: number) => Math.max(padT, Math.min(padT + plotH, padT + plotH - ((yTrans(v) - yMinT) / ySpanT) * plotH));

    const yTicks = Array.from({ length: 5 }, (_, i) => {
      const frac = i / 4;
      const tVal = yMinT + frac * ySpanT;
      const val = isLog ? Math.pow(10, tVal) : tVal;
      return {
        y: padT + plotH - frac * plotH,
        label: metric === "votes" ? String(Math.round(val)) : fmt(val),
      };
    });

    const xTicks = Array.from({ length: 5 }, (_, i) => {
      const frac = i / 4;
      const ts = tMin + frac * tSpan;
      return {
        x: padL + frac * plotW,
        label: new Date(ts * 1000).toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" }),
        anchor: (i === 0 ? "start" : i === 4 ? "end" : "middle") as "start" | "middle" | "end",
      };
    });

    const rbMarkers: number[] = [];
    if (metric === "cps" || metric === "cookies") {
      for (let i = 1; i < pts.length; i++) {
        const prev = Number(pts[i - 1].cookies || 0);
        const cur = Number(pts[i].cookies || 0);
        if (prev > 1e7 && cur < prev * 0.25) rbMarkers.push(xOf(pts[i].ts));
      }
    }

    const mainCoords: Array<{ x: number; y: number; i: number }> = [];
    const paths = series.map((s, si) => {
      let d = "";
      let firstX = 0;
      let lastX = 0;
      let lastY = 0;
      s.vals.forEach((v, i) => {
        if (v == null || Number.isNaN(v)) return;
        const x = xOf(pts[i].ts);
        const y = yOf(v);
        if (si === 0) mainCoords.push({ x, y, i });
        if (!d) firstX = x;
        lastX = x;
        lastY = y;
        d += (d ? " L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
      });
      const area =
        si === 0 && metric !== "votes" && d
          ? `${d} L${lastX.toFixed(1)},${(padT + plotH).toFixed(1)} L${firstX.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
          : "";
      return { ...s, d, area, lastX, lastY };
    });

    return { series, paths, mainCoords, yTicks, xTicks, rbMarkers, rawMax };
  }, [pts, metric, isLog, plotH, plotW]);

  const handlePointer = (clientX: number) => {
    if (!computed || !svgRef.current || computed.mainCoords.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
    let best = computed.mainCoords[0];
    let bestDist = Infinity;
    for (const c of computed.mainCoords) {
      const dist = Math.abs(c.x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    setHoverIdx(best.i);
  };

  const activeCoord = hoverIdx != null && computed ? computed.mainCoords.find(c => c.i === hoverIdx) ?? null : null;
  const activePt = hoverIdx != null ? pts[hoverIdx] : null;
  const prevPt = hoverIdx != null && hoverIdx > 0 ? pts[hoverIdx - 1] : null;

  const peakLabel = !computed
    ? "--"
    : metric === "votes"
      ? `Max ${Math.round(computed.rawMax)} hl.`
      : metric === "cps"
        ? `Max ${fmt(computed.rawMax)}/s`
        : `Max ${fmt(computed.rawMax)}`;

  const gradColor = metric === "bonus_cost" ? "#a855f7" : metric === "cookies" ? "#db2777" : "#ec4899";

  return (
    <div>
      <div className="card-head">
        <span className="card-title">Vývoj telemetrie v čase</span>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <div className="seg-ctrl" role="tablist" aria-label="Metrika grafu">
            {METRIC_LABELS.map(m => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={metric === m.id}
                className={`seg-btn${metric === m.id ? " active" : ""}`}
                onClick={() => onMetricChange(m.id)}
              >
                {metric === m.id && (
                  <motion.span
                    layoutId="telemetry-metric-pill"
                    className="seg-pill"
                    transition={motionTokens.spring.snappy}
                  />
                )}
                {m.label}
              </button>
            ))}
          </div>
          {(metric === "cps" || metric === "cookies") && (
            <button
              type="button"
              className={`btn sm${isLog ? " on" : ""}`}
              onClick={() => onScaleChange(scale === "log" ? "lin" : "log")}
            >
              {isLog ? "Log" : "Lin"}
            </button>
          )}
          <span className="pill mono">{peakLabel}</span>
        </div>
      </div>

      {metric === "votes" && computed && (
        <div className="chips" style={{ marginBottom: 8 }}>
          {computed.series.map(s => (
            <span key={s.key} className="chip">
              <span style={{ width: 8, height: 8, borderRadius: 2, background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}

      <div className="chart-container">
        {!computed ? (
          <div className="dim" style={{ display: "grid", placeItems: "center", height: "100%" }}>
            Čekám na více bodů v historii (history.jsonl)…
          </div>
        ) : (
          <>
            <svg
              ref={svgRef}
              className="chart-svg"
              viewBox={`0 0 ${W} ${H}`}
              onMouseMove={e => handlePointer(e.clientX)}
              onTouchMove={e => {
                if (e.touches[0]) handlePointer(e.touches[0].clientX);
              }}
              onMouseLeave={() => setHoverIdx(null)}
              onTouchEnd={() => setHoverIdx(null)}
            >
              <defs>
                <linearGradient id="telAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={gradColor} stopOpacity="0.26" />
                  <stop offset="100%" stopColor={gradColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {computed.yTicks.map((tk, i) => (
                <g key={i}>
                  <line
                    x1={padL}
                    y1={tk.y}
                    x2={W - padR}
                    y2={tk.y}
                    stroke="var(--grid-line)"
                    strokeDasharray="3,4"
                  />
                  <text
                    x={padL - 8}
                    y={tk.y + 3.5}
                    textAnchor="end"
                    fill="var(--text-3)"
                    fontSize="10"
                    className="mono"
                  >
                    {tk.label}
                  </text>
                </g>
              ))}

              {computed.xTicks.map((tk, i) => (
                <g key={i}>
                  <line x1={tk.x} y1={padT} x2={tk.x} y2={padT + plotH} stroke="var(--grid-line)" />
                  <text
                    x={tk.x}
                    y={H - 6}
                    textAnchor={tk.anchor}
                    fill="var(--text-3)"
                    fontSize="10"
                    className="mono"
                  >
                    {tk.label}
                  </text>
                </g>
              ))}

              {computed.rbMarkers.map((rx, idx) => (
                <g key={idx}>
                  <line
                    x1={rx}
                    y1={padT}
                    x2={rx}
                    y2={padT + plotH}
                    stroke="var(--accent)"
                    strokeOpacity="0.55"
                    strokeDasharray="2,3"
                  />
                  <text x={rx + 3} y={padT + 10} fill="var(--accent-strong)" fontSize="9" className="mono">
                    RB
                  </text>
                </g>
              ))}

              {computed.paths.map((p, idx) => (
                <g key={`${metric}-${p.key}`}>
                  {p.area && <path d={p.area} fill="url(#telAreaGrad)" />}
                  <motion.path
                    d={p.d}
                    fill="none"
                    stroke={p.color}
                    strokeWidth={idx === 0 ? 2.2 : 1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeOpacity={idx === 0 ? 1 : 0.85}
                    initial={reduce ? false : { pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }}
                  />
                  {idx === 0 && p.d && (
                    <circle cx={p.lastX} cy={p.lastY} r="3.8" fill={p.color} stroke="var(--surface-solid)" strokeWidth="1.5" />
                  )}
                </g>
              ))}

              {activeCoord && (
                <g>
                  <line
                    x1={activeCoord.x}
                    y1={padT}
                    x2={activeCoord.x}
                    y2={padT + plotH}
                    stroke="var(--accent)"
                    strokeWidth="1"
                    strokeDasharray="2,2"
                    opacity="0.8"
                  />
                  <line
                    x1={padL}
                    y1={activeCoord.y}
                    x2={W - padR}
                    y2={activeCoord.y}
                    stroke="var(--accent)"
                    strokeWidth="1"
                    strokeDasharray="2,2"
                    opacity="0.35"
                  />
                  <circle
                    cx={activeCoord.x}
                    cy={activeCoord.y}
                    r="5.5"
                    fill="var(--surface-solid)"
                    stroke={gradColor}
                    strokeWidth="2.4"
                  />
                </g>
              )}
            </svg>

            {activeCoord && activePt && (
              <div
                className="chart-tooltip mono"
                style={
                  activeCoord.x / W > 0.55
                    ? { left: 74, right: "auto", top: 12 }
                    : { left: "auto", right: 18, top: 12 }
                }
              >
                <div className="chart-tip-head">
                  <span>
                    {new Date(activePt.ts * 1000).toLocaleTimeString("cs-CZ", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>
                  <span className="dim">
                    #{(hoverIdx ?? 0) + 1}/{pts.length}
                  </span>
                </div>
                <div className="chart-tip-row">
                  <span>CPS</span>
                  <strong>
                    {fmt(activePt.cps)}/s
                    {prevPt && prevPt.cps != null && activePt.cps != null && Math.abs(activePt.cps - prevPt.cps) > 1 && (
                      <span className={activePt.cps >= prevPt.cps ? " pos" : " neg"}>
                        {" "}
                        ({activePt.cps >= prevPt.cps ? "+" : ""}
                        {fmt(activePt.cps - prevPt.cps)})
                      </span>
                    )}
                  </strong>
                </div>
                <div className="chart-tip-row">
                  <span>Banka</span>
                  <strong>{fmt(activePt.cookies)}</strong>
                </div>
                <div className="chart-tip-row">
                  <span>Hlasy (ty)</span>
                  <strong className="pos">{activePt.user ?? activePt.votes_total ?? "--"}</strong>
                </div>
                {(activePt.rival != null || activePt.matyas != null) && (
                  <div className="chart-tip-row">
                    <span>Vojta / Matyáš</span>
                    <strong>
                      {activePt.rival ?? "--"} / {activePt.matyas ?? "--"}
                    </strong>
                  </div>
                )}
                {activePt.bonus_cost != null && (
                  <div className="chart-tip-row">
                    <span>Cena bonusu</span>
                    <strong>{fmt(activePt.bonus_cost)}</strong>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
