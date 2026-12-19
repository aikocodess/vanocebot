export type SfxKind = "buy" | "golden" | "vote" | "rebirth" | "alert";

type NoteSpec = [freq: number, dur: number, vol: number, delay?: number];

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!sharedCtx) sharedCtx = new AC();
  if (sharedCtx.state === "suspended") {
    void sharedCtx.resume();
  }
  return sharedCtx;
}

const SEQUENCES: Record<SfxKind, NoteSpec[]> = {
  buy: [[520, 0.045, 0.05]],
  golden: [[660, 0.06, 0.08], [880, 0.09, 0.09, 0.06]],
  vote: [[587, 0.07, 0.08], [880, 0.11, 0.1, 0.07]],
  rebirth: [
    [440, 0.08, 0.09],
    [554, 0.08, 0.09, 0.08],
    [659, 0.1, 0.11, 0.16],
    [880, 0.18, 0.12, 0.25],
  ],
  alert: [[330, 0.12, 0.1], [260, 0.14, 0.1, 0.13]],
};

export function playSfx(kind: SfxKind, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = SEQUENCES[kind];
    for (const [freq, dur, vol, delay = 0] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "alert" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    }
  } catch {
    // Audio playback is optional
  }
}
