// Exported camera rail: last flight around frame 315; first-floor landing by frame 345.
// Clear the text before the camera turns toward the Selected Work monitors.
export const philosophyFadeStart = 0.28;
export const philosophyFadeEnd = 0.316;

export function philosophyStatementOpacity(progress: number) {
  const fade = Math.max(0, Math.min(1, (progress - philosophyFadeStart) / (philosophyFadeEnd - philosophyFadeStart)));
  return 1 - fade * fade * (3 - 2 * fade);
}
