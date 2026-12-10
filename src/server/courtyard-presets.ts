import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  bloomRanges, celRanges, fpsLocks, inkRanges, type PresetName,
  type RenderPreset, type RenderPresets, type TuningRange,
} from "../features/courtyard/render-presets";

const presetPath = join(process.cwd(), "config", "courtyard-presets.json");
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
  if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) return value;
  throw new Error(`${key} must be a six-digit hex color.`);
}

function tuning<K extends string>(effect: Record<string, unknown>, ranges: readonly TuningRange<K>[]) {
  const entries = ranges.map(([key, , min, max]) => [key, bounded(effect[key], key, min, max)]);
  return Object.fromEntries(entries) as Record<K, number>;
}

export function parseRenderPreset(value: unknown): RenderPreset {
  const preset = object(value, "Preset");
  const rendering = object(preset.rendering, "rendering");
  const camera = object(preset.camera, "camera");
  const effects = object(preset.effects, "effects");
  const cel = object(effects.cel, "effects.cel");
  const bloom = object(effects.bloom, "effects.bloom");
  const fps = fpsLocks.find((lock) => lock === rendering.fps);
  if (!fps) throw new Error(`rendering.fps must be one of ${fpsLocks.join(", ")}.`);
  if (!Number.isInteger(cel.bands)) throw new Error("effects.cel.bands must be an integer.");
  return {
    rendering: { fps, dpr: bounded(rendering.dpr, "rendering.dpr", 0.5, 3) },
    camera: {
      speed: bounded(camera.speed, "camera.speed", 0.5, 15),
      verticalFov: camera.verticalFov === null ? null : bounded(camera.verticalFov, "camera.verticalFov", 20, 100),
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
    },
  };
}

async function readPresetFile() {
  try {
    const file = object(JSON.parse(await readFile(presetPath, "utf8")), "Preset file");
    const presets: RenderPresets = { Desktop: parseRenderPreset(file.Desktop), Mobile: parseRenderPreset(file.Mobile) };
    return { file, presets };
  } catch (cause) {
    throw new Error("Could not load config/courtyard-presets.json.", { cause });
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
