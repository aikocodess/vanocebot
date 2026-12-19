import { useMemo, useState } from "react";
import { Calculator, Check, Copy, Cpu, GitCompare, Rocket, Terminal } from "lucide-react";
import {
  CONTEST_END_MS,
  FINALE_START_MS,
  fmt,
  fmtDur,
  fmtMarketDelta,
  fmtMult,
  fmtTimeOfDay,
} from "../../lib/format";
import type { DashboardPayload } from "../../types";
import { MotionButton, MotionCard } from "../MotionPrimitives";
import { IncomeDonutChart, RebirthDurationChart } from "../charts/IncomeDonutChart";

const VERDICT_LABELS: Record<string, string> = {
  buy_best_now: "Kupuje nejlepší ROI",
  buy_stepping_stone: "Kupuje rychlejší mezikrok",
  hold_for_target: "Drží banku pro cíl",
  buy_best_aff: "Kupuje nejlepší dostupné",
  saving_for_target: "Spoří na cíl",
  idle: "Čeká",
};

export function AnalyticsTab({
  payload,
  latencyMs,
  onCopySuccess,
}: {
  payload: DashboardPayload;
  latencyMs: number;
  onCopySuccess: () => void;
}) {
  const [simManualPace, setSimManualPace] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const d = payload.status || {};
  const plan = d.plan || {};
  const calc = plan.calc || null;
  const rb = d.rebirth_status || {};
  const rbHist = payload.rebirth_history || [];

  const baseCps = Number(calc ? calc.base_cps : d.base_cps || d.cps || 0);
  const effTotal = Number(d.eff_income_sec || plan.eff_income_sec || baseCps || 1);
  const cr = Number(calc ? calc.click_rate : d.click_rate_eff || 6.5);
  const clickCps = Number(calc ? calc.click_cps : Number(d.click_power || 0) * cr);
  const goldEv = Number(calc ? calc.golden_ev_cps : 0);
  const milkEv = Number(calc ? calc.milk_ev_cps : Math.max(0, effTotal - baseCps - clickCps - goldEv));

  const slices = [
    { id: "base", label: "Base CPS (budovy)", value: baseCps, color: "#3b82f6" },
    { id: "click", label: `Kliky (${cr.toFixed(1)}/s)`, value: clickCps, color: "#22c55e" },
    { id: "milk", label: "Mléčná horečka EV", value: milkEv, color: "#a855f7" },
    { id: "gold", label: "Zlatý perníček EV", value: goldEv, color: "#f59e0b" },
  ];

  const learnedMin = useMemo(() => {
    const recent = rbHist
      .slice(-5)
      .map(r => Number(r.duration_sec || 0))
      .filter(x => x >= 120);
    if (!recent.length) return 25;
    return Math.max(8, Math.min(60, Math.round(recent.reduce((a, b) => a + b, 0) / recent.length / 60)));
  }, [rbHist]);

  const paceMin = simManualPace ?? learnedMin;
  const curRb = Number(d.rebirths || 0);
  const curMult = Math.max(1, Number(d.rebirth_multiplier || 1));
  const nowMs = Date.now();
  const autoStopMs = CONTEST_END_MS - 48 * 3600000;

  const simRows = [
    { label: "Za +6 hodin", sec: 6 * 3600 },
    { label: "Za +12 hodin", sec: 12 * 3600 },
    { label: "Za +24 hodin", sec: 24 * 3600 },
    { label: "Konec auto-rebirthu (−48 h)", sec: Math.max(0, (autoStopMs - nowMs) / 1000) },
    { label: "Start 2× Finále (22. 12. 12:00)", sec: Math.max(0, (FINALE_START_MS - nowMs) / 1000) },
  ];

  const cands = plan.candidates || [];
  const verdict = calc?.lookahead_verdict || plan.action || "--";

  const jsonSnapshot = useMemo(
    () =>
      JSON.stringify(
        {
          updated_str: payload.updated_str,
          mode: d.mode,
          cookies: d.cookies,
          cps: d.cps,
          base_cps: d.base_cps,
          eff_income_sec: d.eff_income_sec,
          rebirths: d.rebirths,
          rebirth_multiplier: d.rebirth_multiplier,
          fraud_score: d.fraud_score,
          vote_race: d.vote_race,
          event: d.event,
          plan: d.plan,
          rebirth_status: d.rebirth_status,
        },
        null,
        2
      ),
    [payload.updated_str, d]
  );

  const handleCopy = () => {
    void navigator.clipboard?.writeText(jsonSnapshot).then(() => {
      setCopied(true);
      onCopySuccess();
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div>
      {/* Row 1: Income Composition Donut + Lookahead Engine */}
      <section className="grid g-2">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Calculator size={13} /> Rozpad efektivního příjmu (economy.Model)
            </span>
            <span className="pill mono accent">{fmt(effTotal)}/s</span>
          </div>
          <IncomeDonutChart slices={slices} total={effTotal} />
          <div className="kv-grid cols-4">
            <div>
              <div className="kv-k">Glob. násobič</div>
              <div className="kv-v mono">{calc ? `×${calc.glob_mult}` : fmtMult(d.rebirth_multiplier)}</div>
            </div>
            <div>
              <div className="kv-k">Golden Combo</div>
              <div className="kv-v mono">{calc?.golden_combo_mult ? `×${calc.golden_combo_mult}` : "--"}</div>
            </div>
            <div>
              <div className="kv-k">Golden interval</div>
              <div className="kv-v mono">
                {calc ? `${calc.golden_interval} s` : "--"}
                {calc?.golden_freq_mult && calc.golden_freq_mult !== 1 ? ` (×${calc.golden_freq_mult})` : ""}
              </div>
            </div>
            <div>
              <div className="kv-k">Cyklus mléka</div>
              <div className="kv-v mono">{calc ? `${calc.milk_cycle_sec} s (${calc.milk_uptime_pct} %)` : "--"}</div>
            </div>
          </div>
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <GitCompare size={13} /> Lookahead & VOTE_RACE konfigurace
            </span>
            <span className="pill amber">{VERDICT_LABELS[verdict] || verdict}</span>
          </div>
          <div className="kv-grid" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <div>
              <div className="kv-k">Nejlepší dostupné (A)</div>
              <div className="kv-v">
                {calc?.best_aff ? `${calc.best_aff.name} (${fmtDur(calc.best_aff.payback_sec)})` : "--"}
              </div>
            </div>
            <div>
              <div className="kv-k">Nejlepší cíl (T)</div>
              <div className="kv-v">
                {calc?.best_tgt ? `${calc.best_tgt.name} (ETA ${fmtDur(calc.best_tgt.eta_sec)})` : "--"}
              </div>
            </div>
            <div>
              <div className="kv-k">Max payback (rebirth cap)</div>
              <div className="kv-v mono">{plan.max_payback_sec ? fmtDur(plan.max_payback_sec) : "bez limitu"}</div>
            </div>
            <div>
              <div className="kv-k">Rezerva / Volně</div>
              <div className="kv-v mono">
                {fmt(d.golden_reserve)} / {fmt(d.golden_spendable)}
              </div>
            </div>
          </div>
          <div className="kv-grid cols-3">
            <div>
              <div className="kv-k">VOTE_RACE burst</div>
              <div className={`kv-v mono ${d.vote_race?.enabled ? "pos" : "dim"}`}>
                {d.vote_race ? (d.vote_race.enabled ? `ON (×${d.vote_race.n})` : "OFF") : "v5.4"}
              </div>
            </div>
            <div>
              <div className="kv-k">Equalize režim</div>
              <div className="kv-v mono">
                {d.vote_race?.equalize_enabled ? `TOP ${d.vote_race.equalize_top_n}` : "Single target"}
              </div>
            </div>
            <div>
              <div className="kv-k">Tisíc prstů / Klik %</div>
              <div className="kv-v mono">
                {calc ? `×${calc.tf_mult} · +${calc.mouse_pct} %` : "--"}
              </div>
            </div>
          </div>
          <div className="formula-box mono">
            payback(A) &lt; eta(T) ⇒ koupě A urychlí cíl T; jinak bot drží banku přímo na T.
          </div>
        </MotionCard>
      </section>

      {/* Row 2: Top ROI Candidates Table */}
      <section className="mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Cpu size={13} /> Žebříček kandidátů na nákup podle ROI
            </span>
            <span className="pill mono">{cands.length} kandidátů</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Položka</th>
                  <th>Typ</th>
                  <th className="num">Cena</th>
                  <th className="num">Trh / Event</th>
                  <th className="num">Δ eff CPS</th>
                  <th className="num">Návratnost</th>
                  <th className="num">ROI / h</th>
                  <th className="num">ETA</th>
                </tr>
              </thead>
              <tbody>
                {cands.map(c => (
                  <tr key={`${c.kind}-${c.key}`} className={c.is_target ? "row-target" : ""}>
                    <td style={{ fontWeight: 700 }}>
                      {c.name} {c.is_target ? <span className="pill amber">CÍL</span> : null}
                    </td>
                    <td>
                      <span className={`pill ${c.kind === "tech" ? "amber" : ""}`}>
                        {c.kind === "tech" ? "tech" : `budova (${c.owned})`}
                      </span>
                    </td>
                    <td className="num mono">{fmt(c.cost)}</td>
                    <td className="num mono">
                      {c.market_mult != null ? fmtMarketDelta(c.market_mult) : "--"}
                      {c.event_price_mult != null && c.event_price_mult !== 1 ? ` · ×${c.event_price_mult}` : ""}
                    </td>
                    <td className="num mono pos">+{fmt(c.delta_eff_cps)}/s</td>
                    <td className="num mono">{fmtDur(c.payback_sec)}</td>
                    <td className="num mono">{Number(c.roi_per_hour || 0).toFixed(1)}×</td>
                    <td className="num mono">{c.eta_sec <= 0 ? "hned" : fmtDur(c.eta_sec)}</td>
                  </tr>
                ))}
                {cands.length === 0 && (
                  <tr>
                    <td colSpan={8} className="dim">
                      Žádný rychlejší nákup do rebirthu (bot spoří přímo na další rebirth).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </MotionCard>
      </section>

      {/* Row 3: Rebirth Math & Duration Chart + 1.3^N Simulator */}
      <section className="grid g-2 mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">Rebirth matematika & historie běhů</span>
            <span className={`pill ${rb.auto_ok ? "green" : "amber"}`}>{rb.auto_ok ? "AUTO OK" : rb.state || "--"}</span>
          </div>
          <div className="kv-grid cols-4" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>
            <div>
              <div className="kv-k">Naučený ETA</div>
              <div className="kv-v mono pos">{fmtDur(rb.eta_sec)}</div>
            </div>
            <div>
              <div className="kv-k">Forward sim</div>
              <div className="kv-v mono">{fmtDur(rb.eta_sim_sec)}</div>
            </div>
            <div>
              <div className="kv-k">Lineární ETA</div>
              <div className="kv-v mono">{fmtDur(rb.eta_linear_sec)}</div>
            </div>
            <div>
              <div className="kv-k">Sim nákupů</div>
              <div className="kv-v mono">{rb.sim_buys ?? "--"}×</div>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <div className="dim">Délka posledních 16 rebirth běhů:</div>
            <RebirthDurationChart history={rbHist} />
          </div>
          <div className="table-wrap" style={{ marginTop: 12, maxHeight: 210, overflowY: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="num">Násobič</th>
                  <th className="num">Cena</th>
                  <th className="num">Doba</th>
                  <th className="num">Čas</th>
                </tr>
              </thead>
              <tbody>
                {rbHist
                  .slice()
                  .reverse()
                  .map(r => (
                    <tr key={r.rebirth}>
                      <td className="mono">#{r.rebirth}</td>
                      <td className="num mono">{fmtMult(r.mult)}</td>
                      <td className="num mono">{fmt(r.cost)}</td>
                      <td className="num mono">{fmtDur(r.duration_sec)}</td>
                      <td className="num mono dim">{fmtTimeOfDay(r.ts)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Rocket size={13} /> Exponenciální simulátor (1.3ⁿ projekce)
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                type="range"
                className="sim-range"
                min={8}
                max={60}
                step={1}
                value={paceMin}
                onChange={e => setSimManualPace(Number(e.target.value))}
              />
              <span className="pill mono">{paceMin} min/rb</span>
              <MotionButton className="btn sm" onClick={() => setSimManualPace(null)}>
                Auto
              </MotionButton>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Milník</th>
                  <th className="num">Za jak dlouho</th>
                  <th className="num">Rebirthy</th>
                  <th className="num">Násobič</th>
                  <th className="num">Růst</th>
                </tr>
              </thead>
              <tbody>
                {simRows.map(r => {
                  const addRb = Math.floor(r.sec / (paceMin * 60));
                  const totRb = curRb + addRb;
                  const mult = curMult * Math.pow(1.3, addRb);
                  return (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td className="num mono">{fmtDur(r.sec)}</td>
                      <td className="num mono">
                        {totRb}× <span className="pos">(+{addRb})</span>
                      </td>
                      <td className="num mono pos">{fmtMult(mult)}</td>
                      <td className="num mono">{fmtMult(mult / curMult)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 14 }}>
            <div className="card-head" style={{ marginBottom: 8 }}>
              <span className="card-title">
                <Terminal size={13} /> Živý JSON inspektor
              </span>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span className="pill mono">{latencyMs ? `${latencyMs} ms` : "OK"}</span>
                <MotionButton className="btn sm" onClick={handleCopy}>
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? "Zkopírováno" : "Kopírovat"}
                </MotionButton>
              </div>
            </div>
            <pre className="json-box mono">{jsonSnapshot}</pre>
          </div>
        </MotionCard>
      </section>
    </div>
  );
}
