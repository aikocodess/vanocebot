import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Cpu, Flame, GitBranch, MousePointerClick, ShieldAlert, Store } from "lucide-react";
import { cleanEscapedText, fmt, fmtClock, fmtFull, fmtIsoDateTime, fmtMarketDelta } from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { BuyAmount, DashboardPayload, TreeNode } from "../../types";
import { GpuProgressBar, MotionCard } from "../MotionPrimitives";

const BUY_AMOUNTS: Array<{ val: BuyAmount; label: string }> = [
  { val: 1, label: "×1" },
  { val: 10, label: "×10" },
  { val: 100, label: "×100" },
  { val: 0, label: "Max" },
];

const DEFAULT_BRANCH_ORDER = ["Pekárna", "Mléko", "Štěstí"];

const DEFAULT_SHOP_BASE: Record<string, { cps: number; click_bonus: number }> = {
  cursor: { cps: 0.1, click_bonus: 0 },
  grandma: { cps: 1, click_bonus: 0 },
  farm: { cps: 8, click_bonus: 0 },
  mine: { cps: 47, click_bonus: 0 },
  factory: { cps: 260, click_bonus: 0 },
  glove: { cps: 0, click_bonus: 1 },
  hammer: { cps: 0, click_bonus: 5 },
  mixer: { cps: 0, click_bonus: 25 },
  robot: { cps: 0, click_bonus: 150 },
  sleigh: { cps: 1400, click_bonus: 0 },
  tree: { cps: 7800, click_bonus: 0 },
  aurora: { cps: 44000, click_bonus: 0 },
  rocket: { cps: 260000, click_bonus: 0 },
};

const BRANCH_FALLBACK: Record<string, string> = {
  discount_upgrades: "Pekárna",
  discount_votes: "Pekárna",
  heritage: "Pekárna",
  milk_flow: "Mléko",
  milk_time: "Mléko",
  milk_power: "Mléko",
  lucky: "Štěstí",
  golden_rich: "Štěstí",
  golden_milk: "Štěstí",
};

