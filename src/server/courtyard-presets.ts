import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { presetFile } from "../features/courtyard/courtyard-constants";
import {
  defaultRailSnapMargins, railSnapMarginLimits, stopIds, type RailSnapMargins,
} from "../features/courtyard/rail/rail-constants";
import {
  bakedLampRanges, bloomRanges, celRanges, defaultBakedLighting, defaultOrtonTuning,
  fpsLocks, inkRanges, ortonRanges, presetLimits, type TuningRange,
} from "../features/courtyard/render-preset-constants";
import type { PresetName, RenderPreset, RenderPresets } from "../features/courtyard/render-presets";
import { presetPath, presetTintPattern } from "./preset-constants";

let pendingWrite: Promise<unknown> = Promise.resolve();

function object(value: unknown, key: string): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  throw new Error(`${key} must be an object.`);
}

function bounded(value: unknown, key: string, min: number, max: number) {
  if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max) return value;
  throw new Error(`${key} must be a number from ${min} to ${max}.`);
}

function enabled(value: unknown, key: string) {
  if (typeof value === "boolean") return value;
  throw new Error(`${key}.enabled must be true or false.`);
}

function tint(value: unknown, key: string) {
  if (typeof value === "string" && presetTintPattern.test(value)) return value;
  throw new Error(`${key} must be a six-digit hex color.`);
}

function tuning<K extends string>(effect: Record<string, unknown>, ranges: readonly TuningRange<K>[]) {
  const entries = ranges.map(([key, , min, max]) => [key, bounded(effect[key], key, min, max)]);
  return Object.fromEntries(entries) as Record<K, number>;
}

function parseBakedLighting(value: unknown): RenderPreset["effects"]["bakedLighting"] {
  if (value === undefined) return defaultBakedLighting;
  if (typeof value === "boolean") return { ...defaultBakedLighting, enabled: value };
  const path = "effects.bakedLighting";
  const baked = object(value, path);
  // Existing presets may include a sunDetail key; the export now has one resolution.
  return { enabled: enabled(baked.enabled, path), ...tuning(baked, bakedLampRanges) };
}

function snapMargins(value: unknown): RailSnapMargins {
  if (value === undefined) return defaultRailSnapMargins;
  const path = "camera.snapMargins";
  const margins = object(value, path);
  const { min, max } = railSnapMarginLimits;
  return Object.fromEntries(stopIds.map((id) => {
    const defaults = defaultRailSnapMargins[id];
    if (margins[id] === undefined) return [id, defaults];
    const stop = object(margins[id], `${path}.${id}`);
    return [id, {
      before: bounded(stop.before === undefined ? defaults.before : stop.before, `${path}.${id}.before`, min, max),
      after: bounded(stop.after === undefined ? defaults.after : stop.after, `${path}.${id}.after`, min, max),
    }];
  })) as RailSnapMargins;
}

export function parseRenderPreset(value: unknown): RenderPreset {
  const preset = object(value, "Preset");
  const rendering = object(preset.rendering, "rendering");
  const camera = object(preset.camera, "camera");
  const effects = object(preset.effects, "effects");
  const cel = object(effects.cel, "effects.cel");
  const bloom = object(effects.bloom, "effects.bloom");
  const orton = effects.orton === undefined ? defaultOrtonTuning : object(effects.orton, "effects.orton");
  const fps = fpsLocks.find((lock) => lock === rendering.fps);
  if (!fps) throw new Error(`rendering.fps must be one of ${fpsLocks.join(", ")}.`);
  if (!Number.isInteger(cel.bands)) throw new Error("effects.cel.bands must be an integer.");
  const { dpr, speed, verticalFov } = presetLimits;
  return {
    rendering: { fps, dpr: bounded(rendering.dpr, "rendering.dpr", dpr.min, dpr.max) },
    camera: {
      speed: bounded(camera.speed, "camera.speed", speed.min, speed.max),
      verticalFov: camera.verticalFov === null
        ? null : bounded(camera.verticalFov, "camera.verticalFov", verticalFov.min, verticalFov.max),
      snapMargins: snapMargins(camera.snapMargins),
    },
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
      bakedLighting: parseBakedLighting(effects.bakedLighting),
    },
  };
}

async function readPresetFile() {
  try {
    const file = object(JSON.parse(await readFile(presetPath, "utf8")), "Preset file");
    const presets: RenderPresets = { Desktop: parseRenderPreset(file.Desktop), Mobile: parseRenderPreset(file.Mobile) };
    return { file, presets };
  } catch (cause) {
    throw new Error(`Could not load ${presetFile}.`, { cause });
  }
}

export async function readCourtyardPresets() {
  const { presets } = await readPresetFile();
  return presets;
}

export function saveCourtyardPreset(name: PresetName, value: RenderPreset) {
  const save = pendingWrite.then(async () => {
    const { file, presets } = await readPresetFile();
    const temp = `${presetPath}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, `${JSON.stringify({ ...file, [name]: value }, null, 2)}\n`, { flag: "wx" });
      await rename(temp, presetPath);
    } catch (error) {
      await rm(temp, { force: true }).catch(() => {});
      throw error;
    }
    return { ...presets, [name]: value };
  });
  pendingWrite = save.catch(() => {});
  return save;
}
