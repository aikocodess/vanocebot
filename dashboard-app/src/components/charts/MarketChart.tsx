import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { fmtDur, fmtMarketDelta, marketWaitBreakEvenSec } from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { MarketItem } from "../../types";

function marketDomain(points: number[]): [number, number] {
  const pts = points.length ? points : [1, 1];
  const lo = Math.min(1, ...pts);
  const hi = Math.max(1, ...pts);
  const pad = Math.max((hi - lo) * 0.16, 0.025);
  return [Math.max(0.5, lo - pad), hi + pad];
}

export function MarketSparkline({ points, mult }: { points: number[]; mult: number }) {
  const pts = points?.length >= 2 ? points : [1, mult || 1];
  const [lo, hi] = marketDomain(pts);
  const w = 104;
  const h = 26;
  const x = (i: number) => 2 + (i / (pts.length - 1)) * (w - 4);
  const y = (v: number) => 3 + ((hi - v) / Math.max(1e-6, hi - lo)) * (h - 6);
  const d = pts.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const refY = y(1);
  const stroke = mult > 1.005 ? "var(--red)" : mult < 0.995 ? "var(--green)" : "var(--text-3)";
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }}>
      <line x1={0} x2={w} y1={refY} y2={refY} stroke="var(--grid-line)" strokeDasharray="2,2" />
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MarketChart({ item, halfLifeMin }: { item: MarketItem; halfLifeMin: number }) {
  const reduce = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = 720;
  const H = 260;
  const padL = 56;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const model = useMemo(() => {
    const points = item.points?.length >= 2 ? item.points : [1, item.mult || 1];
    const n = points.length;
    const [lo, hi] = marketDomain(points);
    const x = (i: number) => padL + (i / (n - 1)) * plotW;
    const y = (v: number) => padT + ((hi - v) / Math.max(1e-6, hi - lo)) * plotH;
    const d = points.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    const refY = y(1);
    const area = `${d} L${x(n - 1).toFixed(1)},${refY.toFixed(1)} L${x(0).toFixed(1)},${refY.toFixed(1)} Z`;

    const span = hi - lo;
    const step = [0.01, 0.02, 0.05, 0.1, 0.2, 0.25, 0.5, 1].find(s => span / s <= 5) || 0.5;
    const yTicks: Array<{ y: number; label: string }> = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) {
      yTicks.push({ y: y(v), label: `${Math.round(v * 100)} %` });
    }

    const minutes = n - 1;
    const xTicks = [0, 0.25, 0.5, 0.75, 1].map(f => {
      const ago = Math.round(minutes * (1 - f));
      return {
        x: x(f * (n - 1)),
        label: ago === 0 ? "teď" : `−${ago} min`,
        anchor: (f === 0 ? "start" : f === 1 ? "end" : "middle") as "start" | "middle" | "end",
      };
    });

    return { points, n, d, area, refY, yTicks, xTicks, x, y };
  }, [item, plotH, plotW]);

  const idx = hoverIdx === null ? model.n - 1 : Math.min(model.n - 1, Math.max(0, hoverIdx));
  const val = model.points[idx];
  const ago = model.n - 1 - idx;
  const strokeCol = item.mult > 1.005 ? "#f43f5e" : item.mult < 0.995 ? "#22c55e" : "#ec4899";
  const breakEven = marketWaitBreakEvenSec(item.mult);

  const onMove = (clientX: number) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const px = ((clientX - rect.left) / Math.max(1, rect.width)) * W;
    const i = Math.round(((px - padL) / plotW) * (model.n - 1));
    setHoverIdx(Math.max(0, Math.min(model.n - 1, i)));
  };

  return (
    <div>
      <div className="card-head">
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span style={{ fontSize: 20 }}>{item.icon}</span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{item.name}</div>
            <div className="dim">
              Poločas chladnutí {halfLifeMin} min · koupeno za 1 h: <strong className="mono">{item.bought_1h}×</strong>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
          <span className={`pill mono ${item.mult > 1.005 ? "red" : item.mult < 0.995 ? "green" : ""}`}>
            {(item.mult * 100).toFixed(2)} % ({fmtMarketDelta(item.mult)})
          </span>
          <span className="pill mono">
            {ago === 0 ? "teď" : `−${ago} min`}: {(val * 100).toFixed(2)} %
          </span>
        </div>
      </div>

      <div className="chart-container">
        <svg
          ref={svgRef}
          className="chart-svg"
          viewBox={`0 0 ${W} ${H}`}
          onMouseMove={e => onMove(e.clientX)}
          onTouchMove={e => {
            if (e.touches[0]) onMove(e.touches[0].clientX);
          }}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id="mktAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeCol} stopOpacity="0.22" />
              <stop offset="100%" stopColor={strokeCol} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {model.yTicks.map((tk, i) => (
            <g key={i}>
              <line x1={padL} y1={tk.y} x2={W - padR} y2={tk.y} stroke="var(--grid-line)" strokeDasharray="3,4" />
              <text x={padL - 8} y={tk.y + 3.5} textAnchor="end" fill="var(--text-3)" fontSize="10" className="mono">
                {tk.label}
              </text>
            </g>
          ))}

          {model.xTicks.map((tk, i) => (
            <text key={i} x={tk.x} y={H - 6} textAnchor={tk.anchor} fill="var(--text-3)" fontSize="10" className="mono">
              {tk.label}
            </text>
          ))}

          {/* 100% baseline */}
          <line
            x1={padL}
            y1={model.refY}
            x2={W - padR}
            y2={model.refY}
            stroke="var(--text-3)"
            strokeWidth="1.2"
            strokeDasharray="4,4"
            opacity="0.7"
          />

          <path d={model.area} fill="url(#mktAreaGrad)" />
          <motion.path
            key={item.key}
            d={model.d}
            fill="none"
            stroke={strokeCol}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
          />

          <line
            x1={model.x(idx)}
            y1={padT}
            x2={model.x(idx)}
            y2={padT + plotH}
            stroke={strokeCol}
            strokeDasharray="2,2"
            opacity="0.65"
          />
          <circle
            cx={model.x(idx)}
            cy={model.y(val)}
            r="5"
            fill="var(--surface-solid)"
            stroke={strokeCol}
            strokeWidth="2.4"
          />
        </svg>
      </div>

      <div className="kv-grid cols-4">
        <div>
          <div className="kv-k">Minimum (2 h)</div>
          <div className="kv-v mono pos">{(item.min * 100).toFixed(2)} %</div>
        </div>
        <div>
          <div className="kv-k">Maximum (2 h)</div>
          <div className="kv-v mono neg">{(item.max * 100).toFixed(2)} %</div>
        </div>
        <div>
          <div className="kv-k">Změna za 1 h</div>
          <div className={`kv-v mono ${item.change_1h > 0 ? "neg" : item.change_1h < 0 ? "pos" : ""}`}>
            {item.change_1h > 0 ? "+" : ""}
            {(item.change_1h * 100).toFixed(2)} p.b.
          </div>
        </div>
        <div>
          <div className="kv-k">Break-even pro čekání</div>
          <div className="kv-v mono">
            {breakEven ? `payback > ${fmtDur(breakEven)}` : "Kupovat hned"}
          </div>
        </div>
      </div>
    </div>
  );
}
