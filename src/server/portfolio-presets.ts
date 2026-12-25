import { graphicsPresetFile } from "../features/portfolio/portfolio-constants";
import {
  bakedLightingRanges, bloomRanges, celRanges, defaultBakedLighting, defaultOrtonTuning, defaultVignetteTuning,
  fpsLocks, inkRanges, ortonRanges, presetLimits, vignetteRanges, worldFxDefaults, worldFxRanges, type TuningRange,
} from "../features/portfolio/render-preset-constants";
import type { RenderPreset } from "../features/portfolio/render-presets";
import { graphicsPresetPath, presetTintPattern } from "./preset-constants";
import { bounded, createPresetStore, object } from "./preset-store";

function enabled(value: unknown, key: string) {
  if (typeof value === "boolean") return value;
  throw new Error(`${key}.enabled must be true or false.`);
}

function tint(value: unknown, key: string) {
  if (typeof value === "string" && presetTintPattern.test(value)) return value;
  throw new Error(`${key} must be a six-digit hex color.`);
}

function tuning<K extends string>(
  effect: Record<string, unknown>, ranges: readonly TuningRange<K>[], defaults?: Partial<Record<K, number>>,
) {
  const entries = ranges.map(([key, , min, max]) => {
    const candidate = effect[key] === undefined ? defaults?.[key] : effect[key];
    return [key, bounded(candidate, key, min, max)];
  });
  return Object.fromEntries(entries) as Record<K, number>;
}

function parseBakedLighting(value: unknown): RenderPreset["effects"]["bakedLighting"] {
  if (value === undefined) return defaultBakedLighting;
  if (typeof value === "boolean") return { ...defaultBakedLighting, enabled: value };
  const path = "effects.bakedLighting";
  const baked = object(value, path);
  // Existing presets may include a sunDetail key or predate newer tuning keys.
  return { enabled: enabled(baked.enabled, path), ...tuning(baked, bakedLightingRanges, defaultBakedLighting) };
}

function parseAttributes(value: unknown): RenderPreset["attributes"] {
  if (value === undefined) return { ...worldFxDefaults };
  const attributes = object(value, "attributes");
  // Scene-specific keys may grow over time; missing values inherit the current defaults.
  const entries = worldFxRanges.map(([key, , min, max]) => {
    const candidate = attributes[key] === undefined ? worldFxDefaults[key] : attributes[key];
    return [key, bounded(candidate, `attributes.${key}`, min, max)];
  });
  return Object.fromEntries(entries) as RenderPreset["attributes"];
}

export function parseRenderPreset(value: unknown): RenderPreset {
  const preset = object(value, "Preset");
  const rendering = object(preset.rendering, "rendering");
  const effects = object(preset.effects, "effects");
  const cel = object(effects.cel, "effects.cel");
  const bloom = object(effects.bloom, "effects.bloom");
  const orton = effects.orton === undefined ? defaultOrtonTuning : object(effects.orton, "effects.orton");
  const vignette = effects.vignette === undefined
    ? defaultVignetteTuning : object(effects.vignette, "effects.vignette");
  const fps = fpsLocks.find((lock) => lock === rendering.fps);
  if (!fps) throw new Error(`rendering.fps must be one of ${fpsLocks.join(", ")}.`);
  if (!Number.isInteger(cel.bands)) throw new Error("effects.cel.bands must be an integer.");
  const { dpr } = presetLimits;
  return {
    rendering: { fps, dpr: bounded(rendering.dpr, "rendering.dpr", dpr.min, dpr.max) },
    effects: {
      cel: {
        enabled: enabled(cel.enabled, "effects.cel"),
        ...tuning(cel, celRanges),
        inkTint: tint(cel.inkTint, "effects.cel.inkTint"),
        ...tuning(cel, inkRanges),
      },
      bloom: {
        enabled: enabled(bloom.enabled, "effects.bloom"),
        tint: tint(bloom.tint, "effects.bloom.tint"),
        ...tuning(bloom, bloomRanges),
      },
      orton: {
        enabled: enabled(orton.enabled, "effects.orton"),
        ...tuning(orton, ortonRanges),
      },
      vignette: {
        enabled: enabled(vignette.enabled, "effects.vignette"),
        ...tuning(vignette, vignetteRanges),
      },
      bakedLighting: parseBakedLighting(effects.bakedLighting),
    },
    attributes: parseAttributes(preset.attributes),
  };
}

export const { read: readPortfolioPresets, save: savePortfolioPreset } =
  createPresetStore(() => graphicsPresetPath, graphicsPresetFile, parseRenderPreset);
