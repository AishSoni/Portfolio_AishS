// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import WorldCursor, { type CursorTarget } from "../../src/features/portfolio/ui/WorldCursor";
import { createCursorBurst, cursorBurstLimits, spawnCursorBurst } from "../../src/features/portfolio/ui/cursor-burst";

const TAU = Math.PI * 2;

function sequence(values: number[]) {
  let index = 0;
  return () => values[index++ % values.length];
}

function pointer(type: string, init: MouseEventInit = {}, pointerType = "mouse") {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...init });
  Object.defineProperties(event, {
    pointerType: { value: pointerType },
    isPrimary: { value: true },
  });
  return event;
}

let root: Root | undefined;
let surface: HTMLDivElement;
let canvas: HTMLCanvasElement;
let nav: HTMLElement;
let mark: HTMLAnchorElement;
let action: HTMLButtonElement;
let plainButton: HTMLButtonElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  surface = document.createElement("div");
  surface.className = "portfolio-world";
  canvas = document.createElement("canvas");
  surface.append(canvas);

  nav = document.createElement("nav");
  nav.className = "portfolio-nav";
  mark = document.createElement("a");
  mark.className = "portfolio-nav-mark";
  const actions = document.createElement("div");
  actions.className = "portfolio-nav-actions";
  action = document.createElement("button");
  actions.append(action);
  nav.append(mark, actions);

  plainButton = document.createElement("button");
  document.body.append(surface, nav, plainButton);
});

afterEach(async () => {
  if (root) {
    await act(async () => root!.unmount());
    root = undefined;
  }
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

async function renderCursor({ target, hover = true, reduced = false }: {
  target: CursorTarget | (() => CursorTarget);
  hover?: boolean;
  reduced?: boolean;
}) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(any-hover: hover)" ? hover : query === "(prefers-reduced-motion: reduce)" && reduced,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const readTarget = typeof target === "function" ? target : () => target;
  await act(async () => {
    root!.render(createElement(WorldCursor, {
      world: { current: surface },
      active: true,
      section: "kiosk",
      readTarget,
    }));
  });
}

it("builds a fresh, uneven ring of 7 or 8 bounded straight strokes", () => {
  const limits = cursorBurstLimits;
  for (let run = 0; run < 40; run++) {
    const strokes = createCursorBurst();
    expect([limits.minStrokes, limits.maxStrokes]).toContain(strokes.length);

    const angles = strokes.map((stroke) => stroke.angle);
    const gaps = angles.map((angle, index) => {
      const next = angles[(index + 1) % angles.length] + (index === angles.length - 1 ? TAU : 0);
      return next - angle;
    });
    expect(gaps.every((gap) => gap > 0)).toBe(true);
    expect(gaps.reduce((sum, gap) => sum + gap, 0)).toBeCloseTo(TAU, 6);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.05);

    for (const stroke of strokes) {
      expect(stroke.length).toBeGreaterThanOrEqual(limits.minLength);
      expect(stroke.length).toBeLessThanOrEqual(limits.maxLength);
      expect(stroke.offset).toBeGreaterThanOrEqual(limits.minOffset);
      expect(stroke.offset).toBeLessThanOrEqual(limits.maxOffset);
      expect(stroke.travel).toBeGreaterThanOrEqual(limits.minTravel);
      expect(stroke.travel).toBeLessThanOrEqual(limits.maxTravel);
      expect(stroke.duration).toBeGreaterThanOrEqual(limits.minDuration);
      expect(stroke.duration).toBeLessThanOrEqual(limits.maxDuration);
      expect(Number.isInteger(stroke.duration)).toBe(true);
      expect(Math.hypot(stroke.startX, stroke.startY)).toBeCloseTo(stroke.offset, 2);
      expect(Math.hypot(stroke.travelX, stroke.travelY)).toBeCloseTo(stroke.travel, 2);
    }
  }

  const first = createCursorBurst();
  const second = createCursorBurst();
  expect(second).not.toEqual(first);
});

