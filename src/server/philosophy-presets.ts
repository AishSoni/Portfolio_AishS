import { philosophyPresetFile } from "../features/portfolio/portfolio-constants";
import { philosophyCueWindows } from "../features/portfolio/sections/philosophy/presentation";
import {
  philosophyCueColors, philosophyCueRanges, philosophyScrollSpeed, sakuraRanges,
  type PhilosophyCue, type PhilosophyPreset, type SakuraTuning,
} from "../features/portfolio/sections/philosophy/presets";
import { philosophyPresetPath, presetTintPattern } from "./preset-constants";
import { bounded, createPresetStore, object } from "./preset-store";

export function parsePhilosophyPreset(value: unknown): PhilosophyPreset {
  const preset = object(value, "Philosophy preset");
  if (!Array.isArray(preset.cues) || preset.cues.length !== philosophyCueWindows.length) {
    throw new Error("A Philosophy preset needs one setting group per shot.");
  }
  const cues = preset.cues.map((value, index) => {
    const cue = object(value, philosophyCueWindows[index].title);
    const numbers = philosophyCueRanges.map(([key, , min, max]) => {
      const amount = key === "shadowOpacity" && cue[key] === undefined ? 100 : cue[key];
      return [key, bounded(amount, key, min, max)];
    });
    const colors = philosophyCueColors.map(([key]) => {
      const color = cue[key];
      if (typeof color !== "string" || !presetTintPattern.test(color)) {
        throw new Error(`${key} must be a six-digit hex color.`);
      }
      return [key, color];
    });
    return Object.fromEntries([...numbers, ...colors]) as PhilosophyCue;
  });
  const leaves = object(preset.sakura, "Sakura");
  const { min, max, default: defaultSpeed } = philosophyScrollSpeed;
  return {
    scrollSpeed: bounded(preset.scrollSpeed === undefined ? defaultSpeed : preset.scrollSpeed, "scrollSpeed", min, max),
    cues,
    sakura: Object.fromEntries(sakuraRanges.map(([key, , min, max]) =>
      [key, bounded(leaves[key], key, min, max)])) as SakuraTuning,
  };
}

export const { read: readPhilosophyPresets, save: savePhilosophyPreset } =
  createPresetStore(() => philosophyPresetPath, philosophyPresetFile, parsePhilosophyPreset);
