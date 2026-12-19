import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ExternalLink, Gamepad2, MessageSquare, Search, Shield, Trophy, Users } from "lucide-react";
import { cleanEscapedText, cleanUrl, fmtDur, fmtIsoTime } from "../../lib/format";
import { motionTokens } from "../../lib/motionTokens";
import type { DashboardPayload } from "../../types";
import { GpuProgressBar, MotionCard, SafeAvatar, SafeProjectThumb } from "../MotionPrimitives";

export function SocialTab({ payload }: { payload: DashboardPayload }) {
  const reduce = useReducedMotion();
  const [adminOnly, setAdminOnly] = useState(false);
  const [projectQuery, setProjectQuery] = useState("");

  const d = payload.status || {};
  const players = payload.leaderboards?.players || [];
  const projects = payload.leaderboards?.projects || [];
  const allProjects = payload.all_projects || [];
  const chatMessages = payload.chat_messages || [];
  const voteStatus = payload.vote_status || d.vote_status;

  const myId = String(d.user_id || "66");
  const targetId = String(d.vote_target || "39");
  const maxP = Math.max(...players.map(p => p.votes), 1);
  const maxPr = Math.max(...projects.map(p => p.votes), 1);

  const votesByProjId = useMemo(() => {
    const m = new Map<string, { votes: number; rank: number }>();
    for (const p of projects) m.set(String(p.id), { votes: p.votes, rank: p.rank });
    return m;
  }, [projects]);

  const filteredChat = useMemo(() => {
    const list = adminOnly ? chatMessages.filter(m => m.user_id === 1) : chatMessages;
    return list.slice().reverse();
  }, [chatMessages, adminOnly]);

  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    const list = allProjects.length
      ? allProjects
      : projects.map(p => ({
          id: Number(p.id),
          title: p.name,
          author: "",
          url: p.url,
          thumb: p.thumb,
        }));
    const sorted = [...list].sort((a, b) => {
      const va = votesByProjId.get(String(a.id))?.votes ?? -1;
      const vb = votesByProjId.get(String(b.id))?.votes ?? -1;
      return vb - va || a.id - b.id;
    });
    if (!q) return sorted;
    return sorted.filter(
      p => p.title.toLowerCase().includes(q) || (p.author || "").toLowerCase().includes(q)
    );
  }, [allProjects, projects, projectQuery, votesByProjId]);

  return (
    <div>
      {/* Vote Status Banner */}
      {voteStatus && (
        <div className={`alert-strip ${voteStatus.can_vote ? "fever" : ""}`}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <strong>Stav hlasování:</strong>
            <span>{voteStatus.can_vote ? "Můžeš hlasovat hned" : voteStatus.reason || "Čeká na dobití"}</span>
          </div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
            <span className="pill mono">
              Zásoba: {voteStatus.vote_balance ?? d.vote_balance ?? 0} / {voteStatus.max_votes ?? d.max_votes ?? 5}
            </span>
            <span className="pill accent mono">
              Bonusy: {voteStatus.bonus_balance ?? d.bonus_balance ?? 0}
            </span>
            {voteStatus.seconds_until_next != null && voteStatus.seconds_until_next > 0 && (
              <span className="pill mono">Další hlas za {fmtDur(voteStatus.seconds_until_next)}</span>
            )}
          </div>
        </div>
      )}

      {/* Row 1: Top 10 Players + Top 10 Games */}
      <section className="grid g-2">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Users size={13} /> Nejaktivnější hráči (TOP 10)
            </span>
            <span className="pill mono">refresh 15 s</span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 34 }}>#</th>
                  <th>Hráč</th>
                  <th style={{ width: 110 }}>Náskok</th>
                  <th className="num">Hlasy</th>
                </tr>
              </thead>
              <tbody>
                {players.map(p => {
                  const isMe = String(p.id) === myId;
                  return (
                    <tr key={p.id} className={isMe ? "row-me" : ""}>
                      <td className="mono">{p.rank}.</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <SafeAvatar src={p.avatar} fallback={p.name.slice(0, 1).toUpperCase()} />
                          <span>
                            {p.name}
                            {isMe ? " (ty)" : String(p.id) === "1" ? " · admin" : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <GpuProgressBar pct={(100 * p.votes) / maxP} tone={isMe ? "pink" : "blue"} />
                      </td>
                      <td className="num mono" style={{ fontWeight: 700 }}>
                        {p.votes}
                      </td>
                    </tr>
                  );
                })}
                {players.length === 0 && (
                  <tr>
                    <td colSpan={4} className="dim">
                      Žádná data žebříčku.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Trophy size={13} /> Nejoblíbenější hry (TOP 10)
            </span>
            <span className="pill purple mono">
              {d.vote_race?.equalize_enabled ? "Equalize TOP 10 aktivní" : "Cíl: PixelHop"}
            </span>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 34 }}>#</th>
                  <th>Projekt</th>
                  <th style={{ width: 110 }}>Podíl</th>
                  <th className="num">Hlasy</th>
                </tr>
              </thead>
              <tbody>
                {projects.map(p => {
                  const isTarget = String(p.id) === targetId;
                  return (
                    <tr key={p.id} className={isTarget ? "row-me" : ""}>
                      <td className="mono">{p.rank}.</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <SafeAvatar src={p.thumb} fallback={p.name.slice(0, 1).toUpperCase()} />
                          <span>
                            {p.name}
                            {isTarget ? " (tvůj cíl)" : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <GpuProgressBar pct={(100 * p.votes) / maxPr} tone={isTarget ? "pink" : "purple"} />
                      </td>
                      <td className="num mono" style={{ fontWeight: 700 }}>
                        {p.votes}
                      </td>
                    </tr>
                  );
                })}
                {projects.length === 0 && (
                  <tr>
                    <td colSpan={4} className="dim">
                      Žádná data projektů.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </MotionCard>
      </section>

      {/* Row 2: Live Contest Chat + All 26 Projects Directory */}
      <section className="grid g-2-right mt">
        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <MessageSquare size={13} /> Živý chat soutěže ({filteredChat.length})
            </span>
            <button
              type="button"
              className={`btn sm${adminOnly ? " on" : ""}`}
              onClick={() => setAdminOnly(v => !v)}
            >
              <Shield size={12} /> Jen admin (Matyáš)
            </button>
          </div>
          <div className="scroll-list tall">
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredChat.map(m => {
                const isAdmin = m.user_id === 1;
                const isMe = String(m.user_id) === myId;
                return (
                  <motion.div
                    key={m.id}
                    layout={!reduce}
                    className={`chat-bubble${isAdmin ? " admin" : isMe ? " me" : ""}`}
                    initial={{ opacity: 0, y: reduce ? 0 : -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: motionTokens.duration.fast }}
                  >
                    <div className="chat-meta">
                      <span style={{ fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {m.name}
                        {isAdmin && (
                          <span className="pill amber" style={{ padding: "0 6px", fontSize: 10 }}>
                            ADMIN
                          </span>
                        )}
                      </span>
                      <span className="mono dim">{fmtIsoTime(m.at)}</span>
                    </div>
                    <div style={{ fontSize: 13, wordBreak: "break-word" }}>{cleanEscapedText(m.body)}</div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {filteredChat.length === 0 && (
              <div className="dim" style={{ padding: "24px 0" }}>
                {chatMessages.length === 0
                  ? "Živý chat se načte automaticky po selfupdate na v5.4 (telegram.py posílá /chat každých 15 s)."
                  : "Žádné zprávy od admina v aktuálním okně."}
              </div>
            )}
          </div>
        </MotionCard>

        <MotionCard>
          <div className="card-head">
            <span className="card-title">
              <Gamepad2 size={13} /> Katalog všech soutěžních her ({filteredProjects.length})
            </span>
            <div style={{ position: "relative", minWidth: 200 }}>
              <Search
                size={13}
                style={{
                  position: "absolute",
                  left: 10,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-3)",
                }}
              />
              <input
                className="input"
                style={{ paddingLeft: 30, paddingTop: 5, paddingBottom: 5, fontSize: 12 }}
                placeholder="Hledat hru nebo autora…"
                value={projectQuery}
                onChange={e => setProjectQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="projects-grid" style={{ maxHeight: 480, overflowY: "auto", paddingRight: 4 }}>
            {filteredProjects.map(pr => {
              const rankInfo = votesByProjId.get(String(pr.id));
              const isTarget = String(pr.id) === targetId;
              return (
                <a
                  key={pr.id}
                  href={cleanUrl(pr.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`project-card${isTarget ? " target" : ""}`}
                >
                  <SafeProjectThumb src={pr.thumb} title={pr.title} />
                  <div style={{ padding: "9px 11px", display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <strong style={{ fontSize: 13 }}>{pr.title}</strong>
                      <ExternalLink size={12} style={{ color: "var(--text-3)", flexShrink: 0 }} />
                    </div>
                    {pr.author && (
                      <div className="dim" style={{ fontSize: 11, lineHeight: 1.3 }}>
                        {pr.author}
                      </div>
                    )}
                    <div style={{ marginTop: "auto", paddingTop: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="mono dim" style={{ fontSize: 11 }}>
                        ID #{pr.id}
                      </span>
                      {rankInfo ? (
                        <span className={`pill mono ${isTarget ? "accent" : ""}`} style={{ fontSize: 10.5 }}>
                          #{rankInfo.rank} · {rankInfo.votes} hl.
                        </span>
                      ) : (
                        <span className="dim" style={{ fontSize: 11 }}>
                          mimo TOP 10
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </MotionCard>
      </section>
    </div>
  );
}
