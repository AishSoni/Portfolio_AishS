import { kioskEffectRanges, type KioskEffect } from "../features/portfolio/kiosk-presets";
import { kioskPresetFile } from "../features/portfolio/portfolio-constants";
import { kioskPresetPath } from "./preset-constants";
import { bounded, createPresetStore, object } from "./preset-store";

export function parseKioskPreset(value: unknown): KioskEffect {
  const preset = object(value, "Kiosk preset");
  return Object.fromEntries(kioskEffectRanges.map(([key, , min, max]) =>
    [key, bounded(preset[key], key, min, max)])) as KioskEffect;
}

export const { read: readKioskPresets, save: saveKioskPreset } =
  createPresetStore(() => kioskPresetPath, kioskPresetFile, parseKioskPreset);
