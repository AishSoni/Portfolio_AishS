import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import cameraPresets from "../../config/camera-preset.json";
import presets from "../../config/graphics-preset.json";
import kioskPresets from "../../config/kiosk-preset.json";
import philosophyPresets from "../../config/philosophy-preset.json";
import { POST } from "../../src/app/api/dev/portfolio-presets/route";
import { defaultRailSnapMargins } from "../../src/features/portfolio/rail/rail-constants";
import {
  defaultOrtonTuning, defaultVignetteTuning, worldFxDefaults,
} from "../../src/features/portfolio/render-preset-constants";
import { activePostEffects, loadRenderSettings, toRenderPreset } from "../../src/features/portfolio/render-presets";
import { parseCameraPreset, readCameraPresets } from "../../src/server/camera-presets";
import { readKioskPresets } from "../../src/server/kiosk-presets";
import { parsePhilosophyPreset, readPhilosophyPresets, savePhilosophyPreset } from "../../src/server/philosophy-presets";
import { parseRenderPreset, readPortfolioPresets, savePortfolioPreset } from "../../src/server/portfolio-presets";

const fixture = vi.hoisted(() => ({ graphicsPath: "", cameraPath: "", kioskPath: "", philosophyPath: "" }));

vi.mock(import("../../src/server/preset-constants"), async (importOriginal) => ({
  ...await importOriginal(),
  get graphicsPresetPath() { return fixture.graphicsPath; },
  get cameraPresetPath() { return fixture.cameraPath; },
  get kioskPresetPath() { return fixture.kioskPath; },
  get philosophyPresetPath() { return fixture.philosophyPath; },
}));

test("saves and reloads Auto independently for both presets", async () => {
  const directory = await mkdtemp(join(tmpdir(), "graphics-preset-"));
  fixture.graphicsPath = join(directory, "graphics-preset.json");
  try {
    await writeFile(fixture.graphicsPath, JSON.stringify(presets));
    const original = await readPortfolioPresets();
    for (const name of ["Desktop", "Mobile"] as const) {
      const settings = loadRenderSettings(original[name]);
      expect(settings.fps).toBe(presets[name].rendering.fps);
      const next = toRenderPreset({ ...settings, fps: "auto" });
      await savePortfolioPreset(name, parseRenderPreset(next));
      const reloaded = await readPortfolioPresets();
      expect(loadRenderSettings(reloaded[name]).fps).toBe("auto");
      expect(reloaded[name].rendering.dpr).toBe(settings.dpr);
      if (name === "Desktop") expect(reloaded.Mobile).toEqual(original.Mobile);
      expect(() => parseRenderPreset({ ...next, rendering: { ...next.rendering, fps: "72" } })).toThrow("rendering.fps");
    }
    expect((await readPortfolioPresets()).Desktop.rendering.fps).toBe("auto");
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

test("Philosophy saves one contrast style per viewport while preserving each shot's layout", async () => {
  const directory = await mkdtemp(join(tmpdir(), "philosophy-preset-"));
  fixture.philosophyPath = join(directory, "philosophy-preset.json");
  const { contrast, ...desktop } = philosophyPresets.Desktop;
  const legacy = {
    ...desktop,
    cues: desktop.cues.map((cue, index) => ({
      ...cue,
      ...contrast.headline,
      glow: index === 0 ? contrast.headline.glow : 0,
      body: { ...cue.body, ...contrast.body },
    })),
  };
  try {
    await writeFile(fixture.philosophyPath, JSON.stringify({ ...philosophyPresets, Desktop: legacy }));
    expect(await readPhilosophyPresets()).toEqual(philosophyPresets);
    const updated = parsePhilosophyPreset({
      ...desktop, contrast: { ...contrast, headline: { ...contrast.headline, accent: "#aabbcc" } },
    });
    await savePhilosophyPreset("Desktop", updated);
    const stored = JSON.parse(await readFile(fixture.philosophyPath, "utf8"));
    expect(stored.Desktop.cues).toEqual(desktop.cues);
    expect(await readPhilosophyPresets()).toEqual({ ...philosophyPresets, Desktop: updated });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects out-of-range and duplicate FoV keys", () => {
  const camera = cameraPresets.Desktop;
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: -0.1, fov: 60 }] })).toThrow("fovKeys[0].u");
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: 0.3, fov: 101 }] })).toThrow("fovKeys[0].fov");
  expect(() => parseCameraPreset({ ...camera, fovKeys: [{ u: 0.3, fov: 60 }, { u: 0.3, fov: null }] }))
    .toThrow("unique positions");
});

test.each([
  ["development", "0", "0"],
  ["development", "0", "1"],
  ["production", "1", "0"],
])("preset writes stay unavailable in %s with developer=%s and test=%s", async (environment, dev, testMode) => {
  vi.stubEnv("NODE_ENV", environment);
  vi.stubEnv("PORTFOLIO_DEV_ENABLED", dev);
  vi.stubEnv("TEST_MODE", testMode);
  try {
    const response = await POST(new Request("http://localhost:3000/api/dev/portfolio-presets", { method: "POST" }));
    expect(response.status).toBe(404);
  } finally {
    vi.unstubAllEnvs();
  }
});