export function BakeryTreeTab({
  payload,
  nowMs,
}: {
  payload: DashboardPayload;
  nowMs: number;
}) {
  const [buyAmount, setBuyAmount] = useState<BuyAmount>(1);
  const d = payload.status || {};
  const tgt = d.plan?.target;
  const dt = Math.max(0, Math.min(120, nowMs / 1000 - (d.state_ts || d.ts || nowMs / 1000)));
  const liveCookies = Number(d.cookies || 0) + Number(d.cps || 0) * dt;

  const shopEntries = useMemo(() => {
    const entries = Object.entries(d.shop || {});
    entries.sort((a, b) => Number(b[1].cost || 0) - Number(a[1].cost || 0));
    return entries;
  }, [d.shop]);

  const totalRawCps = useMemo(() => {
    return Math.max(
      1e-9,
      shopEntries.reduce((s, [k, v]) => {
        const baseCps = v.cps ?? DEFAULT_SHOP_BASE[k]?.cps ?? 0;
        return s + Number(v.owned || 0) * Number(baseCps) * Number(v.event_cps_mult || 1);
      }, 0)
    );
  }, [shopEntries]);

  const treeBranches = useMemo(() => {
    const groups = new Map<string, TreeNode[]>();
    for (const b of DEFAULT_BRANCH_ORDER) groups.set(b, []);
    for (const node of d.tree || []) {
      const b = node.branch || BRANCH_FALLBACK[node.key] || "Ostatní";
      const list = groups.get(b) || [];
      list.push(node);
      groups.set(b, list);
    }
    return Array.from(groups.entries()).filter(([, list]) => list.length > 0);
  }, [d.tree]);

  const techShop = d.tech_shop || [];
  const techOwnedDetails = d.tech_owned_details || [];
  const techOwnedKeys = d.tech_owned || [];

  const caps = d.rolling_caps || { min: 580, hour: 29600, instant_rate: 9.4, batch_max: 14 };
  const rMin = Number(d.rolling_min || 0);
  const rHr = Number(d.rolling_hour || 0);
  const milkVal = Number(d.milk || 0);
  const milkCap = Number(d.milk_capacity || 300);
  const milkPct = Math.min(100, (100 * milkVal) / Math.max(1, milkCap));
  const boostLeft = d.boost_left != null ? Math.max(0, Math.round(Number(d.boost_left) - dt)) : 0;
  const fScore = Number(d.fraud_score || 0);
  const fLim = Number(d.fraud_limit || 1000);
  const minReset = d.click_minute_reset_in != null ? Math.max(0, Math.round(d.click_minute_reset_in - dt)) : null;
  const hrReset = d.click_hour_reset_in != null ? Math.max(0, Math.round(d.click_hour_reset_in - dt)) : null;

  const fraudDetails = d.fraud_flags_detail?.length
    ? d.fraud_flags_detail
    : Object.entries(d.fraud_flags || {}).map(([key, count]) => ({
        key,
        label: key,
        count: Number(count || 0),
        points: Number(count || 0) * 100,
      }));

  return (
    <div>
      {/* Row 1: All 13 Pomocníci (Shop) */}
      <MotionCard>
        <div className="card-head">
          <span className="card-title">
            <Store size={13} /> Pomocníci & Ceník pekárny ({shopEntries.length} tierů)
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {d.upgrade_discount != null && d.upgrade_discount > 0 && (
              <span className="pill green mono">Sleva stromu −{Math.round(d.upgrade_discount * 100)} %</span>
            )}
            <div className="seg-ctrl" role="tablist" aria-label="Množství nákupu">
              {BUY_AMOUNTS.map(a => (
                <button
                  key={a.val}
                  type="button"
                  role="tab"
                  aria-selected={buyAmount === a.val}
                  className={`seg-btn mono${buyAmount === a.val ? " active" : ""}`}
                  onClick={() => setBuyAmount(a.val)}
                >
                  {buyAmount === a.val && (
                    <motion.span
                      layoutId="shop-amount-pill"
                      className="seg-pill"
                      transition={motionTokens.spring.snappy}
                    />
                  )}
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pomocník</th>
                <th className="num">Počet</th>
                <th className="num">Cena ({buyAmount === 0 ? "Max" : `×${buyAmount}`})</th>
                <th className="num">Trh</th>
                <th className="num">Event</th>
                <th className="num">Podíl základního CPS</th>
              </tr>
            </thead>
            <tbody>
              {shopEntries.map(([key, item]) => {
                const isTgt = tgt?.kind === "upgrade" && tgt.key === key;
                const c1 = Number(item.cost || 0);
                let price: number | undefined;
                let maxCount: number | undefined = item.max?.count;
                if (buyAmount === 0) {
                  if (item.max?.cost != null) {
                    price = item.max.cost;
                  } else if (c1 > 0 && liveCookies >= c1) {
                    const estN = Math.max(1, Math.floor(Math.log(1 + (liveCookies * 0.15) / c1) / Math.log(1.15)));
                    maxCount = estN;
                    price = c1 * ((Math.pow(1.15, estN) - 1) / 0.15);
                  } else {
                    maxCount = 1;
                    price = c1;
                  }
                } else if (item.costs?.[String(buyAmount)] != null) {
                  price = item.costs[String(buyAmount)];
                } else if (buyAmount === 1) {
                  price = c1;
                } else {
                  price = c1 * ((Math.pow(1.15, buyAmount) - 1) / 0.15);
                }
                const mm = Number(item.market_mult ?? 1);
                const evP = Number(item.event_price_mult ?? 1);
                const evC = Number(item.event_cps_mult ?? 1);
                const itemCps = item.cps ?? DEFAULT_SHOP_BASE[key]?.cps ?? 0;
                const itemClick = item.click_bonus ?? DEFAULT_SHOP_BASE[key]?.click_bonus ?? 0;
                const rawShare =
                  (100 * Number(item.owned || 0) * Number(itemCps) * evC) / totalRawCps;

                return (
                  <tr key={key} className={isTgt ? "row-target" : ""}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 16 }}>{item.icon || "🍪"}</span>
                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {item.name || key}
                            {isTgt && (
                              <span className="pill amber" style={{ marginLeft: 6, padding: "1px 6px", fontSize: 10 }}>
                                CÍL
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <div className="dim" style={{ fontSize: 11 }}>
                              {cleanEscapedText(item.description)}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="num mono" style={{ fontWeight: 700 }}>
                      {item.owned || 0}
                    </td>
                    <td className="num mono">
                      <strong>{fmt(price)}</strong>
                      {buyAmount === 0 && maxCount != null && (
                        <div className="dim" style={{ fontSize: 10.5 }}>
                          ({maxCount}× ks)
                        </div>
                      )}
                    </td>
                    <td className={`num mono ${mm > 1.01 ? "neg" : mm < 0.99 ? "pos" : "dim"}`}>
                      {fmtMarketDelta(mm)}
                    </td>
                    <td className="num mono">
                      {evP !== 1 || evC !== 1 ? (
                        <div className="chips" style={{ justifyContent: "flex-end" }}>
                          {evP !== 1 && (
                            <span className={`pill ${evP < 1 ? "green" : "red"}`}>cena ×{evP.toFixed(2)}</span>
                          )}
                          {evC !== 1 && (
                            <span className={`pill ${evC > 1 ? "green" : "red"}`}>CPS ×{evC.toFixed(2)}</span>
                          )}
                        </div>
                      ) : (
                        <span className="dim">—</span>
                      )}
                    </td>
                    <td className="num" style={{ minWidth: 130 }}>
                      {Number(itemCps) > 0 ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "flex-end" }}>
                          <span className="mono dim" style={{ fontSize: 11 }}>
                            {rawShare.toFixed(1)} %
                          </span>
                          <div style={{ width: 64 }}>
                            <GpuProgressBar pct={rawShare} tone="pink" />
                          </div>
                        </div>
                      ) : (
                        <span className="pill blue" style={{ fontSize: 10 }}>
                          +{itemClick} / klik
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </MotionCard>

      {/* Row 2: 3-Branch Rebirth Skill Tree */}
      <section className="mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <GitBranch size={13} /> Strom vylepšení (Rebirth Tree)
            </span>
            <span className="pill accent mono">Volné body: {d.rebirth_points ?? 0} b.</span>
          </div>
          {treeBranches.length > 0 ? (
            <div className="tree-branches">
              {treeBranches.map(([branchName, nodes]) => (
                <div key={branchName} className="tree-branch-col">
                  <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--accent-strong)" }}>
                    Větev: {branchName}
                  </div>
                  {nodes.map((n, idx) => {
                    const maxed = n.max > 0 && n.level >= n.max;
                    return (
                      <React.Fragment key={n.key}>
                        {idx > 0 && <div className="tree-connector" />}
                        <div className={`tree-node-card${maxed ? " maxed" : n.locked ? " locked" : ""}`}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                            <span style={{ fontWeight: 700, fontSize: 13 }}>
                              {n.icon ? `${n.icon} ` : ""}
                              {n.name}
                            </span>
                            <span className={`pill mono ${maxed ? "green" : ""}`}>
                              {n.level} / {n.max}
                            </span>
                          </div>
                          {n.description && (
                            <div className="dim" style={{ marginTop: 4, fontSize: 11.5 }}>
                              {n.description}
                            </div>
                          )}
                          <div className="pips">
                            {Array.from({ length: Math.max(1, n.max) }, (_, i) => (
                              <span
                                key={i}
                                className={`pip${i < n.level ? " filled" : ""}${maxed ? " maxed" : ""}`}
                              />
                            ))}
                          </div>
                          <div className="mono dim" style={{ marginTop: 5, fontSize: 11 }}>
                            {maxed ? "MAXIMÁLNÍ ÚROVEŇ" : n.locked ? `Zamčeno (vyžaduje ${n.parent_name || n.parent})` : `Další úroveň: ${n.cost ?? "?"} b.`}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="dim">Čekám na data stromu vylepšení.</div>
          )}
        </MotionCard>
      </section>

      {/* Row 3: Tech Shop + Tech Owned */}
      <section className="grid g-2 mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Cpu size={13} /> Dostupné jednorázové techy
            </span>
            <span className="pill mono">{techShop.length} k nákupu</span>
          </div>
          {techShop.length > 0 ? (
            <div className="table-wrap" style={{ maxHeight: 300, overflowY: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Vylepšení</th>
                    <th>Efekt</th>
                    <th className="num">Cena</th>
                  </tr>
                </thead>
                <tbody>
                  {techShop.map(t => (
                    <tr key={t.key}>
                      <td style={{ fontWeight: 700 }}>
                        {t.icon || "🔬"} {t.name}
                      </td>
                      <td className="dim">{t.description || "--"}</td>
                      <td className="num mono">{fmt(t.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="dim">Všechny dostupné techy v aktuálním běhu jsou nakoupené (nebo se načtou po v5.4 selfupdate).</div>
          )}
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">Zakoupená tech vylepšení</span>
            <span className="pill green mono">{techOwnedKeys.length} vlastněno</span>
          </div>
          <div className="chips" style={{ maxHeight: 300, overflowY: "auto" }}>
            {techOwnedDetails.length > 0
              ? techOwnedDetails.map(t => (
                  <span key={t.key} className="chip" title={t.description}>
                    <span>{t.icon || "🔬"}</span>
                    <strong style={{ fontSize: 11.5 }}>{t.name}</strong>
                  </span>
                ))
              : techOwnedKeys.map(k => (
                  <span key={k} className="chip mono">
                    {k}
                  </span>
                ))}
          </div>
        </MotionCard>
      </section>

      {/* Row 4: Milk, Golden, Click Budget & 4-Flag Fraud Breakdown */}
      <section className="grid g-2 mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <MousePointerClick size={13} /> Kliker budget & Mléko
            </span>
            <span className="pill mono">
              {Number(d.click_rate_eff || 0).toFixed(2)}/s (strop {caps.instant_rate}/s)
            </span>
          </div>

          <div className="bar-meta">
            <span>
              Minutový budget ({fmtFull(rMin)} / {fmtFull(caps.min)})
            </span>
            <span className="mono">
              server zbývá {d.clicks_left_this_minute ?? "--"}
              {minReset != null ? ` · reset ${minReset}s` : ""}
            </span>
          </div>
          <GpuProgressBar pct={(100 * rMin) / Math.max(1, caps.min)} tone="green" />

          <div className="bar-meta">
            <span>
              Hodinový budget ({fmtFull(rHr)} / {fmtFull(caps.hour)})
            </span>
            <span className="mono">
              server zbývá {fmtFull(d.clicks_left_this_hour)}
              {hrReset != null ? ` · reset ${fmtClock(hrReset)}` : ""}
            </span>
          </div>
          <GpuProgressBar pct={(100 * rHr) / Math.max(1, caps.hour)} tone="blue" />

          <div className="bar-meta">
            <span>
              <Flame size={11} style={{ verticalAlign: -1 }} /> Sklenice mléka ({Math.round(milkVal)} / {Math.round(milkCap)})
            </span>
            <span className="mono">
              {boostLeft > 0 ? `Horečka ×${d.boost_mult} (${boostLeft}s)` : `${milkPct.toFixed(0)} %`}
            </span>
          </div>
          <GpuProgressBar pct={boostLeft > 0 ? 100 : milkPct} tone="purple" />

          <div className="kv-grid cols-3">
            <div>
              <div className="kv-k">Kliků celkem</div>
              <div className="kv-v mono">{fmtFull(d.click_count)}</div>
            </div>
            <div>
              <div className="kv-k">Golden sebráno</div>
              <div className="kv-v mono">{d.golden_claimed || 0}×</div>
            </div>
            <div>
              <div className="kv-k">Upečeno v běhu</div>
              <div className="kv-v mono">{fmt(d.baked_run)}</div>
            </div>
          </div>

          {(d.golden_rewards || []).length > 0 && (
            <div style={{ marginTop: 11, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
              <div className="dim" style={{ marginBottom: 6 }}>
                Poslední odměny zlatého perníčku (násobek CPS / % banky):
              </div>
              <div className="chips">
                {(d.golden_rewards || []).map((g, i) => (
                  <span key={i} className="chip mono pos">
                    {Array.isArray(g) ? `${Math.round(g[0])}× cps (${(g[1] * 100).toFixed(1)} %)` : `+${fmt(g)}`}
                  </span>
                ))}
              </div>
            </div>
          )}
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <ShieldAlert size={13} /> Anti-cheat & Fraud rozpad
            </span>
            <span className={`pill mono ${fScore === 0 ? "green" : fScore < 200 ? "amber" : "red"}`}>
              {fScore} / {fLim}
            </span>
          </div>
          <GpuProgressBar pct={(100 * fScore) / Math.max(1, fLim)} tone={fScore < 200 ? "amber" : "red"} large />

          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table>
              <thead>
                <tr>
                  <th>Flag</th>
                  <th className="num">Počet</th>
                  <th className="num">Body</th>
                </tr>
              </thead>
              <tbody>
                {fraudDetails.map(fl => (
                  <tr key={fl.key}>
                    <td>
                      <div style={{ fontWeight: 600 }} className="mono">
                        {fl.key}
                      </div>
                      {fl.label && fl.label !== fl.key && <div className="dim" style={{ fontSize: 11 }}>{fl.label}</div>}
                    </td>
                    <td className={`num mono ${fl.count > 0 ? "neg" : "pos"}`}>{fl.count}×</td>
                    <td className="num mono">{fl.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="kv-grid">
            <div>
              <div className="kv-k">Fraud wipes</div>
              <div className="kv-v mono">{d.fraud_wipes ?? 0}×</div>
            </div>
            <div>
              <div className="kv-k">Click-rate self-brake</div>
              <div className={`kv-v mono ${d.click_rate_throttled ? "amber-txt" : "pos"}`}>
                {d.click_rate_throttled ? "AKTIVNÍ (7.5/s)" : "Normální (8.25/s)"}
              </div>
            </div>
          </div>
          {d.fraud_wiped_at && (
            <div className="dim" style={{ marginTop: 8 }}>
              Poslední wipe: {fmtIsoDateTime(d.fraud_wiped_at)}
            </div>
          )}
        </MotionCard>
      </section>
    </div>
  );
}
