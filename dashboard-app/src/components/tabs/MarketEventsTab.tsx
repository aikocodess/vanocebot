import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Activity, Clock, Sparkles, TrendingDown, TrendingUp } from "lucide-react";
import {
  effectIsGood,
  fmtClock,
  fmtDur,
  fmtMarketDelta,
  fmtTimeOfDay,
  marketWaitBreakEvenSec,
} from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { DashboardPayload, MarketItem } from "../../types";
import { MotionCard } from "../MotionPrimitives";
import { MarketChart, MarketSparkline } from "../charts/MarketChart";

export function MarketEventsTab({
  payload,
  nowMs,
}: {
  payload: DashboardPayload;
  nowMs: number;
}) {
  const d = payload.status || {};
  const market = payload.market;
  const ev = d.event;
  const evHistory = d.events_history || [];
  const dt = Math.max(0, Math.min(120, nowMs / 1000 - (d.state_ts || d.ts || nowMs / 1000)));

  const items: MarketItem[] = useMemo(() => {
    if (market?.items?.length) return market.items;
    // Fallback synthesized from status.shop if telegram.py hasn't updated to v5.4 yet
    return Object.entries(d.shop || {}).map(([key, v]) => ({
      key,
      name: v.name || key,
      icon: v.icon || "🍪",
      mult: Number(v.market_mult ?? 1),
      change_1h: Number(v.market_mult ?? 1) - 1,
      min: Math.min(1, Number(v.market_mult ?? 1)),
      max: Math.max(1, Number(v.market_mult ?? 1)),
      bought_1h: 0,
      points: [1, Number(v.market_mult ?? 1)],
    }));
  }, [market, d.shop]);

  const defaultKey = useMemo(() => {
    if (!items.length) return null;
    const sorted = [...items].sort((a, b) => Math.abs(b.mult - 1) - Math.abs(a.mult - 1));
    return sorted[0].key;
  }, [items]);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const activeItem = items.find(i => i.key === (selectedKey ?? defaultKey)) ?? items[0] ?? null;

  const evActive = Boolean(ev?.active);
  const evEndsIn = ev?.ends_in != null ? Math.max(0, Math.round(ev.ends_in - dt)) : 0;
  const evNextIn = ev?.next_in != null ? Math.max(0, Math.round(ev.next_in - dt)) : null;

  const rbMarketMult = Number(d.rebirth_market_mult ?? items.find(i => i.key === "rebirth")?.mult ?? 1);
  const halfLife = market?.half_life_minutes ?? 20;

  return (
    <div>
      {/* Row 1: Hourly Event Hero + Rebirth Market */}
      <section className="grid g-2">
        <MotionCard highlight={evActive}>
          <div className="card-head">
            <span className="card-title">
              <Sparkles size={13} /> Hodinový event (živě ze stránky)
            </span>
            <span className={`pill mono ${evActive ? "purple" : ""}`}>
              {evActive ? `AKTIVNÍ · ${fmtClock(evEndsIn)}` : evNextIn != null ? `Další za ${fmtClock(evNextIn)}` : "Neaktivní"}
            </span>
          </div>

          {evActive && ev ? (
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.02em" }}>
                {ev.title || ev.name || "Aktivní event"}
              </div>
              <div className="chips" style={{ marginTop: 10 }}>
                {(ev.effects || []).map((ef, idx) => {
                  const good = effectIsGood(ef);
                  return (
                    <span key={idx} className={`pill mono ${good ? "green" : "red"}`}>
                      {good ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                      {ef.label || `${ef.type}${ef.target ? ` (${ef.target})` : ""}: ×${ef.mult}`}
                    </span>
                  );
                })}
              </div>
              <div className="dim" style={{ marginTop: 10 }}>
                Bot v5.4 zohledňuje <code>event_cps_mult</code> (časově vážený), <code>golden_freq</code>, slevy budov (zrychlené ×10/×100) i <code>rebirth_cost &lt; 1</code>.
              </div>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>Momentálně neběží žádný hodinový event</div>
              <div className="dim" style={{ marginTop: 5 }}>
                {evNextIn != null
                  ? `Další hodinový event se spustí za ${fmtDur(evNextIn)} (v celou hodinu).`
                  : "Server posílá nový event každou celou hodinu."}
              </div>
            </div>
          )}
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Activity size={13} /> Parametry sdíleného trhu (/trh)
            </span>
            <span className={`pill mono ${market ? "green" : "amber"}`}>
              {market ? `120 min historie · live` : "Čeká na selfupdate (v5.4)"}
            </span>
          </div>
          <div className="kv-grid cols-3" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <div>
              <div className="kv-k">Poločas chladnutí</div>
              <div className="kv-v mono">{halfLife} min</div>
            </div>
            <div>
              <div className="kv-k">Rebirth volný limit</div>
              <div className="kv-v mono">{market?.rebirth_free ?? d.rebirth_market_free ?? 3}× / h</div>
            </div>
            <div>
              <div className="kv-k">Trh rebirthu</div>
              <div className={`kv-v mono ${rbMarketMult > 1.05 ? "neg" : rbMarketMult < 0.99 ? "pos" : ""}`}>
                {(rbMarketMult * 100).toFixed(2)} %
              </div>
            </div>
          </div>
          <div className="formula-box">
            <strong>Kdy se vyplatí čekat na vychladnutí trhu?</strong> Přesná kalkulová hranice: čekání porazí okamžitý nákup pouze když{" "}
            <code className="mono">payback &gt; 1731 · m / (m − 1)</code> s. U +3 % by payback musel být &gt; 16,5 h (čekání na rychlých budovách by bylo ztrátové!).
          </div>
        </MotionCard>
      </section>

      {/* Row 2: Interactive Market Chart + 14-item Sparkline Table */}
      <section className="grid g-2-wide mt">
        <MotionCard>
          {activeItem ? (
            <MarketChart item={activeItem} halfLifeMin={halfLife} />
          ) : (
            <div className="dim" style={{ padding: 28 }}>
              Žádná tržní data k zobrazení.
            </div>
          )}
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">Všechny položky trhu ({items.length})</span>
            <span className="dim">Klikni na řádek pro detail grafu</span>
          </div>
          <div className="table-wrap" style={{ maxHeight: 390, overflowY: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Položka</th>
                  <th className="num">Cena</th>
                  <th className="num">1h objem</th>
                  <th className="num">2h průběh</th>
                  <th className="num">Signál</th>
                </tr>
              </thead>
              <tbody>
                {items.map(it => {
                  const selected = activeItem?.key === it.key;
                  const be = marketWaitBreakEvenSec(it.mult);
                  return (
                    <tr
                      key={it.key}
                      className={selected ? "row-selected" : ""}
                      style={{ cursor: "pointer", position: "relative" }}
                      onClick={() => setSelectedKey(it.key)}
                    >
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          <span>{it.icon}</span>
                          <span style={{ fontWeight: selected ? 700 : 500 }}>{it.name}</span>
                          {selected && (
                            <motion.span
                              layoutId="market-active-dot"
                              style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }}
                              transition={motionTokens.spring.snappy}
                            />
                          )}
                        </div>
                      </td>
                      <td className={`num mono ${it.mult > 1.005 ? "neg" : it.mult < 0.995 ? "pos" : ""}`}>
                        <strong>{(it.mult * 100).toFixed(1)} %</strong>
                        <div className="dim" style={{ fontSize: 10.5 }}>
                          {fmtMarketDelta(it.mult)}
                        </div>
                      </td>
                      <td className="num mono">{it.bought_1h}×</td>
                      <td className="num">
                        <div style={{ display: "inline-block" }}>
                          <MarketSparkline points={it.points} mult={it.mult} />
                        </div>
                      </td>
                      <td className="num mono" style={{ fontSize: 11 }}>
                        {it.mult < 0.995 ? (
                          <span className="pos">SLEVA</span>
                        ) : be && it.mult > 1.06 ? (
                          <span className="amber-txt">&gt;{fmtDur(be)}</span>
                        ) : (
                          <span className="dim">OK</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </MotionCard>
      </section>

      {/* Row 3: Logged Events Catalog */}
      <section className="mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Clock size={13} /> Katalog zaznamenaných eventů (events_log.jsonl)
            </span>
            <span className="pill mono">{evHistory.length} záznamů</span>
          </div>
          {evHistory.length === 0 ? (
            <div className="dim">
              Zatím nezaznamenán žádný hodinový event od nasazení v5.4 — bot automaticky loguje každý aktivní event včetně neznámých typů efektů.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Čas</th>
                    <th>Název eventu</th>
                    <th>Efekty (type / target / mult)</th>
                    <th className="num">Neznámé typy</th>
                  </tr>
                </thead>
                <tbody>
                  {evHistory
                    .slice()
                    .reverse()
                    .map((item, idx) => (
                      <tr key={`${item.ts}-${idx}`}>
                        <td className="mono dim">{fmtTimeOfDay(item.ts)}</td>
                        <td style={{ fontWeight: 700 }}>{item.title || "Event"}</td>
                        <td>
                          <div className="chips">
                            {(item.effects || []).map((ef, ei) => (
                              <span key={ei} className={`pill mono ${effectIsGood(ef) ? "green" : "red"}`}>
                                {ef.type}
                                {ef.target ? `[${ef.target}]` : ""} ×{ef.mult}
                                {ef.label ? ` · ${ef.label}` : ""}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="num mono">
                          {item.unknown_types?.length ? (
                            <span className="pill amber">{item.unknown_types.join(", ")}</span>
                          ) : (
                            <span className="dim">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </MotionCard>
      </section>
    </div>
  );
}