test("the dev save route keeps camera, graphics, and kiosk presets independent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "preset-split-"));
  fixture.cameraPath = join(directory, "camera-preset.json");
  fixture.graphicsPath = join(directory, "graphics-preset.json");
  fixture.kioskPath = join(directory, "kiosk-preset.json");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("PORTFOLIO_DEV_ENABLED", "1");
  const url = "http://localhost:3000/api/dev/portfolio-presets";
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
      writeFile(fixture.kioskPath, JSON.stringify(kioskPresets)),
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
    expect((await readPortfolioPresets()).Desktop.rendering).toEqual({ fps: 72, dpr: 1 });
    expect(await readCameraPresets()).toEqual(savedCamera);
    expect(await readKioskPresets()).toEqual(kioskPresets);

    const graphicsAfterSave = await readFile(fixture.graphicsPath, "utf8");
    const cameraAfterSave = await readFile(fixture.cameraPath, "utf8");
    const mobileKiosk = { ...kioskPresets.Mobile, persistence: 1.8, pixelSubdivision: 0.4 };
    const kioskResponse = await save("kiosk", "Mobile", mobileKiosk);
    expect(kioskResponse.status).toBe(200);
    expect(await kioskResponse.json()).toEqual({ ...kioskPresets, Mobile: mobileKiosk });
    const desktopKiosk = { ...kioskPresets.Desktop, pixelSize: 20 };
    expect((await save("kiosk", "Desktop", desktopKiosk)).status).toBe(200);
    const invalidKiosk = await save("kiosk", "Desktop", { ...desktopKiosk, persistence: 0 });
    expect(invalidKiosk.status).toBe(400);
    expect(await invalidKiosk.json()).toEqual({ error: "persistence must be a number from 0.2 to 3." });
    expect(await readKioskPresets()).toEqual({ Desktop: desktopKiosk, Mobile: mobileKiosk });
    expect(await readFile(fixture.graphicsPath, "utf8")).toBe(graphicsAfterSave);
    expect(await readFile(fixture.cameraPath, "utf8")).toBe(cameraAfterSave);
  } finally {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  }
});

test("scene world effects default for older presets and round-trip under attributes", async () => {
  const { attributes: _attributes, ...legacy } = presets.Desktop;
  const defaults = loadRenderSettings(parseRenderPreset(legacy)).attributes;
  expect(defaults).toEqual(worldFxDefaults);
  expect(parseRenderPreset(legacy).attributes).toEqual(worldFxDefaults);

  const attributes = {
    ...worldFxDefaults, screenSpill: 0.9, windStrength: 0.08,
    scanlineIntensity: 0.4, scanlineDensity: 1.5, petalAmount: 0.25,
  };
  const saved = toRenderPreset({ ...loadRenderSettings(parseRenderPreset(presets.Desktop)), attributes });
  expect(saved.attributes).toEqual(attributes);
  expect(loadRenderSettings(parseRenderPreset(JSON.parse(JSON.stringify(saved)))).attributes).toEqual(attributes);
  expect(parseRenderPreset({ ...legacy, attributes: { screenSpill: 0.7 } }).attributes)
    .toEqual({ ...worldFxDefaults, screenSpill: 0.7 });
  expect(() => parseRenderPreset({ ...legacy, attributes: { ...worldFxDefaults, screenSpill: 2 } }))
    .toThrow("attributes.screenSpill");
  expect(() => parseRenderPreset({ ...legacy, attributes: { ...worldFxDefaults, windStrength: "strong" } }))
    .toThrow("attributes.windStrength");
  expect(() => parseRenderPreset({ ...legacy, attributes: { ...worldFxDefaults, scanlineIntensity: -0.1 } }))
    .toThrow("attributes.scanlineIntensity");
  expect(() => parseRenderPreset({ ...legacy, attributes: { ...worldFxDefaults, scanlineDensity: 0.1 } }))
    .toThrow("attributes.scanlineDensity");
  expect(() => parseRenderPreset({ ...legacy, attributes: "bright" })).toThrow("attributes must be an object");

  const directory = await mkdtemp(join(tmpdir(), "graphics-attributes-"));
  fixture.graphicsPath = join(directory, "graphics-preset.json");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("PORTFOLIO_DEV_ENABLED", "1");
  try {
    await writeFile(fixture.graphicsPath, JSON.stringify(presets));
    const response = await POST(new Request("http://localhost:3000/api/dev/portfolio-presets", {
      method: "POST",
      headers: { origin: "http://localhost:3000", host: "localhost:3000", "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "graphics", name: "Desktop", preset: { ...presets.Desktop, attributes } }),
    }));
    expect(response.status).toBe(200);
    const file = JSON.parse(await readFile(fixture.graphicsPath, "utf8"));
    expect(file.Desktop.attributes).toEqual(attributes);
    expect(file.Mobile.attributes).toEqual(presets.Mobile.attributes);
    expect(await response.json()).toMatchObject({ Desktop: { attributes }, Mobile: { attributes: presets.Mobile.attributes } });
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
    .toEqual({ enabled: true, lampGain: 0.18, aoStrength: 0.27 });
  const tuned = { lampGain: 0.35, aoStrength: 1.25 } as const;
  for (const sunDetail of ["mobile", "full"]) {
    const old = { ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, sunDetail } } };
    expect(parseRenderPreset(old).effects.bakedLighting).toEqual({ enabled: true, ...tuned });
  }
  expect(parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: { enabled: true, lampGain: 0.35 } } })
    .effects.bakedLighting).toEqual({ enabled: true, lampGain: 0.35, aoStrength: 0.27 });
  expect(parseRenderPreset(toRenderPreset({ ...settings, bakedLighting: true, bakedLightingTuning: tuned })).effects.bakedLighting)
    .toEqual({ enabled: true, ...tuned });
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: "true" } })).toThrow("effects.bakedLighting");
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, lampGain: 2 } } }))
    .toThrow("lampGain");
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, aoStrength: 1.26 } } }))
    .toThrow("aoStrength");
  expect(() => parseRenderPreset({ ...legacy, effects: { ...effects, bakedLighting: { enabled: true, ...tuned, aoStrength: -0.01 } } }))
    .toThrow("aoStrength");
});

