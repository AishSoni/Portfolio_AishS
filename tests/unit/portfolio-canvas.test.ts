// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Box3, BoxGeometry, Mesh, MeshBasicMaterial, Object3D, Quaternion, Scene, Texture, Vector3 } from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import savedCameraPresets from "../../config/camera-preset.json";
import savedPresets from "../../config/graphics-preset.json";
import kioskPresets from "../../config/kiosk-preset.json";
import philosophyPresets from "../../config/philosophy-preset.json";
import PortfolioClient from "../../src/features/portfolio/PortfolioClient";
import type { PortfolioCopy } from "../../src/features/portfolio/portfolio-copy";
import { createPortfolioStore } from "../../src/features/portfolio/portfolio-store";
import { PortfolioLoading } from "../../src/features/portfolio/loading/portfolio-loading";
import { loadPortraits } from "../../src/features/portfolio/loading/portraits";
import { JourneyHistory } from "../../src/features/portfolio/navigation/journey-history";
import { loadPortfolio } from "../../src/features/portfolio/scene/load-scene";
import { createWorldFx } from "../../src/features/portfolio/scene/world-fx";
import { PortfolioSession } from "../../src/features/portfolio/session";
import {
  philosophyEnd, philosophyReadingSnaps, philosophyShot, samplePhilosophyCue, samplePhilosophyWord,
} from "../../src/features/portfolio/sections/philosophy/presentation";
import { parseCameraPreset } from "../../src/server/camera-presets";
import { parseRenderPreset } from "../../src/server/portfolio-presets";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("../../src/features/portfolio/scene/load-scene", () => ({ loadPortfolio: vi.fn() }));
vi.mock("../../src/features/portfolio/rendering/pipeline", () => ({ createPipeline: vi.fn() }));
vi.mock("../../src/features/portfolio/rendering/passes/kiosk-display", () => ({ createKioskDisplay: vi.fn() }));
vi.mock("../../src/features/portfolio/rendering/shaders/surface", () => ({ prepareSurface: vi.fn() }));
vi.mock("../../src/features/portfolio/loading/portraits", () => ({ loadPortraits: vi.fn() }));
vi.mock("../../src/features/portfolio/sections/philosophy/sakura-leaves", () => ({ createSakuraLeaves: vi.fn() }));