it("spawns two overlapping round lines per stroke and cleans up by timer", () => {
  const handle = spawnCursorBurst(120.5, 80.25, sequence([0.2, 0.3, 0.7, 0.1, 0.4, 0.5, 0.6, 0.8, 0.9, 0.25]));
  const svg = document.querySelector<SVGSVGElement>(".portfolio-cursor-burst");
  expect(svg).toBe(handle.element);
  expect(svg?.getAttribute("aria-hidden")).toBe("true");
  expect(svg?.style.pointerEvents).toBe("none");
  expect(svg?.firstElementChild?.getAttribute("transform")).toBe("translate(120.5 80.25)");

  const groups = [...(svg?.querySelectorAll<SVGGElement>(".portfolio-cursor-burst-stroke") ?? [])];
  expect(groups.length).toBeGreaterThanOrEqual(cursorBurstLimits.minStrokes);
  expect(groups.length).toBeLessThanOrEqual(cursorBurstLimits.maxStrokes);

  let longest = 0;
  for (const group of groups) {
    const lines = [...group.querySelectorAll<SVGLineElement>("line")];
    expect(lines).toHaveLength(2);
    const [outline, core] = lines;
    expect(outline.classList.contains("portfolio-cursor-burst-outline")).toBe(true);
    expect(core.classList.contains("portfolio-cursor-burst-core")).toBe(true);
    expect(outline.getAttribute("stroke-width")).toBe("4");
    expect(core.getAttribute("stroke-width")).toBe("1.6");
    for (const line of lines) {
      expect(line.getAttribute("stroke-linecap")).toBe("round");
      expect(line.getAttribute("x1")).toBe("0");
      expect(line.getAttribute("y1")).toBe("0");
      expect(line.getAttribute("y2")).toBe("0");
      expect(line.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    }
    expect(outline.getAttribute("x2")).toBe(core.getAttribute("x2"));
    const duration = Number.parseInt(group.style.getPropertyValue("--burst-duration"), 10);
    expect(duration).toBeGreaterThanOrEqual(cursorBurstLimits.minDuration);
    expect(duration).toBeLessThanOrEqual(cursorBurstLimits.maxDuration);
    longest = Math.max(longest, duration);
  }

  vi.advanceTimersByTime(longest + cursorBurstLimits.cleanupGraceMs - 1);
  expect(document.querySelector(".portfolio-cursor-burst")).not.toBeNull();
  vi.advanceTimersByTime(1);
  expect(document.querySelector(".portfolio-cursor-burst")).toBeNull();
});

it("removes the burst once every stroke reports its animation end", () => {
  spawnCursorBurst(10, 10, sequence([0.1, 0.2, 0.4, 0.6, 0.8]));
  const svg = document.querySelector(".portfolio-cursor-burst");
  const groups = [...(svg?.querySelectorAll(".portfolio-cursor-burst-stroke") ?? [])];
  for (const group of groups) group.dispatchEvent(new Event("animationend", { bubbles: true }));
  expect(document.querySelector(".portfolio-cursor-burst")).toBeNull();
});

it("only bursts for glove-cursor presses in the world or navbar", async () => {
  let target: CursorTarget = null;
  await renderCursor({ target: () => target });

  canvas.dispatchEvent(pointer("pointermove", { clientX: 200, clientY: 120 }));
  canvas.dispatchEvent(pointer("pointerdown", { clientX: 200, clientY: 120 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(0);

  target = "device";
  canvas.dispatchEvent(pointer("pointermove", { clientX: 200, clientY: 120 }));
  canvas.dispatchEvent(pointer("pointerdown", { clientX: 200, clientY: 120 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(0);

  target = "object";
  canvas.dispatchEvent(pointer("pointermove", { clientX: 210, clientY: 130 }));
  canvas.dispatchEvent(pointer("pointerdown", { clientX: 210, clientY: 130 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(1);

  const overlayButton = document.createElement("button");
  surface.append(overlayButton);
  overlayButton.dispatchEvent(pointer("pointerdown", { clientX: 210, clientY: 130 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(1);

  plainButton.dispatchEvent(pointer("pointerdown", { clientX: 20, clientY: 20 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(1);

  mark.dispatchEvent(pointer("pointerdown", { clientX: 30, clientY: 30 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(2);

  action.dispatchEvent(pointer("pointerdown", { clientX: 40, clientY: 40 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(3);

  mark.dispatchEvent(pointer("pointerdown", { clientX: 30, clientY: 30 }, "touch"));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(3);

  vi.advanceTimersByTime(500);
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(0);
});

it("skips the burst without hover or with reduced motion", async () => {
  await renderCursor({ target: "object", hover: false });
  canvas.dispatchEvent(pointer("pointermove", { clientX: 50, clientY: 50 }));
  canvas.dispatchEvent(pointer("pointerdown", { clientX: 50, clientY: 50 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(0);

  await act(async () => root!.unmount());
  root = undefined;
  document.body.replaceChildren(surface, nav, plainButton);
  await renderCursor({ target: "object", reduced: true });
  canvas.dispatchEvent(pointer("pointermove", { clientX: 50, clientY: 50 }));
  canvas.dispatchEvent(pointer("pointerdown", { clientX: 50, clientY: 50 }));
  expect(document.querySelectorAll(".portfolio-cursor-burst")).toHaveLength(0);
});
