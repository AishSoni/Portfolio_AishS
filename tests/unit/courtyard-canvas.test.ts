// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Scene, Texture } from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import savedCameraPresets from "../../config/camera-preset.json";
import savedPresets from "../../config/graphics-preset.json";
import CourtyardClient from "../../src/features/courtyard/CourtyardClient";
import { loadPortraits } from "../../src/features/courtyard/loading/portraits";
import { loadCourtyard } from "../../src/features/courtyard/scene/load-scene";
import { parseCameraPreset } from "../../src/server/camera-presets";
import { parseRenderPreset } from "../../src/server/courtyard-presets";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("../../src/features/courtyard/scene/load-scene", () => ({ loadCourtyard: vi.fn() }));
vi.mock("../../src/features/courtyard/rendering/pipeline", () => ({ createPipeline: vi.fn() }));
vi.mock("../../src/features/courtyard/loading/portraits", () => ({ loadPortraits: vi.fn() }));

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
  vi.mocked(loadCourtyard).mockReset().mockResolvedValue({
    scene: new Scene(),
    bindings: new Map(),
    aoStrength: { value: 1 },
    foreground: [],
    rail: { near: 0.1, far: 100, length: 1, track: [],
      stops: [{ id: "kiosk", u: 0, frame: 0 }, { id: "crossroads", u: 1, frame: 1 }] },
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
  await act(() => root.render(createElement(CourtyardClient, { presets, cameraPresets })));

  // Real R3F mounts the fallback inside <canvas> even while waiting for layout.
  // A failure callback in that fallback's mount effect used to show Retry here.
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the Courtyard…");
  expect(container.querySelector("canvas")?.textContent).toContain("This browser does not support HTML canvas.");
  expect(getContext).not.toHaveBeenCalled();
});

it("retries a rejected WebGL2 startup three times, 500 ms apart, before showing Retry", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  await act(() => root.render(createElement(CourtyardClient, { presets, cameraPresets })));

  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 640, 480));
  const canvases = new Set<HTMLCanvasElement>();
  async function rejectStartup() {
    const canvas = container.querySelector("canvas")!;
    expect(canvas).toBeInstanceOf(HTMLCanvasElement);
    expect(canvases.has(canvas)).toBe(false);
    canvases.add(canvas);
    await act(() => { window.dispatchEvent(new Event("resize")); });
    expect(getContext.mock.contexts).toContain(canvas);
  }

  await rejectStartup();
  for (let retry = 0; retry < 3; retry++) {
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the Courtyard…");
    await act(() => vi.advanceTimersByTimeAsync(499));
    expect(container.querySelector("canvas")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    await rejectStartup();
  }
  expect(canvases.size).toBe(4);
  expect(getContext).toHaveBeenCalledWith("webgl2", expect.any(Object));
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("WebGL could not start.");
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  const retry = container.querySelector("button");
  expect(retry?.textContent).toBe("Retry");

  await act(() => { retry?.click(); });
  await rejectStartup();
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the Courtyard…");
  await act(() => vi.advanceTimersByTimeAsync(500));
  await rejectStartup();
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(canvases.size).toBe(6);
  expect(loadCourtyard).toHaveBeenCalledTimes(1);
});
