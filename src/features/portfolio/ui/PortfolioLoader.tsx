"use client";

import { useEffect, useRef } from "react";
import PortfolioMark from "./PortfolioMark";
import {
  RIBBON_BANDS,
  RIBBON_MIN_LEAD,
  RIBBON_SHOULDER,
  ribbonFieldEnd,
} from "./portfolio-ribbons";
import { startRibbonCanvas } from "./ribbon-canvas-host";
import "./portfolio-loader.css";

const TIMING = {
  fontFallback: 900,
  intro: 780,
  introHold: 140,
  readyGrace: 0.12,
  soloHold: 240,
  handoff: 820,
  directHandoff: 520,
  reducedHold: 80,
  reducedExit: 200,
  fallbackFade: 420,
} as const;

const TIMELINE_GRACE_MS = 800;
const RIBBON_PIXEL_BUDGET = 1_500_000;
const SMOOTHSTEP = "cubic-bezier(.333333, 0, .666667, 1)";
// Two half-duration cubic curves keep the same acceleration as the ribbon easing.
const HANDOFF_IN = "cubic-bezier(.333333, 0, .666667, 0)";
const HANDOFF_OUT = "cubic-bezier(.333333, 1, .666667, 1)";

type Phase = "boot" | "intro" | "idle" | "ribbons" | "closing" | "hold" | "handoff" | "done";

export interface PortfolioLoaderState {
  ready: boolean;
  direct: boolean;
}

