import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import cameraPresets from "../../config/camera-preset.json";
import presets from "../../config/graphics-preset.json";
import { POST } from "../../src/app/api/dev/courtyard-presets/route";
import { defaultRailSnapMargins } from "../../src/features/courtyard/rail/rail-constants";
import { defaultOrtonTuning } from "../../src/features/courtyard/render-preset-constants";
import { activePostEffects, loadRenderSettings, toRenderPreset } from "../../src/features/courtyard/render-presets";
import { parseCameraPreset, readCameraPresets } from "../../src/server/camera-presets";
import { parseRenderPreset, readCourtyardPresets, saveCourtyardPreset } from "../../src/server/courtyard-presets";

const fixture = vi.hoisted(() => ({ graphicsPath: "", cameraPath: "" }));

vi.mock(import("../../src/server/preset-constants"), async (importOriginal) => ({
  ...await importOriginal(),
  get graphicsPresetPath() { return fixture.graphicsPath; },
  get cameraPresetPath() { return fixture.cameraPath; },
}));

test("saves and reloads Auto independently for both presets", async () => {
  const directory = await mkdtemp(join(tmpdir(), "graphics-preset-"));
  fixture.graphicsPath = join(directory, "graphics-preset.json");
  try {
    await writeFile(fixture.graphicsPath, JSON.stringify(presets));
    const original = await readCourtyardPresets();
    for (const name of ["Desktop", "Mobile"] as const) {
      const settings = loadRenderSettings(original[name]);
      expect(settings.fps).toBe(presets[name].rendering.fps);
      const next = toRenderPreset({ ...settings, fps: "auto" });
      await saveCourtyardPreset(name, parseRenderPreset(next));
      const reloaded = await readCourtyardPresets();
      expect(loadRenderSettings(reloaded[name]).fps).toBe("auto");
      expect(reloaded[name].rendering.dpr).toBe(settings.dpr);
      if (name === "Desktop") expect(reloaded.Mobile).toEqual(original.Mobile);
      expect(() => parseRenderPreset({ ...next, rendering: { ...next.rendering, fps: "72" } })).toThrow("rendering.fps");
    }
    expect((await readCourtyardPresets()).Desktop.rendering.fps).toBe("auto");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rail margins use defaults for older presets and round-trip independent overrides", () => {
  expect(parseCameraPreset({ speed: 4, verticalFov: null }).snapMargins).toEqual(defaultRailSnapMargins);

  const snapMargins = { philosophy: { before: 0.007, after: 0.012 }, contact: { after: 0 } };
  const preset = parseCameraPreset({ speed: 5.5, verticalFov: 61, snapMargins });
  expect(preset).toEqual({
    speed: 5.5,
    fovKeys: [{ u: 0, fov: 61 }, { u: 1, fov: 61 }],
    snapMargins: {
      ...defaultRailSnapMargins,
      philosophy: snapMargins.philosophy,
      contact: { before: defaultRailSnapMargins.contact.before, after: 0 },
    },
  });
  expect(parseCameraPreset(JSON.parse(JSON.stringify(preset)))).toEqual(preset);
});

test.each([-0.1, 0.11, null])("rejects invalid rail margin %s", (before) => {
  const camera = { ...cameraPresets.Desktop, snapMargins: { philosophy: { before } } };
  expect(() => parseCameraPreset(camera)).toThrow("snapMargins.philosophy.before");
});

test("rejects out-of-range and duplicate FoV keys", () => {
  const camera = cameraPresets.Desktop;
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: -0.1, fov: 60 }] })).toThrow("fovKeys[0].u");
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: 0.3, fov: 101 }] })).toThrow("fovKeys[0].fov");
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: 0.3, fov: 60 }, { u: 0.3, fov: null }] }))
    .toThrow("unique positions");
});

