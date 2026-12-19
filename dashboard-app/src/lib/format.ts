import type { EventEffect } from "../types";

export const CONTEST_END_MS = new Date("2026-12-23T12:00:00+01:00").getTime();
export const FINALE_START_MS = new Date("2026-12-22T12:00:00+01:00").getTime();
export const MAX_REBIRTH_CAP = 2195;
export const MARKET_HALF_LIFE_SEC = 1200;

export function fmt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "--";
  const v = Number(n);
  if (!Number.isFinite(v)) return "∞";
  const abs = Math.abs(v);
  if (abs >= 1e30) return v.toExponential(2);
  if (abs >= 1e27) return (v / 1e27).toFixed(2) + "\u00A0kvadrld.";
  if (abs >= 1e24) return (v / 1e24).toFixed(2) + "\u00A0kvadril.";
  if (abs >= 1e21) return (v / 1e21).toFixed(2) + "\u00A0trld.";
  if (abs >= 1e18) return (v / 1e18).toFixed(2) + "\u00A0tril.";
  if (abs >= 1e15) return (v / 1e15).toFixed(2) + "\u00A0bld.";
  if (abs >= 1e12) return (v / 1e12).toFixed(2) + "\u00A0bil.";
  if (abs >= 1e9) return (v / 1e9).toFixed(2) + "\u00A0mld.";
  if (abs >= 1e6) return (v / 1e6).toFixed(2) + "\u00A0mil.";
  return Math.round(v).toLocaleString("cs-CZ");
}

export function fmtFull(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "--";
  const v = Number(n);
  if (!Number.isFinite(v)) return "∞";
  if (Math.abs(v) >= 1e21) return v.toExponential(4);
  return Math.round(v).toLocaleString("cs-CZ");
}

export function fmtMult(m: number | null | undefined): string {
  if (m == null || Number.isNaN(m)) return "--";
  const v = Number(m);
  if (!Number.isFinite(v) || v >= 1e300) return "∞";
  if (v >= 1e12) return "×" + v.toExponential(2);
  if (v >= 1e6) return "×" + fmt(v);
  if (v >= 100) return "×" + Math.round(v).toLocaleString("cs-CZ");
  return "×" + v.toFixed(2);
}

export function fmtDur(sec: number | null | undefined): string {
  if (sec == null || Number.isNaN(sec)) return "--";
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} s`;
  let m = Math.floor(s / 60);
  const r = s % 60;
  if (m < 60) return m < 10 && r ? `${m} min ${r} s` : `${m} min`;
  let h = Math.floor(m / 60);
  m %= 60;
  if (h < 48) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  h %= 24;
  return `${d} d ${h} h`;
}

export function fmtClock(sec: number | null | undefined): string {
  if (sec == null || Number.isNaN(sec)) return "--:--";
  const s = Math.max(0, Math.floor(sec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const p = (x: number) => String(x).padStart(2, "0");
  return hh > 0 ? `${p(hh)}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
}

export function fmtTimeOfDay(tsSec: number | null | undefined): string {
  if (!tsSec) return "--";
  return new Date(tsSec * 1000).toLocaleTimeString("cs-CZ", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function fmtIsoTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
}

export function fmtIsoDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("cs-CZ", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const LOWER_IS_BETTER = new Set(["price", "vote_price", "rebirth_cost", "golden_freq"]);

export function effectIsGood(effect: EventEffect): boolean {
  return LOWER_IS_BETTER.has(effect.type) ? effect.mult < 1 : effect.mult >= 1;
}

export function fmtMarketDelta(mult: number | null | undefined): string {
  const pct = (Number(mult ?? 1) - 1) * 100;
  if (Math.abs(pct) < 0.05) return "normál";
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1)}\u00A0%`;
}

export function cleanEscapedText(s: string | null | undefined): string {
  return String(s ?? "").replace(/\\\//g, "/");
}

export function cleanUrl(s: string | null | undefined): string {
  return cleanEscapedText(s).replace(/([^:]\/)\/+/g, "$1");
}

/**
 * Exact calculus break-even payback (in seconds) above which waiting for
 * shared-market cooling (half-life = 20 min) beats buying immediately.
 */
export function marketWaitBreakEvenSec(mult: number): number | null {
  if (mult <= 1.005) return null;
  return (MARKET_HALF_LIFE_SEC / Math.LN2) * (mult / (mult - 1));
}
