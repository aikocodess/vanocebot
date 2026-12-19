import { motion, useReducedMotion } from "motion/react";
import { fmt, fmtDur } from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { RebirthHistoryItem } from "../../types";

export interface IncomeSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

export function IncomeDonutChart({
  slices,
  total,
}: {
  slices: IncomeSlice[];
  total: number;
}) {
  const reduce = useReducedMotion();
  const safeTotal = Math.max(1e-6, slices.reduce((s, x) => s + Math.max(0, x.value), 0));
  const r = 56;
  const cx = 74;
  const cy = 74;
  const circ = 2 * Math.PI * r;

  let offset = 0;
  const arcs = slices.map(s => {
    const frac = Math.max(0, s.value) / safeTotal;
    const dash = frac * circ;
    const item = { ...s, frac, dash, offset };
    offset += dash;
    return item;
  });

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
      <svg width="148" height="148" viewBox="0 0 148 148" style={{ flexShrink: 0 }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--surface-3)" strokeWidth="16" />
        <g transform={`rotate(-90 ${cx} ${cy})`}>
          {arcs.map(a => (
            <motion.circle
              key={a.id}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={a.color}
              strokeWidth="16"
              strokeDasharray={`${a.dash} ${circ - a.dash}`}
              strokeDashoffset={-a.offset}
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
            />
          ))}
        </g>
        <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--text-3)" fontSize="10" fontWeight="600">
          EFEKTIVNĚ
        </text>
        <text x={cx} y={cy + 14} textAnchor="middle" fill="var(--text)" fontSize="13" fontWeight="800" className="mono">
          {fmt(total)}/s
        </text>
      </svg>

      <div style={{ flex: 1, minWidth: 210, display: "grid", gridTemplateColumns: "1fr", gap: 7 }}>
        {arcs.map(a => (
          <div
            key={a.id}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "6px 10px",
              borderRadius: 9,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              fontSize: 12,
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "var(--text-2)" }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: a.color }} />
              {a.label}
            </span>
            <span className="mono" style={{ fontWeight: 700 }}>
              {fmt(a.value)}/s <span className="dim">({(a.frac * 100).toFixed(1)} %)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RebirthDurationChart({ history }: { history: RebirthHistoryItem[] }) {
  const reduce = useReducedMotion();
  const rows = history.slice(-16);
  if (rows.length === 0) {
    return <div className="dim">Zatím žádná historie rebirthů.</div>;
  }
  const maxDur = Math.max(...rows.map(r => r.duration_sec), 1);

  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 120, paddingTop: 18 }}>
      {rows.map(r => {
        const scaleY = Math.max(0.06, r.duration_sec / maxDur);
        return (
          <div
            key={r.rebirth}
            title={`Rebirth #${r.rebirth} · ${fmtDur(r.duration_sec)} · ×${r.mult}`}
            style={{
              flex: 1,
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              alignItems: "center",
              gap: 4,
            }}
          >
            <div style={{ width: "100%", flex: 1, display: "flex", alignItems: "flex-end" }}>
              <motion.div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "6px 6px 2px 2px",
                  background: "linear-gradient(180deg, var(--accent), var(--purple))",
                  transformOrigin: "50% 100%",
                }}
                initial={reduce ? false : { scaleY: 0 }}
                animate={{ scaleY }}
                transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
              />
            </div>
            <span className="mono dim" style={{ fontSize: 10 }}>
              #{r.rebirth}
            </span>
          </div>
        );
      })}
    </div>
  );
}