test("the dev save route keeps camera and graphics presets independent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "preset-split-"));
  fixture.cameraPath = join(directory, "camera-preset.json");
  fixture.graphicsPath = join(directory, "graphics-preset.json");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_COURTYARD_DEV", "1");
  const url = "http://localhost:3000/api/dev/courtyard-presets";
  function save(kind: string, name: string, preset: unknown) {
    return POST(new Request(url, {
      method: "POST",
      headers: { origin: "http://localhost:3000", host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({ kind, name, preset }),
    }));
  }
  try {
    const graphics = JSON.stringify(presets);
    await Promise.all([
      writeFile(fixture.cameraPath, JSON.stringify(cameraPresets)),
      writeFile(fixture.graphicsPath, graphics),
    ]);
    const fovKeys = [{ u: 0.6, fov: null }, { u: 0.2, fov: 60 }];
    const response = await save("camera", "Mobile", { ...cameraPresets.Mobile, speed: 5, fovKeys });
    expect(response.status).toBe(200);
    const savedCamera = await readCameraPresets();
    expect(savedCamera.Mobile.fovKeys).toEqual([...fovKeys].reverse());
    expect(savedCamera.Mobile.speed).toBe(5);
    expect(savedCamera.Desktop).toEqual(parseCameraPreset(cameraPresets.Desktop));
    expect(await readFile(fixture.graphicsPath, "utf8")).toBe(graphics);

    const graphicsResponse = await save("graphics", "Desktop", { ...presets.Desktop, rendering: { fps: 72, dpr: 1 } });
    expect(graphicsResponse.status).toBe(200);
    expect((await readCourtyardPresets()).Desktop.rendering).toEqual({ fps: 72, dpr: 1 });
    expect(await readCameraPresets()).toEqual(savedCamera);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

test("Orton Effect defaults for older presets and round-trips even when bypassed", () => {
  const { orton: _orton, ...effects } = presets.Desktop.effects;
  const desktop = { ...presets.Desktop, effects };
  const settings = loadRenderSettings(parseRenderPreset(desktop));
  expect(settings.ortonTuning).toEqual(defaultOrtonTuning);

  const ortonTuning = { enabled: true, radius: 29, opacity: 62 };
  const saved = toRenderPreset({ ...settings, bloom: false, ortonTuning });
  expect(saved.effects.orton).toEqual(ortonTuning);
  expect(loadRenderSettings(parseRenderPreset(JSON.parse(JSON.stringify(saved)))).ortonTuning).toEqual(ortonTuning);
});

test.each([{ enabled: "true" }, { radius: 65 }, { opacity: -1 }])(
  "rejects invalid Orton Effect settings %o", (change) => {
    const effects = { ...presets.Desktop.effects, orton: { ...defaultOrtonTuning, ...change } };
    expect(() => parseRenderPreset({ ...presets.Desktop, effects })).toThrow();
  },
);

test("baked lighting defaults off for old presets and retains a saved override", () => {
  const { bakedLighting: _bakedLighting, ...effects } = parseRenderPreset(presets.Desktop).effects;
  const legacy = { ...presets.Desktop, effects };
  const settings = loadRenderSettings(parseRenderPreset(legacy));
  expect(settings.bakedLighting).toBe(false);
  expect(parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: true } }).effects.bakedLighting)
    .toEqual({ enabled: true, lampGain: 0.18 });
  const tuned = { lampGain: 0.35 } as const;
  for (const sunDetail of ["mobile", "full"]) {
    const old = { ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, sunDetail } } };
    expect(parseRenderPreset(old).effects.bakedLighting).toEqual({ enabled: true, ...tuned });
  }
  expect(parseRenderPreset(toRenderPreset({ ...settings, bakedLighting: true, bakedLightingTuning: tuned })).effects.bakedLighting)
    .toEqual({ enabled: true, ...tuned });
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: "true" } })).toThrow("effects.bakedLighting");
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, lampGain: 2 } } }))
    .toThrow("lampGain");
});

test("Orton Effect runs only after Bloom in the final cel image", () => {
  const preset = parseRenderPreset(presets.Desktop);
  const settings = { ...loadRenderSettings(preset), cel: true, bloom: true, ortonTuning: defaultOrtonTuning };
  expect(activePostEffects(settings)).toEqual({ bloom: true, orton: undefined });

  const ortonTuning = { ...settings.ortonTuning, enabled: true, opacity: 45 };
  const experiment = { ...settings, ortonTuning };
  expect(activePostEffects(experiment)).toEqual({ bloom: true, orton: ortonTuning });
  expect(activePostEffects({ ...experiment, ortonTuning: { ...ortonTuning, opacity: 0 } }))
    .toEqual({ bloom: true, orton: undefined });
  expect(activePostEffects({ ...experiment, celTuning: { ...settings.celTuning, view: 4 } }))
    .toEqual({ bloom: true, orton: undefined });
  expect(activePostEffects({ ...experiment, bloom: false })).toEqual({ bloom: false, orton: undefined });
  expect(activePostEffects({ ...experiment, cel: false })).toEqual({ bloom: false, orton: undefined });
});
