// The gaps give the camera a clear frame between thoughts. The last exit lands
// at the top of the stairs (frame 345), before the turn toward Selected Work.
export const philosophyCueWindows = [
  { start: null, sharp: 0.064, release: 0.084, end: 0.105 }, // Sakura
  { start: 0.126, sharp: 0.145, release: 0.193, end: 0.207 }, // Stair turn
  { start: 0.218, sharp: 0.237, release: 0.288, end: 0.316 }, // First-floor approach
] as const;

export const philosophyEnd = philosophyCueWindows[2].end;
export const philosophyOpeningMs = 320;

function fraction(value: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

export function samplePhilosophyCue(progress: number, stop: number, opening: number) {
  const index = philosophyCueWindows.findIndex(({ start, end }) => progress >= (start ?? stop) && progress < end);
  if (index === -1) return null;
  const { start, sharp, release, end } = philosophyCueWindows[index];
  const travelIn = fraction(progress, start ?? stop, sharp);
  const enter = start === null ? Math.max(opening, travelIn) : travelIn;
  const fade = fraction(progress, release, end);
  const exit = fade * fade * (3 - 2 * fade);
  const sweep = (1 - enter) ** 2.5;
  return {
    index,
    sweep,
    arc: Math.sin(Math.PI * (1 - sweep)),
    exit,
    opacity: (1 - (1 - enter) ** 3) * (1 - exit),
    drift: fraction(progress, sharp, end),
  };
}
