import { expect, test, vi } from "vitest";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import savedPresets from "../../config/graphics-preset.json";
import { defaultOrtonTuning, defaultVignetteTuning } from "../../src/features/portfolio/render-preset-constants";
import { loadRenderSettings } from "../../src/features/portfolio/render-presets";
import { createPipeline } from "../../src/features/portfolio/rendering/pipeline";
import { parseRenderPreset } from "../../src/server/portfolio-presets";

const state = vi.hoisted(() => ({
  calls: [] as string[],
  composite: [] as unknown[],
  orton: [] as unknown[],
  disposedTargets: 0,
}));

vi.mock("../../src/features/portfolio/rendering/passes/world", () => ({
  drawWorld: () => state.calls.push("World"),
}));

vi.mock("../../src/features/portfolio/rendering/passes/post", () => ({
  createPostPasses: () => ({
    scene: {},
    tune: () => state.calls.push("tune"),
    bloom: () => state.calls.push("Bloom"),
    composite: (...args: unknown[]) => {
      state.calls.push("Cel composite");
      state.composite.push(args);
    },
    orton: (...args: unknown[]) => {
      state.calls.push("Orton Effect");
      state.orton.push(args);
    },
    vignette: () => state.calls.push("Vignette"),
    disposeOrton: () => state.calls.push("disposeOrton"),
    disposeVignette: () => state.calls.push("disposeVignette"),
    dispose: () => state.calls.push("disposePost"),
  }),
}));

vi.mock("../../src/features/portfolio/rendering/webgl/targets", () => ({
  createTargets: () => ({
    world: {}, blurA: {}, blurB: {},
    resize: () => {},
    dispose: () => { state.disposedTargets++; },
  }),
}));

function fakeRenderer() {
  return {
    info: { autoReset: true, reset() {}, render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } },
    getDrawingBufferSize(target: { set(x: number, y: number): void }) { target.set(1280, 720); },
    getPixelRatio() { return 2; },
  } as unknown as WebGLRenderer;
}

test("Vignette runs last, after Orton Effect, and is measured as its own pass", () => {
  state.calls.length = 0;
  state.composite.length = 0;
  state.orton.length = 0;
  const settings = loadRenderSettings(parseRenderPreset(savedPresets.Desktop));
  const measured: string[] = [];
  const pipeline = createPipeline(fakeRenderer(), { value: 1 });
  pipeline.render({} as Scene, {} as PerspectiveCamera, settings, (name, _scene, draw) => {
    measured.push(name);
    draw();
  });
  expect(state.calls).toEqual(["World", "tune", "Bloom", "Cel composite", "Orton Effect", "Vignette"]);
  expect(measured).toEqual(["World", "Bloom", "Cel composite", "Orton Effect", "Vignette"]);
  expect(state.composite[0]).toEqual([expect.anything(), expect.anything(), 1280, 720, true, true, true]);
  const ortonCall = state.orton.at(0) as unknown[];
  expect(ortonCall[1]).toEqual(settings.ortonTuning);
  expect(ortonCall[2]).toBe(true);
});

test("Vignette works without Bloom or Orton and adds no pass when disabled", () => {
  state.calls.length = 0;
  state.composite.length = 0;
  const base = loadRenderSettings(parseRenderPreset(savedPresets.Desktop));
  const settings = {
    ...base, bloom: false, ortonTuning: defaultOrtonTuning,
    vignetteTuning: { ...defaultVignetteTuning, enabled: true },
  };
  const pipeline = createPipeline(fakeRenderer(), { value: 1 });
  pipeline.render({} as Scene, {} as PerspectiveCamera, settings);
  expect(state.calls).toEqual(["World", "tune", "Cel composite", "Vignette"]);
  expect(state.composite[0]).toEqual([expect.anything(), expect.anything(), 1280, 720, false, false, true]);

  state.calls.length = 0;
  pipeline.render({} as Scene, {} as PerspectiveCamera, {
    ...settings, vignetteTuning: { ...settings.vignetteTuning, enabled: false },
  });
  expect(state.calls).toEqual(["disposeOrton", "disposeVignette", "World", "tune", "Cel composite"]);
  expect(state.composite[1]).toEqual([expect.anything(), expect.anything(), 1280, 720, false, false, false]);
});
