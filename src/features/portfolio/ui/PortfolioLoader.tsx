"use client";

import { useEffect, useRef } from "react";
import "./portfolio-loader.css";

const TIMING = {
  fontFallback: 900,
  intro: 780,
  introHold: 380,
  fillHold: 360,
  reducedHold: 110,
  reducedExit: 180,
  directExit: 300,
  zoom: 880,
} as const;

const FILL = {
  maxProgress: 0.94,
  maxRate: 0.85,
  response: 5.5,
  settle: 0.997,
} as const;

const REST_GRADIENT = "linear-gradient(var(--portfolio-loader-rest), var(--portfolio-loader-rest))";
const FILL_GRADIENT = "linear-gradient(var(--portfolio-loader-fill), var(--portfolio-loader-fill))";
const TIMELINE_GRACE_MS = 800;

type Phase = "boot" | "intro" | "fill" | "hold" | "exit";

export interface PortfolioLoaderState {
  progress: number;
  ready: boolean;
  direct: boolean;
}

interface Metrics {
  bottom: number;
  top: number;
  feather: number;
  originX: number;
  originY: number;
}

interface LoaderController {
  update(state: PortfolioLoaderState): void;
  destroy(): void;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function smooth(value: number) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function createLoaderController(root: HTMLElement, notifyFinished: () => void): LoaderController {
  const find = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Portfolio loader markup is missing ${selector}`);
    return element;
  };

  const lift = find<HTMLElement>(".portfolio-loader-lift");
  const mark = find<HTMLElement>(".portfolio-loader-mark");
  const layer = find<HTMLElement>(".portfolio-loader-layer");
  const veil = find<HTMLElement>(".portfolio-loader-veil");
  const reveal = find<SVGSVGElement>(".portfolio-loader-reveal");
  const revealShape = find<SVGGElement>(".portfolio-loader-reveal-shape");
  const revealText = find<SVGTextElement>(".portfolio-loader-reveal-text");

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Ink bounds and cap-A centre, relative to the mark box.
  const metrics: Metrics = { bottom: 0.06, top: 0.95, feather: 0.16, originX: 0, originY: 0 };
  const frames = new Set<number>();
  const timeouts = new Set<ReturnType<typeof setTimeout>>();

  let state: PortfolioLoaderState = { progress: 0, ready: false, direct: false };
  let phase: Phase = "boot";
  let active = true;
  let exiting = false;
  let finishing = false;
  let current = 0;
  let fillFrame = 0;
  let introAnimation: Animation | undefined;

  // Clear inline styles left by a previous effect run (React Strict Mode mounts twice).
  root.dataset.phase = "boot";
  delete root.dataset.reveal;
  lift.style.opacity = "";
  lift.style.transform = "";
  mark.style.opacity = "";
  mark.style.transform = "";
  layer.style.backgroundImage = "";
  veil.style.opacity = "";
  reveal.style.opacity = "";
  revealShape.removeAttribute("transform");
  revealText.setAttribute("x", "0");
  revealText.setAttribute("y", "0");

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

  function measure() {
    const style = getComputedStyle(mark);
    const fontSize = parseFloat(style.fontSize);
    const box = mark.getBoundingClientRect();
    if (!box.height || !box.width || !fontSize) return;
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return;
    context.font = `700 ${fontSize}px ${style.fontFamily}`;
    const pair = context.measureText("As");
    const cap = context.measureText("A");
    const ascent = pair.fontBoundingBoxAscent ?? fontSize * 0.75;
    const descent = pair.fontBoundingBoxDescent ?? fontSize * 0.25;
    const baseline = (box.height - (ascent + descent)) / 2 + ascent;
    const inkTop = baseline - pair.actualBoundingBoxAscent;
    const inkBottom = baseline + pair.actualBoundingBoxDescent;
    metrics.top = clamp01((box.height - inkTop) / box.height);
    metrics.bottom = clamp01((box.height - inkBottom) / box.height);
    const inkSpan = Math.max(0.1, metrics.top - metrics.bottom);
    metrics.feather = inkSpan * 0.27;
    const capAscent = cap.actualBoundingBoxAscent ?? fontSize * 0.7;
    metrics.originX = box.width * ((cap.width * 0.5) / Math.max(pair.width, 1));
    metrics.originY = clamp01((baseline - capAscent * 0.5) / box.height) * box.height;

    // Align the SVG cutout mask with the live HTML monogram.
    revealText.setAttribute("x", box.left.toFixed(2));
    revealText.setAttribute("y", (box.top + baseline).toFixed(2));
    applyFill(current);
  }

  // --- Bottom-to-top fill on a single text layer ----------------------------
  // A gradient clipped to the glyph keeps the rest and filled ink in one box,
  // so the two tones can never drift apart.

  function applyFill(value: number) {
    if (value <= 0.0005) {
      layer.style.backgroundImage = REST_GRADIENT;
      return;
    }
    if (value >= 0.9995) {
      layer.style.backgroundImage = FILL_GRADIENT;
      return;
    }
    const { bottom, top, feather } = metrics;
    const start = bottom - feather;
    const solid = start + clamp01(value) * (top - start);
    const tip = solid + feather;
    if (tip <= bottom) {
      layer.style.backgroundImage = REST_GRADIENT;
      return;
    }
    if (solid >= top) {
      layer.style.backgroundImage = FILL_GRADIENT;
      return;
    }
    const pct = (v: number) => `${(clamp01(v) * 100).toFixed(2)}%`;
    layer.style.backgroundImage =
      "linear-gradient(to top, " +
      `var(--portfolio-loader-fill) 0%, ` +
      `var(--portfolio-loader-fill) ${pct(solid)}, ` +
      `color-mix(in srgb, var(--portfolio-loader-fill) 78%, var(--portfolio-loader-rest)) ${pct(solid + feather * 0.33)}, ` +
      `color-mix(in srgb, var(--portfolio-loader-fill) 36%, var(--portfolio-loader-rest)) ${pct(solid + feather * 0.66)}, ` +
      `var(--portfolio-loader-rest) ${pct(tip)}, ` +
      `var(--portfolio-loader-rest) 100%)`;
  }

  // --- Exits ----------------------------------------------------------------

  function runTimeline(duration: number, update: (t: number) => void) {
    return new Promise<void>((resolve) => {
      let start: number | undefined;
      let settled = false;
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
          timeouts.delete(timeoutId);
        }
        resolve();
      };
      const step = (now: number) => {
        if (settled || !active) return;
        if (start === undefined) start = now;
        const t = Math.min(1, (now - start) / duration);
        update(t);
        if (t < 1) void nextFrame().then(step);
        else finish();
      };
      void nextFrame().then(step);
      // Hidden tabs can stall requestAnimationFrame; never strand the host.
      timeoutId = setTimeout(finish, duration + TIMELINE_GRACE_MS);
      timeouts.add(timeoutId);
    });
  }

  async function exitZoom() {
    measure();
    const box = mark.getBoundingClientRect();
    const originX = box.left + metrics.originX;
    const originY = box.top + metrics.originY;
    const scaleTo = Math.max(14, Math.max(innerWidth / box.width, innerHeight / box.height) * 3.4);

    // Swap the solid monogram for a white sheet whose glyphs reveal the scene.
    root.dataset.reveal = "true";
    reveal.style.opacity = "1";
    revealShape.setAttribute("transform", "translate(0 0) scale(1)");

    await runTimeline(TIMING.zoom, (t) => {
      const scale = 1 + (scaleTo - 1) * Math.pow(t, 2.6);
      const shiftX = originX * (1 - scale);
      const shiftY = originY * (1 - scale);
      revealShape.setAttribute(
        "transform",
        `translate(${shiftX.toFixed(2)} ${shiftY.toFixed(2)}) scale(${scale.toFixed(4)})`,
      );

      const fadeStart = 0.64;
      if (t <= fadeStart) reveal.style.opacity = "1";
      else reveal.style.opacity = (1 - smooth((t - fadeStart) / (1 - fadeStart))).toFixed(3);
    });
  }

  async function exitFade(duration: number, scaleTo: number) {
    await runTimeline(duration, (t) => {
      const eased = smooth(t);
      veil.style.opacity = (1 - eased).toFixed(3);
      mark.style.opacity = (1 - eased).toFixed(3);
      if (scaleTo !== 1) mark.style.transform = `scale(${(1 + (scaleTo - 1) * eased).toFixed(4)})`;
    });
  }

  async function finishFill() {
    if (finishing || exiting || !active) return;
    finishing = true;
    phase = "hold";
    await later(reduced ? TIMING.reducedHold : TIMING.fillHold);
    if (!active) return;
    exiting = true;
    phase = "exit";
    root.dataset.phase = "exit";
    if (reduced) await exitFade(TIMING.reducedExit, 1);
    else if (state.direct) await exitFade(TIMING.directExit, 1.03);
    else await exitZoom();
    if (!active) return;
    notifyFinished();
  }

  // --- Fill loop and host state ---------------------------------------------

  function startFill() {
    phase = "fill";
    root.dataset.phase = "fill";
    let previous = performance.now();
    const tick = (now: number) => {
      if (!active || exiting) return;
      const dt = Math.min(0.064, Math.max(0.001, (now - previous) / 1000));
      previous = now;
      const goal = state.ready ? 1 : Math.min(FILL.maxProgress, state.progress);
      const gap = goal - current;
      if (gap > 0) {
        const step = Math.min(gap * (1 - Math.exp(-dt * FILL.response)), dt * FILL.maxRate);
        current = Math.min(goal, current + step);
        if (gap - step < 0.0005) current = goal;
      } else if (gap < 0) {
        current = goal;
      }
      if (state.ready && current >= FILL.settle) {
        current = 1;
        applyFill(1);
        void finishFill();
        return;
      }
      applyFill(current);
      fillFrame = requestAnimationFrame(tick);
    };
    fillFrame = requestAnimationFrame(tick);
  }

  async function boot() {
    await Promise.race([
      document.fonts?.load('700 32px "Plus Jakarta Sans"', "As").catch(() => undefined),
      later(TIMING.fontFallback),
    ]);
    if (!active) return;
    await nextFrame();
    if (!active) return;
    await nextFrame();
    if (!active) return;
    measure();

    if (reduced) {
      lift.style.opacity = "1";
      phase = "fill";
      root.dataset.phase = "fill";
      current = state.ready ? 1 : Math.min(FILL.maxProgress, state.progress);
      applyFill(current);
      if (state.ready) void finishFill();
      return;
    }

    phase = "intro";
    root.dataset.phase = "intro";
    if (typeof lift.animate === "function") {
      introAnimation = lift.animate(
        [
          { opacity: 0, transform: "translateY(.16em)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: TIMING.intro, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "forwards" },
      );
      await introAnimation.finished.catch(() => undefined);
      if (!active) return;
      lift.style.opacity = "1";
      lift.style.transform = "none";
      introAnimation.cancel();
      introAnimation = undefined;
    } else {
      lift.style.opacity = "1";
      lift.style.transform = "none";
    }
    await later(TIMING.introHold);
    if (!active) return;
    startFill();
  }

  const onResize = () => {
    if (phase === "boot" || phase === "intro" || phase === "fill" || phase === "hold") measure();
  };
  addEventListener("resize", onResize);

  const destroy = () => {
    if (!active) return;
    active = false;
    removeEventListener("resize", onResize);
    cancelAnimationFrame(fillFrame);
    for (const id of frames) cancelAnimationFrame(id);
    frames.clear();
    for (const id of timeouts) clearTimeout(id);
    timeouts.clear();
    introAnimation?.cancel();
    introAnimation = undefined;
  };

  void boot();

  return {
    update(next) {
      const progress = Number.isFinite(next.progress) ? clamp01(next.progress) : 0;
      state = { progress, ready: next.ready, direct: next.direct };
      if (!active || exiting || finishing) return;
      if (reduced && phase === "fill") {
        current = state.ready ? 1 : Math.min(FILL.maxProgress, state.progress);
        applyFill(current);
        if (state.ready) void finishFill();
      }
    },
    destroy,
  };
}

export default function PortfolioLoader({ progress, ready, direct = false, onFinished }: {
  progress: number;
  ready: boolean;
  direct?: boolean;
  onFinished: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const controller = useRef<LoaderController | null>(null);
  const finished = useRef(onFinished);

  useEffect(() => {
    finished.current = onFinished;
  }, [onFinished]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const instance = createLoaderController(element, () => finished.current());
    controller.current = instance;
    return () => {
      controller.current = null;
      instance.destroy();
    };
  }, []);

  useEffect(() => {
    controller.current?.update({ progress, ready, direct });
  }, [progress, ready, direct]);

  return (
    <div className="portfolio-loader portfolio-loader-screen" ref={root} data-phase="boot">
      <span className="portfolio-visually-hidden" role="status">Loading the portfolio…</span>
      <div className="portfolio-loader-veil" aria-hidden="true" />
      <div className="portfolio-loader-lift" aria-hidden="true">
        <div className="portfolio-loader-mark">
          <span className="portfolio-loader-layer">As</span>
        </div>
      </div>
      <svg className="portfolio-loader-reveal" aria-hidden="true">
        <defs>
          <mask
            className="portfolio-loader-mask"
            id="portfolio-loader-cutout"
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="100%"
            height="100%"
          >
            <rect className="portfolio-loader-mask-base" x="0" y="0" width="100%" height="100%" />
            <g className="portfolio-loader-reveal-shape">
              <text className="portfolio-loader-reveal-text">As</text>
            </g>
          </mask>
        </defs>
        <rect
          className="portfolio-loader-reveal-sheet"
          x="0"
          y="0"
          width="100%"
          height="100%"
          mask="url(#portfolio-loader-cutout)"
        />
      </svg>
    </div>
  );
}
