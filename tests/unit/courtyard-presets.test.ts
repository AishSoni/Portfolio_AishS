import { expect, test } from "vitest";
import presets from "../../config/courtyard-presets.json";
import { defaultRailSnapMargins } from "../../src/features/courtyard/rail/rail-constants";
import { defaultOrtonTuning } from "../../src/features/courtyard/render-preset-constants";
import { activePostEffects, loadRenderSettings, toRenderPreset } from "../../src/features/courtyard/render-presets";
import { parseRenderPreset } from "../../src/server/courtyard-presets";

test("rail margins use defaults for older presets and round-trip independent overrides", () => {
  const desktop = { ...presets.Desktop, camera: { speed: 4, verticalFov: null } };
  expect(parseRenderPreset(desktop).camera.snapMargins).toEqual(defaultRailSnapMargins);

  const snapMargins = { philosophy: { before: 0.007, after: 0.012 }, contact: { after: 0 } };
  const preset = parseRenderPreset({ ...desktop, camera: { speed: 5.5, verticalFov: 61, snapMargins } });
  expect(preset.camera).toEqual({
    speed: 5.5,
    verticalFov: 61,
    snapMargins: {
      ...defaultRailSnapMargins,
      philosophy: snapMargins.philosophy,
      contact: { before: defaultRailSnapMargins.contact.before, after: 0 },
    },
  });
  expect(parseRenderPreset(JSON.parse(JSON.stringify(toRenderPreset(loadRenderSettings(preset)))))).toEqual(preset);
});

test.each([-0.1, 0.11, null])("rejects invalid rail margin %s", (before) => {
  const camera = { ...presets.Desktop.camera, snapMargins: { philosophy: { before } } };
  expect(() => parseRenderPreset({ ...presets.Desktop, camera })).toThrow("camera.snapMargins.philosophy.before");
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
