interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

const nav = typeof navigator !== "undefined" ? (navigator as NavigatorWithMemory) : undefined;

export const isLowEndDevice: boolean = Boolean(
  nav && (
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
    (nav.deviceMemory === undefined && nav.hardwareConcurrency <= 4)
  )
);

export const motionTokens = {
  duration: {
    fast: isLowEndDevice ? 0.12 : 0.18,
    normal: isLowEndDevice ? 0.2 : 0.35,
    slow: isLowEndDevice ? 0.35 : 0.6,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as [number, number, number, number],
    sharp: [0.4, 0, 0.2, 1] as [number, number, number, number],
  },
  distance: {
    sm: 8,
    md: 16,
    lg: 24,
  },
  spring: {
    snappy: { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 },
    gentle: { type: "spring" as const, stiffness: 260, damping: 28, mass: 0.9 },
  },
};

export const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: isLowEndDevice ? 0.03 : 0.055,
    },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: motionTokens.distance.sm },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: motionTokens.duration.normal,
      ease: motionTokens.easing.smooth,
    },
  },
};
