import { philosophyPresetFile } from "../features/portfolio/portfolio-constants";
import { philosophyCueWindows } from "../features/portfolio/sections/philosophy/presentation";
import {
  philosophyBodyColors, philosophyBodyContrast, philosophyBodyLayout, philosophyCueColors, philosophyCueRanges,
  philosophyHeadlineContrast, philosophyScrollSpeed, sakuraRanges,
  type PhilosophyContrast, type PhilosophyCue, type PhilosophyPreset, type SakuraTuning,
} from "../features/portfolio/sections/philosophy/presets";
import { philosophyPresetPath, presetTintPattern } from "./preset-constants";
import { bounded, createPresetStore, object } from "./preset-store";

function parseTypeSettings(source: Record<string, unknown>,
  ranges: readonly (readonly [string, string, number, number, number])[],
  colorFields: readonly (readonly [string, string])[] = [],
) {
  const numbers = ranges.map(([key, , min, max]) => {
    const amount = key === "shadowOpacity" && source[key] === undefined ? 100 : source[key];
    return [key, bounded(amount, key, min, max)];
  });
  const colors = colorFields.map(([key]) => {
    const color = source[key];
    if (typeof color !== "string" || !presetTintPattern.test(color)) {
      throw new Error(`${key} must be a six-digit hex color.`);
    }
    return [key, color];
  });
  return Object.fromEntries([...numbers, ...colors]);
}

export function parsePhilosophyPreset(value: unknown): PhilosophyPreset {
  const preset = object(value, "Philosophy preset");
  if (!Array.isArray(preset.cues) || preset.cues.length !== philosophyCueWindows.length) {
    throw new Error("A Philosophy preset needs one setting group per shot.");
  }
  const shots = preset.cues.map((value, index) => object(value, philosophyCueWindows[index].title));
  // Older files stored contrast on each shot. Use Sakura's look as the shared baseline.
  const contrast = preset.contrast === undefined
    ? { headline: shots[0], body: shots[0].body ?? {
        outline: 0.55, shadow: 5, shadowOpacity: 100, ink: shots[0].ink, edge: shots[0].edge,
      } }
    : object(preset.contrast, "Philosophy contrast");
  const cues = shots.map((cue, index) => {
    const headline = parseTypeSettings(cue, philosophyCueRanges) as Omit<PhilosophyCue, "body">;
    const body = cue.body === undefined
      ? { size: 16, width: 36, x: index === 1 ? 8 : 56, y: 54 }
      : parseTypeSettings(object(cue.body, "Paragraph"), philosophyBodyLayout) as PhilosophyCue["body"];
    return { ...headline, body };
  });
  const leaves = object(preset.sakura, "Sakura");
  const { min, max, default: defaultSpeed } = philosophyScrollSpeed;
  return {
    scrollSpeed: bounded(preset.scrollSpeed === undefined ? defaultSpeed : preset.scrollSpeed, "scrollSpeed", min, max),
    contrast: {
      headline: parseTypeSettings(object(contrast.headline, "Headline contrast"),
        philosophyHeadlineContrast, philosophyCueColors) as PhilosophyContrast["headline"],
      body: parseTypeSettings(object(contrast.body, "Paragraph contrast"),
        philosophyBodyContrast, philosophyBodyColors) as PhilosophyContrast["body"],
    },
    cues,
    sakura: Object.fromEntries(sakuraRanges.map(([key, , min, max]) =>
      [key, bounded(leaves[key], key, min, max)])) as SakuraTuning,
  };
}

export const { read: readPhilosophyPresets, save: savePhilosophyPreset } =
  createPresetStore(() => philosophyPresetPath, philosophyPresetFile, parsePhilosophyPreset);