const presets = {
  Desktop: parseRenderPreset({
    ...savedPresets.Desktop,
    effects: { ...savedPresets.Desktop.effects, bakedLighting: { enabled: false, lampGain: 0.18 } },
  }),
  Mobile: parseRenderPreset({
    ...savedPresets.Mobile,
    effects: { ...savedPresets.Mobile.effects, bakedLighting: { enabled: false, lampGain: 0.18 } },
  }),
};
const cameraPresets = {
  Desktop: parseCameraPreset(savedCameraPresets.Desktop),
  Mobile: parseCameraPreset(savedCameraPresets.Mobile),
};
const copy: PortfolioCopy = {
  email: "test@example.com", contactTitle: "Go to Contact?", contactPrompt: "Skip the remaining stops?",
  kiosk: {
    greeting: "Hello",
    introductions: ["Welcome.", "Explore the portfolio.", "See what’s next."],
  },
};
const failsafe = ".portfolio-failsafe";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.mocked(loadPortraits).mockResolvedValue({ natural: new Texture(), solarpunk: new Texture() });
  vi.mocked(loadPortfolio).mockReset().mockResolvedValue({
    scene: new Scene(),
    bindings: new Map(),
    index: { names: new Map(), ids: new Map() },
    aoStrength: { value: 1 },
    foreground: [],
    kiosk: {
      screen: new Mesh(), standby: new MeshBasicMaterial(), display: new MeshBasicMaterial(),
      bounds: new Box3(), glassCenter: new Vector3(), keys: [], lenses: [],
      knob: { object: new Object3D(), rest: new Quaternion(), axis: new Vector3(0, 0, 1) },
    },
    rail: { near: 0.1, far: 100, length: 1, track: [],
      stops: [{ id: "kiosk", u: 0, frame: 0 }, { id: "philosophy", u: 0.05, frame: 97 },
        { id: "selected-work", u: 0.45, frame: 436 },
        { id: "crossroads", u: 1, frame: 1 }] },
    worldFx: createWorldFx(),
    glass: { dispose() {} } as never,
    petals: { dispose() {} } as never,
    sakuraBlossoms: new Mesh(new BoxGeometry(2, 3, 2)),
    drawSelectedWorkSign: undefined,
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("does not report WebGL failure when React mounts the canvas fallback before renderer startup", async () => {
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  await act(() => root.render(createElement(PortfolioClient, { presets, cameraPresets, kioskPresets, philosophyPresets, copy })));

  // Real R3F mounts the fallback inside <canvas> even while waiting for layout.
  // A failure callback in that fallback's mount effect used to show Retry here.
  expect(container.querySelector(failsafe)).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the portfolio…");
  const fallback = container.querySelector(".portfolio-world canvas");
  expect(fallback?.textContent).toContain("This browser does not support HTML canvas.");
  expect(getContext.mock.contexts).not.toContain(fallback);
  expect(getContext.mock.calls.some(([type]) => type === "webgl2")).toBe(false);
});

it("retries a rejected WebGL2 startup three times, 500 ms apart, before showing Retry", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  await act(() => root.render(createElement(PortfolioClient, { presets, cameraPresets, kioskPresets, philosophyPresets, copy })));

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 640, 480));
  const canvases = new Set<HTMLCanvasElement>();
  async function rejectStartup() {
    const canvas = container.querySelector<HTMLCanvasElement>(".portfolio-world canvas")!;
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect(canvases.has(canvas)).toBe(false);
    canvases.add(canvas);
    await act(() => { window.dispatchEvent(new Event("resize")); });
    expect(getContext.mock.contexts).toContain(canvas);
  }

  await rejectStartup();
  for (let retry = 0; retry < 3; retry++) {
    expect(container.querySelector(failsafe)).toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the portfolio…");
    await act(() => vi.advanceTimersByTimeAsync(499));
    expect(container.querySelector(".portfolio-world canvas")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    await rejectStartup();
  }
  expect(canvases.size).toBe(4);
  expect(getContext).toHaveBeenCalledWith("webgl2", expect.any(Object));
  expect(container.querySelector(failsafe)?.textContent).toContain("WebGL could not start.");
  expect(container.querySelector(`${failsafe} a[href="/api/resume"]`)).not.toBeNull();
  expect(container.querySelector(`${failsafe} a[href="mailto:test@example.com"]`)).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(container.querySelector(failsafe)).not.toBeNull();
  const retry = container.querySelector("button");
  expect(retry?.textContent).toBe("Retry");

  await act(() => { retry?.click(); });
  await rejectStartup();
  expect(container.querySelector(failsafe)).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the portfolio…");
  await act(() => vi.advanceTimersByTimeAsync(500));
  await rejectStartup();
  expect(container.querySelector(failsafe)).toBeNull();
  expect(canvases.size).toBe(6);
  expect(loadPortfolio).toHaveBeenCalledTimes(1);
});

async function readySession() {
  const loading = new PortfolioLoading("kiosk", false);
  const assets = await loading.loadEntry();
  const store = createPortfolioStore();
  store.setState({ status: "ready", loaderCleared: true, selection: "origin-object" });
  const session = new PortfolioSession(assets, store, presets, cameraPresets, kioskPresets, philosophyPresets, "Desktop", loading);
  session.rail.restore(0.42);
  return session;
}

