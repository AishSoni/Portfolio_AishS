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

test("Orton Effect runs only after Bloom in the final cel image", () => {
  const preset = parseRenderPreset(presets.Desktop);
  const settings = { ...loadRenderSettings(preset), cel: true, bloom: true };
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
