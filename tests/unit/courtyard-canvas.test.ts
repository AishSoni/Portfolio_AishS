// @vitest-environment jsdom

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Scene } from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import savedPresets from "../../config/courtyard-presets.json";
import CourtyardClient from "../../src/features/courtyard/CourtyardClient";
import { loadCourtyard } from "../../src/features/courtyard/scene/load-scene";
import { parseRenderPreset } from "../../src/server/courtyard-presets";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("../../src/features/courtyard/scene/load-scene", () => ({ loadCourtyard: vi.fn() }));
vi.mock("../../src/features/courtyard/rendering/pipeline", () => ({ createPipeline: vi.fn() }));

const presets = {
  Desktop: parseRenderPreset(savedPresets.Desktop),
  Mobile: parseRenderPreset(savedPresets.Mobile),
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
  vi.mocked(loadCourtyard).mockReset().mockResolvedValue({
    scene: new Scene(),
    bindings: new Map(),
    aoStrength: { value: 1 },
    rail: { near: 0.1, far: 100, length: 1, track: [], stops: [{ id: "crossroads", u: 1, frame: 1 }] },
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("does not report WebGL failure when React mounts the canvas fallback before renderer startup", async () => {
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  await act(() => root.render(createElement(CourtyardClient, { presets })));

  // Real R3F mounts the fallback inside <canvas> even while waiting for layout.
  // A failure callback in that fallback's mount effect used to show Retry here.
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the Courtyard…");
  expect(container.querySelector("canvas")?.textContent).toContain("This browser does not support HTML canvas.");
  expect(getContext).not.toHaveBeenCalled();
});

it("reports a genuine WebGL2 startup rejection and offers a fresh canvas on Retry", async () => {
  const getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.spyOn(console, "error").mockImplementation(() => {});
  await act(() => root.render(createElement(CourtyardClient, { presets })));

  const firstCanvas = container.querySelector("canvas");
  const bounds = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(0, 0, 640, 480));
  await act(() => { window.dispatchEvent(new Event("resize")); });

  expect(getContext).toHaveBeenCalledWith("webgl2", expect.any(Object));
  expect(container.querySelector('[role="alert"]')?.textContent).toContain("WebGL could not start.");
  const retry = container.querySelector("button");
  expect(retry?.textContent).toBe("Retry");

  bounds.mockRestore();
  await act(() => { retry?.click(); });
  expect(container.querySelector('[role="alert"]')).toBeNull();
  expect(container.querySelector('[role="status"]')?.textContent).toBe("Loading the Courtyard…");
  expect(container.querySelector("canvas")).toBeInstanceOf(HTMLCanvasElement);
  expect(container.querySelector("canvas")).not.toBe(firstCanvas);
  expect(loadCourtyard).toHaveBeenCalledTimes(1);
});