it("clears travel before Contact and issues the bypass only once on confirmation", async () => {
  const session = await readySession();
  const request = vi.fn();
  session.onContactBypass = request;
  session.rail.driveTo(0.8);
  session.holdInput();
  session.store.setState({ confirmation: "contact" });
  expect(session.acceptsWorldInput).toBe(false);
  session.confirmContact(false);
  session.rail.step(1, 1);
  expect(session.rail.progress).toBe(0.42);
  expect(session.store.getState().selection).toBe("origin-object");
  expect(request).not.toHaveBeenCalled();
  session.store.setState({ confirmation: "contact" });
  session.confirmContact(true);
  session.confirmContact(true);
  expect(request).toHaveBeenCalledTimes(1);
  expect(session.rail.progress).toBe(0.42);
});

it("activates the Philosophy stop after readiness, holds text over the climb, and replays on return", async () => {
  const session = await readySession();
  const { rail, loading, store } = session;
  rail.seekStop("philosophy");
  expect(rail.settled).toBe(false);
  expect(session.stepPhilosophy(true)).toBe(false);
  await loading.run("philosophy", async () => {});
  loading.ready("philosophy");
  rail.step(1, 1);
  expect(session.stepPhilosophy(true)).toBe(true);
  expect(store.getState().philosophyVisit).toBe(1);

  const sync = vi.fn();
  session.syncPhilosophyPresentation = sync;
  rail.driveTo(0.3, "section");
  rail.step(1, 1);
  expect(session.stepPhilosophy(true)).toBe(false);
  expect(store.getState().philosophyVisit).toBe(1);
  expect(sync).toHaveBeenLastCalledWith(0.3);
  sync.mockClear();
  session.stepPhilosophy(false);
  expect(sync).not.toHaveBeenCalled();
  rail.driveTo(philosophyEnd, "section");
  rail.step(1, 1);
  session.stepPhilosophy(true);
  expect(store.getState().philosophyVisit).toBeNull();

  const clear = vi.fn();
  session.clearPhilosophyLeaves = clear;
  rail.seek(rail.stopProgress("philosophy"));
  expect(session.stepPhilosophy(true)).toBe(false);
  expect(clear).toHaveBeenCalledOnce();
  rail.scroll(20, false, 0, 1);
  rail.step(1, 1);
  rail.scroll(-20, false, 100, 1);
  for (let i = 0; i < 20; i++) rail.step(0.1, 1);
  expect(session.stepPhilosophy(true)).toBe(true);
  expect(store.getState().philosophyVisit).toBe(2);

  session.previewPhilosophy(0.17);
  expect(session.stepPhilosophy(true)).toBe(false);
  expect(sync).toHaveBeenLastCalledWith(0.17);
  rail.seek(0.18);
  expect(session.stepPhilosophy(true)).toBe(false);
  expect(store.getState().philosophyVisit).toBeNull();
  session.replayPhilosophy();
  expect(session.stepPhilosophy(true)).toBe(true);
  expect(store.getState().philosophyVisit).toBe(3);
});

it("scrubs Philosophy on scroll reversals without requiring the camera to settle at the sakura", async () => {
  const session = await readySession();
  const { rail, loading, store } = session;
  await loading.run("philosophy", async () => {});
  loading.ready("philosophy");
  rail.restore(0.03);
  const sync = vi.fn();
  session.syncPhilosophyPresentation = sync;
  let time = 0;

  function scrollTo(destination: number) {
    const direction = Math.sign(destination - rail.progress);
    for (let frame = 0; frame < 100 && direction * (destination - rail.progress) > 0; frame++) {
      time += 10;
      rail.scroll(direction * 200, false, time, 1);
      rail.step(0.01, 1);
      expect(session.stepPhilosophy(true)).toBe(false);
    }
    expect(direction * (destination - rail.progress)).toBeLessThanOrEqual(0);
    expect(Math.abs(destination - rail.progress)).toBeLessThanOrEqual(0.01);
  }

  scrollTo(0.17);
  expect(store.getState().philosophyVisit).toBe(1);
  expect(sync).toHaveBeenLastCalledWith(rail.progress);

  scrollTo(0.08);
  expect(store.getState().philosophyVisit).toBe(1);
  expect(sync).toHaveBeenLastCalledWith(rail.progress);

  scrollTo(0.03);
  expect(store.getState().philosophyVisit).toBeNull();
  scrollTo(0.17);
  expect(store.getState().philosophyVisit).toBe(2);

  scrollTo(0.34);
  expect(store.getState().philosophyVisit).toBeNull();
  scrollTo(0.26);
  expect(store.getState().philosophyVisit).toBe(3);
  expect(sync).toHaveBeenLastCalledWith(rail.progress);
});

