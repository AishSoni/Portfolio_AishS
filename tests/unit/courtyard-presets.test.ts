import { expect, test } from "vitest";
import presets from "../../config/courtyard-presets.json";
import { defaultRailSnapMargins } from "../../src/features/courtyard/rail/rail-constants";
import { loadRenderSettings, toRenderPreset } from "../../src/features/courtyard/render-presets";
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
