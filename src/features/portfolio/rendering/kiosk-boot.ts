export type KioskBootState = {
  active: boolean;
  progress: number;
  line: number;
  flash: number;
  phosphor: number;
  static: number;
  reveal: number;
  text: number;
  leds: [number, number, number];
  glow: number;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (from: number, to: number, value: number) => {
  const t = clamp01((value - from) / Math.max(1e-5, to - from));
  return t * t * (3 - 2 * t);
};

/**
 * One deterministic timeline for the kiosk power-up: line expansion, flash, phosphor decay,
 * static resolving into the portrait, LEDs, then copy. Reduced motion keeps the state changes
 * but removes the flash and static flicker.
 */
export function kioskBootState(elapsed: number, reducedMotion = false): KioskBootState {
  const t = Math.max(0, elapsed);
  if (reducedMotion) {
    const lineEnd = 0.22, revealStart = 0.14, revealEnd = 0.48, ledsStart = 0.44, textStart = 0.54, textEnd = 0.80;
    const line = smooth(0, lineEnd, t);
    const reveal = smooth(revealStart, revealEnd, t);
    const text = smooth(textStart, textEnd, t);
    const leds: [number, number, number] = [0, 1, 2].map((index) =>
      smooth(ledsStart + index * 0.05, ledsStart + index * 0.05 + 0.1, t)) as [number, number, number];
    const glow = Math.max(line * 0.34, reveal * 0.62) + text * 0.12;
    return { active: t < textEnd, progress: clamp01(t / textEnd), line, flash: 0, phosphor: 0, static: 0,
      reveal, text, leds, glow: t >= textEnd ? 0.74 : glow };
  }
  const lineEnd = 0.55;
  const flashStart = 0.55, flashPeak = 0.63, flashEnd = 0.78;
  const phosphorEnd = 1.16;
  const staticStart = 0.88, staticEnd = 1.64;
  const revealStart = 0.98, revealEnd = 1.64;
  const ledsStart = 1.64, ledStagger = 0.09;
  const textStart = 1.88, textEnd = 2.44;
  const line = smooth(0, lineEnd, t);
  let flash = 0;
  if (t >= flashStart && t <= flashEnd) {
    flash = t <= flashPeak ? smooth(flashStart, flashPeak, t) : 1 - smooth(flashPeak, flashEnd, t);
  }
  const phosphor = t <= flashPeak ? 0 : 1 - smooth(flashPeak, phosphorEnd, t);
  const staticAmount = t >= staticStart && t <= staticEnd ? 1 - smooth(staticStart, staticEnd, t) : 0;
  const reveal = smooth(revealStart, revealEnd, t);
  const leds: [number, number, number] = [0, 1, 2].map((index) =>
    smooth(ledsStart + index * ledStagger, ledsStart + index * ledStagger + 0.11, t)) as [number, number, number];
  const text = smooth(textStart, textEnd, t);
  const glowBase = Math.max(line * 0.36, reveal * 0.62, phosphor * 0.86, staticAmount * 0.5, flash * 1.5);
  const glow = t >= textEnd ? 0.74 : glowBase + text * 0.12;
  return { active: t < textEnd, progress: clamp01(t / textEnd), line, flash, phosphor, static: staticAmount,
    reveal, text, leds, glow };
}

export const kioskBootSettled: KioskBootState = {
  active: false, progress: 1, line: 0, flash: 0, phosphor: 0, static: 0, reveal: 1, text: 1,
  leds: [1, 1, 1], glow: 0.74,
};

const bootSeenKey = "portfolio-kiosk-boot-seen";

/** The power-up plays once per browser session; reloads in the same tab keep the settled display. */
export function kioskBootSeenInSession() {
  try {
    return sessionStorage.getItem(bootSeenKey) === "1";
  } catch {
    return false; // Session storage may be blocked.
  }
}

export function markKioskBootSeenInSession() {
  try {
    sessionStorage.setItem(bootSeenKey, "1");
  } catch {
    // Session storage may be blocked; the in-memory flag still covers this visit.
  }
}