interface LoaderController {
  update(state: PortfolioLoaderState): void;
  destroy(): void;
}

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function createLoaderController(root: HTMLElement, notifyFinished: () => void,
  getTarget: () => TargetRect | null): LoaderController {
  const find = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Portfolio loader markup is missing ${selector}`);
    return element;
  };

  const lift = find<HTMLElement>(".portfolio-loader-lift");
  const stack = find<HTMLElement>(".portfolio-loader-glyph-stack");
  const outline = find<HTMLElement>(".portfolio-loader-outline");
  const glyph = find<HTMLElement>(".portfolio-loader-glyph");
  const backdrop = find<HTMLElement>(".portfolio-loader-backdrop");
  const ribbonHost = find<HTMLElement>(".portfolio-loader-ribbons");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const frames = new Set<number>();
  const timeouts = new Set<ReturnType<typeof setTimeout>>();
  const animations = new Set<Animation>();
  let state: PortfolioLoaderState = { ready: false, direct: false };
  let phase: Phase = "boot";
  let active = true;
  let handoffStarted = false;
  let closingAt: number | undefined;
  let closingDone = false;
  let closingTimeout: ReturnType<typeof setTimeout> | undefined;
  let ribbonEpoch = 0;
  let ribbons: ReturnType<typeof startRibbonCanvas> | undefined;

  // Clear inline styles left by a previous effect run (React Strict Mode mounts twice).
  root.dataset.phase = "boot";
  lift.style.opacity = "";
  lift.style.transform = "";
  stack.style.opacity = "";
  stack.style.transform = "";
  stack.style.transformOrigin = "";
  outline.style.opacity = "";
  glyph.style.color = "";
  backdrop.style.opacity = "";

  const nextFrame = () => new Promise<number>((resolve) => {
    const id = requestAnimationFrame((now) => {
      frames.delete(id);
      resolve(now);
    });
    frames.add(id);
  });

  const later = (ms: number) => new Promise<void>((resolve) => {
    const id = setTimeout(() => {
      timeouts.delete(id);
      resolve();
    }, ms);
    timeouts.add(id);
  });

  // --- Ribbon canvas ---------------------------------------------------------

  function ribbonSize() {
    const bounds = root.getBoundingClientRect();
    const mark = glyph.getBoundingClientRect();
    const styles = getComputedStyle(root);
    // Anchor the flare to the bottom of the monogram.
    const shoulder = bounds.height && mark.height
      ? Math.min(0.82, Math.max(0.42, (mark.bottom - bounds.top) / bounds.height + 0.012))
      : RIBBON_SHOULDER;
    const width = Math.max(1, Math.round(bounds.width || innerWidth || 1));
    const height = Math.max(1, Math.round(bounds.height || innerHeight || 1));
    // Keep broad, flat ribbon fills from competing with the WebGL canvas for raster time.
    const pixelRatio = Math.max(1, Math.min(2, window.devicePixelRatio || 1,
      Math.sqrt(RIBBON_PIXEL_BUDGET / (width * height))));
    return {
      width, height, pixelRatio,
      shoulder,
      colors: RIBBON_BANDS.map((band) => styles.getPropertyValue(`--portfolio-ribbon-${band.slot}`).trim()),
    };
  }

  const ribbonTime = () => (performance.now() - ribbonEpoch) / 1000;

  function clearClosingTimeout() {
    if (closingTimeout === undefined) return;
    clearTimeout(closingTimeout);
    timeouts.delete(closingTimeout);
    closingTimeout = undefined;
  }

  function startRibbons() {
    const size = ribbonSize();
    phase = "ribbons";
    root.dataset.phase = "ribbons";
    ribbonEpoch = performance.now();
    ribbons = startRibbonCanvas(ribbonHost, size, ribbonEpoch, () => void finishRibbons());
  }

  function requestClose() {
    if (closingAt !== undefined || closingDone || phase !== "ribbons") return;
    const now = ribbonTime();
    const closeAt = Math.max(RIBBON_MIN_LEAD, now + TIMING.readyGrace);
    closingAt = closeAt;
    ribbons?.close(closeAt);
    phase = "closing";
    root.dataset.phase = "closing";
    const remaining = Math.max(0, (ribbonFieldEnd(closeAt) - now) * 1000);
    // Hidden tabs can stall requestAnimationFrame; never strand the handoff.
    const id = setTimeout(() => {
      timeouts.delete(id);
      closingTimeout = undefined;
      void finishRibbons();
    }, remaining + TIMELINE_GRACE_MS);
    closingTimeout = id;
    timeouts.add(id);
  }

  async function finishRibbons() {
    if (!active || closingDone || closingAt === undefined) return;
    closingDone = true;
    clearClosingTimeout();
    ribbons?.dispose();
    ribbons = undefined;
    if (phase !== "closing") return;
    phase = "hold";
    root.dataset.phase = "hold";
    await later(TIMING.soloHold);
    if (!active) return;
    await runHandoff(false);
  }

  // --- Exits ----------------------------------------------------------------

  async function animate(duration: number, tracks: [HTMLElement, Keyframe[]][], settle: () => void) {
    const running = tracks.flatMap(([element, keyframes]) => {
      if (typeof element.animate !== "function") return [];
      const animation = element.animate(keyframes, { duration, fill: "both" });
      animations.add(animation);
      return [animation];
    });
    if (running.length) {
      let timeout: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.allSettled(running.map((animation) => animation.finished)),
        new Promise<void>((resolve) => {
          timeout = setTimeout(resolve, duration + TIMELINE_GRACE_MS);
          timeouts.add(timeout);
        }),
      ]);
      if (timeout !== undefined) {
        clearTimeout(timeout);
        timeouts.delete(timeout);
      }
    }
    if (active) settle();
    for (const animation of running) {
      if (animations.delete(animation)) animation.cancel();
    }
  }

  async function fadeAway(duration: number) {
    const fade = [{ opacity: 1, easing: SMOOTHSTEP }, { opacity: 0 }];
    await animate(duration, [[backdrop, fade], [stack, fade]], () => {
      backdrop.style.opacity = "0";
      stack.style.opacity = "0";
    });
    return active;
  }

  async function finishReduced() {
    if (!active || handoffStarted) return;
    handoffStarted = true;
    phase = "handoff";
    root.dataset.phase = "handoff";
    await later(TIMING.reducedHold);
    if (!active) return;
    if (!await fadeAway(TIMING.reducedExit)) return;
    phase = "done";
    root.dataset.phase = "done";
    notifyFinished();
  }

  async function runHandoff(shortened: boolean) {
    if (!active || handoffStarted) return;
    handoffStarted = true;
    phase = "handoff";
    root.dataset.phase = "handoff";

    const target = getTarget();
    const source = glyph.getBoundingClientRect();
    const canMove = target && target.width > 0 && target.height > 0 && source.width > 0 && source.height > 0;
    if (!canMove) {
      if (!await fadeAway(TIMING.fallbackFade)) return;
      phase = "done";
      root.dataset.phase = "done";
      notifyFinished();
      return;
    }

    const dx = target.left - source.left;
    const dy = target.top - source.top;
    const scaleX = target.width / source.width;
    const scaleY = target.height / source.height;
    stack.style.transformOrigin = "0 0";
    // Pure white reads clearly over the ribbons; adopt the navbar's off-white as it lands.
    glyph.style.color = "var(--in-site-text-inverse)";
    const duration = shortened ? TIMING.directHandoff : TIMING.handoff;

    const transform = (t: number) => `translate(${dx * t}px, ${dy * t}px) ` +
      `scale(${1 + (scaleX - 1) * t}, ${1 + (scaleY - 1) * t})`;
    await animate(duration, [
      [stack, [
        { transform: transform(0), opacity: 1, easing: HANDOFF_IN },
        { transform: transform(0.5), opacity: 0.9, easing: HANDOFF_OUT },
        { transform: transform(1), opacity: 0.8 },
      ]],
      [outline, [{ opacity: 1, easing: SMOOTHSTEP }, { opacity: 0, offset: 0.3 }, { opacity: 0 }]],
      // Let the monogram get moving, then fade the stage so it lands over the scene.
      [backdrop, [
        { opacity: 1 }, { opacity: 1, offset: 0.12, easing: SMOOTHSTEP },
        { opacity: 0, offset: 0.88 }, { opacity: 0 },
      ]],
    ], () => {
      stack.style.transform = transform(1);
      stack.style.opacity = "0.8";
      outline.style.opacity = "0";
      backdrop.style.opacity = "0";
    });
    if (!active) return;
    phase = "done";
    root.dataset.phase = "done";
    notifyFinished();
  }

  // --- Boot and host state ---------------------------------------------------

  function handleReady() {
    if (!active || !state.ready || handoffStarted) return;
    if (phase === "ribbons") {
      requestClose();
      return;
    }
    if (phase !== "idle") return;
    if (reduced) void finishReduced();
    else if (state.direct) void runHandoff(true);
  }

  async function boot() {
    await Promise.race([
      document.fonts?.load('700 32px "Fraunces"', "As").catch(() => undefined),
      later(TIMING.fontFallback),
    ]);
    if (!active) return;
    await nextFrame();
    if (!active) return;
    await nextFrame();
    if (!active) return;

    if (reduced) {
      lift.style.opacity = "1";
      lift.style.transform = "none";
      phase = "idle";
      root.dataset.phase = "idle";
      handleReady();
      return;
    }

    phase = "intro";
    root.dataset.phase = "intro";
    await animate(TIMING.intro, [[lift, [
      { opacity: 0, transform: "translateY(.16em)", easing: "cubic-bezier(.16, 1, .3, 1)" },
      { opacity: 1, transform: "translateY(0)" },
    ]]], () => {
      lift.style.opacity = "1";
      lift.style.transform = "none";
    });
    if (!active) return;
    await later(TIMING.introHold);
    if (!active) return;

    if (state.direct) {
      phase = "idle";
      root.dataset.phase = "idle";
      handleReady();
      return;
    }
    startRibbons();
    handleReady();
  }

  const onResize = () => {
    if (!active) return;
    if (phase === "ribbons" || phase === "closing") {
      ribbons?.resize(ribbonSize());
    }
  };
  addEventListener("resize", onResize);

  const destroy = () => {
    if (!active) return;
    active = false;
    removeEventListener("resize", onResize);
    ribbons?.dispose();
    ribbons = undefined;
    clearClosingTimeout();
    for (const id of frames) cancelAnimationFrame(id);
    frames.clear();
    for (const id of timeouts) clearTimeout(id);
    timeouts.clear();
    for (const animation of animations) animation.cancel();
    animations.clear();
  };

  void boot();

  return {
    update(next) {
      state = next;
      handleReady();
    },
    destroy,
  };
}

export default function PortfolioLoader({ ready, direct = false, target, onFinished }: {
  ready: boolean;
  direct?: boolean;
  target?: () => TargetRect | null;
  onFinished: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const controller = useRef<LoaderController | null>(null);
  const finished = useRef(onFinished);
  const targetRect = useRef(target);

  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    targetRect.current = target;
  }, [target]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const instance = createLoaderController(element, () => finished.current(),
      () => targetRect.current?.() ?? null);
    controller.current = instance;
    return () => {
      controller.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => {
    controller.current?.update({ ready, direct });
  }, [ready, direct]);

  return (
    <div className="portfolio-loader portfolio-loader-screen" ref={root} data-phase="boot">
      <span className="portfolio-visually-hidden" role="status">Loading the portfolio…</span>
      <div className="portfolio-loader-backdrop" aria-hidden="true" />
      <div className="portfolio-loader-ribbons" aria-hidden="true" />
      <div className="portfolio-loader-lift" aria-hidden="true">
        <div className="portfolio-loader-mark">
          <span className="portfolio-loader-glyph-stack">
            <PortfolioMark className="portfolio-loader-outline" />
            <PortfolioMark className="portfolio-loader-glyph" />
          </span>
        </div>
      </div>
    </div>
  );
}