test("Orton Effect runs only after Bloom in the final cel image", () => {
  const preset = parseRenderPreset(presets.Desktop);
  const settings = {
    ...loadRenderSettings(preset), cel: true, bloom: true, ortonTuning: defaultOrtonTuning,
    vignetteTuning: defaultVignetteTuning,
  };
  expect(activePostEffects(settings)).toEqual({ bloom: true, orton: undefined, vignette: undefined });

  const ortonTuning = { ...settings.ortonTuning, enabled: true, opacity: 45 };
  const experiment = { ...settings, ortonTuning };
  expect(activePostEffects(experiment)).toEqual({ bloom: true, orton: ortonTuning, vignette: undefined });
  expect(activePostEffects({ ...experiment, ortonTuning: { ...ortonTuning, opacity: 0 } }))
    .toEqual({ bloom: true, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...experiment, celTuning: { ...settings.celTuning, view: 4 } }))
    .toEqual({ bloom: true, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...experiment, bloom: false }))
    .toEqual({ bloom: false, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...experiment, cel: false }))
    .toEqual({ bloom: false, orton: undefined, vignette: undefined });
});

test("Vignette defaults for older presets and round-trips even when bypassed", () => {
  const { vignette: _vignette, ...effects } = presets.Desktop.effects;
  const desktop = { ...presets.Desktop, effects };
  const settings = loadRenderSettings(parseRenderPreset(desktop));
  expect(settings.vignetteTuning).toEqual(defaultVignetteTuning);

  const vignetteTuning = { enabled: true, strength: 0.62, radius: 0.48, softness: 0.31 };
  const saved = toRenderPreset({ ...settings, cel: false, vignetteTuning });
  expect(saved.effects.vignette).toEqual(vignetteTuning);
  expect(loadRenderSettings(parseRenderPreset(JSON.parse(JSON.stringify(saved)))).vignetteTuning)
    .toEqual(vignetteTuning);
});

test.each([{ enabled: "true" }, { strength: 1.1 }, { radius: -0.1 }, { softness: 0 }])(
  "rejects invalid Vignette settings %o", (change) => {
    const effects = { ...presets.Desktop.effects, vignette: { ...defaultVignetteTuning, ...change } };
    expect(() => parseRenderPreset({ ...presets.Desktop, effects })).toThrow();
  },
);

test("Vignette runs at the end of the final cel pipeline independently of Bloom and Orton", () => {
  const preset = parseRenderPreset(presets.Desktop);
  const settings = {
    ...loadRenderSettings(preset), cel: true, bloom: false, ortonTuning: defaultOrtonTuning,
    vignetteTuning: { ...defaultVignetteTuning, enabled: true },
  };
  const { vignetteTuning } = settings;
  expect(activePostEffects(settings)).toEqual({ bloom: false, orton: undefined, vignette: vignetteTuning });
  expect(activePostEffects({ ...settings, vignetteTuning: { ...vignetteTuning, strength: 0 } }))
    .toEqual({ bloom: false, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...settings, celTuning: { ...settings.celTuning, view: 4 } }))
    .toEqual({ bloom: false, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...settings, cel: false }))
    .toEqual({ bloom: false, orton: undefined, vignette: undefined });
  expect(activePostEffects({ ...settings, bloom: true, ortonTuning: { ...defaultOrtonTuning, enabled: true } }))
    .toEqual({ bloom: true, orton: { ...defaultOrtonTuning, enabled: true }, vignette: vignetteTuning });
});
