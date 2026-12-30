import type { TuningRange } from "../../render-preset-constants";
import type { PresetName } from "../../render-presets";

export const philosophyScrollSpeed = { min: 10, max: 100, step: 1, default: 100 };
export const philosophyEntranceMax = 0.55;
export const philosophyExitMax = 0.35;

export const philosophyHeadlineLayout = [
  ["size", "Type size (px)", 20, 110, 1],
  ["width", "Max width (vw)", 20, 95, 1],
  ["x", "Anchor x (%)", 0, 100, 1],
  ["y", "Anchor y (%)", 10, 90, 1],
] as const satisfies readonly TuningRange[];

export const philosophyHeadlineContrast = [
  ["outline", "Outline (px)", 0, 1.5, 0.05],
  ["shadow", "Shadow radius (px)", 0, 12, 0.5],
  ["shadowOpacity", "Shadow opacity (%)", 0, 100, 1],
  ["glow", "Accent glow radius (px)", 0, 12, 0.5],
] as const satisfies readonly TuningRange[];

export const philosophyMotionRanges = [
  ["sweepX", "Sweep x (vw)", -100, 100, 1],
  ["sweepY", "Sweep y (em)", -3, 3, 0.05],
  ["bend", "Arc height (em)", -3, 3, 0.05],
  ["tilt", "Entry tilt (°)", -18, 18, 1],
  ["entrance", "Entry distance", 0.08, philosophyEntranceMax, 0.01],
  ["exit", "Exit distance", 0.08, philosophyExitMax, 0.01],
  ["blur", "Entry blur (px)", 0, 8, 0.25],
] as const satisfies readonly TuningRange[];

export const philosophyCueRanges = [...philosophyHeadlineLayout, ...philosophyMotionRanges] as const;

export const philosophyCueColors = [
  ["ink", "Ink"], ["edge", "Outline and shadow"], ["accent", "Accent ink"],
] as const;

export const philosophyBodyLayout = [
  ["size", "Paragraph size (px)", 14, 28, 1],
  ["width", "Paragraph max width (vw)", 15, 90, 1],
  ["x", "Paragraph anchor x (%)", 0, 100, 1],
  ["y", "Paragraph anchor y (%)", 10, 90, 1],
] as const satisfies readonly TuningRange[];

export const philosophyBodyContrast = [
  ["outline", "Paragraph outline (px)", 0, 1.5, 0.05],
  ["shadow", "Paragraph shadow radius (px)", 0, 12, 0.5],
  ["shadowOpacity", "Paragraph shadow opacity (%)", 0, 100, 1],
] as const satisfies readonly TuningRange[];

export const philosophyBodyColors = [["ink", "Paragraph ink"], ["edge", "Paragraph outline and shadow"]] as const;

export const sakuraRanges = [
  ["density", "Leaves per second", 0, 32, 1],
  ["fall", "Fall speed (×)", 0.1, 3, 0.05],
  ["drift", "Drift (×)", 0, 3, 0.05],
  ["flutter", "Flutter (×)", 0, 3, 0.05],
  ["size", "Size (×)", 0.2, 3, 0.05],
  ["life", "Lifetime (×)", 0.25, 2, 0.05],
  ["glow", "Glow (×)", 0, 2, 0.05],
] as const satisfies readonly TuningRange[];

export type PhilosophyCue = Record<(typeof philosophyCueRanges)[number][0], number> & {
  body: Record<(typeof philosophyBodyLayout)[number][0], number>;
};
export type PhilosophyContrast = {
  headline: Record<(typeof philosophyHeadlineContrast)[number][0], number> &
    Record<(typeof philosophyCueColors)[number][0], string>;
  body: Record<(typeof philosophyBodyContrast)[number][0], number> &
    Record<(typeof philosophyBodyColors)[number][0], string>;
};
export type SakuraTuning = Record<(typeof sakuraRanges)[number][0], number>;
export type PhilosophyPreset = {
  scrollSpeed: number;
  contrast: PhilosophyContrast;
  cues: readonly PhilosophyCue[];
  sakura: SakuraTuning;
};
export type PhilosophyPresets = Record<PresetName, PhilosophyPreset>;
