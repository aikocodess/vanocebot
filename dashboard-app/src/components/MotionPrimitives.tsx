import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { cleanUrl } from "../lib/format";
import { motionTokens } from "../lib/motionTokens";
import type { ToastItem } from "../types";

export function SafeAvatar({
  src,
  fallback,
}: {
  src?: string | null;
  fallback: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = src ? cleanUrl(src) : "";
  if (!url || failed) {
    return <div className="avatar-sm">{fallback}</div>;
  }
  return (
    <div className="avatar-sm">
      <img
        src={url}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </div>
  );
}

export function SafeProjectThumb({
  src,
  title,
}: {
  src?: string | null;
  title: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = src ? cleanUrl(src) : "";
  if (!url || failed) {
    return (
      <div
        className="project-thumb"
        style={{
          display: "grid",
          placeItems: "center",
          background: "linear-gradient(135deg, var(--accent-soft), var(--purple-soft))",
          color: "var(--accent-strong)",
          fontWeight: 800,
          fontSize: 22,
          letterSpacing: "-0.03em",
        }}
      >
        {title.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={title}
      className="project-thumb"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export function ScrollProgressLine() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 300, damping: 32, restDelta: 0.001 });
  if (reduce) return null;
  return <motion.div className="scroll-ribbon" style={{ scaleX }} aria-hidden="true" />;
}

export function GpuProgressBar({
  pct,
  tone = "pink",
  large = false,
}: {
  pct: number;
  tone?: "pink" | "green" | "amber" | "purple" | "red" | "blue";
  large?: boolean;
}) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, pct / 100));
  return (
    <div className={`bar-track${large ? " lg" : ""}`}>
      <motion.div
        className={`bar-fill ${tone}`}
        initial={false}
        animate={{ scaleX: clamped }}
        transition={{
          duration: reduce ? 0.05 : motionTokens.duration.normal,
          ease: motionTokens.easing.smooth,
        }}
      />
    </div>
  );
}

export function MotionCard({
  children,
  className = "",
  highlight = false,
}: {
  children: React.ReactNode;
  className?: string;
  highlight?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`card${highlight ? " highlight" : ""}${className ? " " + className : ""}`}
      initial={{ opacity: 0, y: reduce ? 0 : motionTokens.distance.sm }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reduce ? 0.1 : motionTokens.duration.normal,
        ease: motionTokens.easing.smooth,
      }}
    >
      {children}
    </motion.div>
  );
}

export function MotionButton({
  children,
  className = "btn",
  onClick,
  title,
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  title?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type={type}
      className={className}
      onClick={onClick}
      title={title}
      disabled={disabled}
      whileHover={reduce || disabled ? undefined : { scale: 1.02 }}
      whileTap={reduce || disabled ? undefined : { scale: 0.97 }}
      transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.sharp }}
    >
      {children}
    </motion.button>
  );
}

function useFocusTrap(ref: React.RefObject<HTMLDivElement | null>, active: boolean) {
  useEffect(() => {
    if (!active || !ref.current) return;
    const el = ref.current;
    const focusable = el.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    function handleKey(e: KeyboardEvent) {
      if (e.key !== "Tab" || focusable.length === 0) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }

    el.addEventListener("keydown", handleKey);
    first?.focus();
    return () => el.removeEventListener("keydown", handleKey);
  }, [active, ref]);
}

function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [active]);
}

export function AccessibleModal({
  open,
  onClose,
  titleId,
  wide = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  titleId: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useFocusTrap(ref, open);
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence mode="wait">
      {open && (
        <motion.div
          key="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="modal-backdrop"
          onClick={e => {
            if (e.target === e.currentTarget) onClose();
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionTokens.duration.fast }}
        >
          <motion.div
            ref={ref}
            className={`modal-panel${wide ? " wide" : ""}`}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.95, y: reduce ? 0 : 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.96, y: reduce ? 0 : 6 }}
            transition={{
              duration: reduce ? 0.1 : 0.22,
              ease: motionTokens.easing.smooth,
            }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  const reduce = useReducedMotion();
  return (
    <div className="toast-stack" aria-live="polite">
      <AnimatePresence mode="popLayout">
        {toasts.map(t => (
          <motion.div
            key={t.id}
            layout={!reduce}
            className={`toast-card${t.kind === "warn" ? " warn" : ""}`}
            initial={{ opacity: 0, y: reduce ? 0 : 12, scale: reduce ? 1 : 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: reduce ? 0 : 18, scale: reduce ? 1 : 0.95 }}
            transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
          >
            <div style={{ fontSize: 12, fontWeight: 700 }}>{t.title}</div>
            <div style={{ fontSize: 12, color: "var(--text-2)", marginTop: 2 }}>{t.message}</div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export interface FireworksHandle {
  burst: (count?: number) => void;
}

export function FireworksCanvas({
  enabled,
  handleRef,
}: {
  enabled: boolean;
  handleRef: React.MutableRefObject<FireworksHandle | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!enabled || reduce) {
      handleRef.current = null;
      return;
    }
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const COLORS = ["#ec4899", "#f472b6", "#c084fc", "#fbbf24", "#34d399", "#ffffff"];
    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      decay: number;
      r: number;
      col: string;
    }
    const particles: Particle[] = [];
    let rafId = 0;
    let running = false;

    const resize = () => {
      cv.width = window.innerWidth;
      cv.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        p.vx *= 0.985;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.col;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    handleRef.current = {
      burst(count = 46) {
        const cx = window.innerWidth * (0.2 + Math.random() * 0.6);
        const cy = window.innerHeight * (0.14 + Math.random() * 0.25);
        for (let i = 0; i < count; i++) {
          const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
          const spd = 80 + Math.random() * 250;
          particles.push({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 60,
            life: 1,
            decay: 0.7 + Math.random() * 0.5,
            r: 2.5 + Math.random() * 3.2,
            col: COLORS[i % COLORS.length],
          });
        }
        if (!running) {
          running = true;
          last = performance.now();
          rafId = requestAnimationFrame(tick);
        }
      },
    };

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      handleRef.current = null;
    };
  }, [enabled, reduce, handleRef]);

  if (!enabled || reduce) return null;
  return <canvas ref={canvasRef} className="fx-canvas" aria-hidden="true" />;
}