it("scrubs all Philosophy entrances and exits by rail distance and leaves clear frames between cues", () => {
  const stop = 0.05;
  const { cues } = philosophyPresets.Desktop;
  const sample = (progress: number) => samplePhilosophyCue(progress, stop, cues);
  const opening = philosophyShot(0, stop, cues[0]);
  const midEntry = (opening.start + opening.enterEnd) / 2;
  const entering = sample(midEntry);
  expect(entering?.enter).toBeCloseTo(0.5);
  expect(entering?.paragraph).toBe(0);
  expect(sample(opening.start + (opening.enterEnd - opening.start) * 0.75)?.paragraph).toBeGreaterThan(0);
  const wordSweeps = (progress: number) =>
    Array.from({ length: 9 }, (_, index) => samplePhilosophyWord(sample(progress)!.enter, index, 9));
  const staggered = wordSweeps(midEntry);
  expect(staggered[0]).toBe(0);
  expect(staggered[4]).toBeCloseTo(0.25);
  expect(staggered[8]).toBe(1);
  expect(wordSweeps(0.075)).toEqual(Array(9).fill(0));
  expect(wordSweeps(midEntry)).toEqual(staggered);
  expect(wordSweeps(stop)).toEqual(Array(9).fill(0));
  [stop, ...philosophyReadingSnaps.points].forEach((readAt, index) => {
    for (const offset of [-philosophyReadingSnaps.radius, 0, philosophyReadingSnaps.radius]) {
      expect(sample(readAt + offset)).toMatchObject({ index, enter: 1, paragraph: 1, exit: 0 });
    }
  });
  expect(sample(0.115)).toBeNull();
  expect(sample(0.17)).toMatchObject({ index: 1, enter: 1 });
  expect(sample(0.219)).toBeNull();
  expect(sample(0.26)).toMatchObject({ index: 2, enter: 1 });
  const landing = philosophyShot(2, stop, cues[2]);
  const leaving = sample((landing.exitStart + landing.end) / 2);
  expect(leaving).toMatchObject({ index: 2, enter: 1 });
  expect(leaving?.exit).toBeCloseTo(0.5);
  expect(sample(philosophyEnd)).toBeNull();
});

it("suspends rendering ownership and keeps the flat view until an exact origin is rendered again", async () => {
  const session = await readySession();
  const journey = new JourneyHistory();
  session.journey = journey;
  const sync = vi.fn(() => session.worldSuspended);
  session.syncVisibility = sync;
  const popped = new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true }));
  try {
    const url = window.location.href;
    expect(session.openView({ kind: "resume", title: "Résumé" })).toBe(true);
    expect(session.acceptsWorldInput).toBe(false);
    expect(sync).toHaveLastReturnedWith(true);
    session.rail.restore(0.88);
    session.store.setState({ selection: "overlay-object" });
    journey.close();
    await popped;
    expect(sync).toHaveLastReturnedWith(false);
    expect(session.rail.progress).toBe(0.42);
    expect(session.store.getState()).toMatchObject({
      section: "philosophy", selection: "origin-object", view: { kind: "resume" }, returning: true,
    });
    expect(window.location.href).toBe(url);
    expect(session.acceptsWorldInput).toBe(false);
    session.finishReturn();
    expect(session.store.getState().view).toBeNull();
    expect(session.acceptsWorldInput).toBe(true);
  } finally {
    journey.dispose();
  }
});
