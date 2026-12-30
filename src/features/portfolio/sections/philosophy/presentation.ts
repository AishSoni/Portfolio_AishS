import type { PhilosophyCue } from "./presets";

// Leave a beat at the stair turn and clear by the top step, before Selected Work.
export const philosophyCueWindows = [
  { title: "Sakura", start: null, end: 0.103 },
  { title: "Stair turn", start: 0.12, end: 0.215 },
  { title: "Landing", start: 0.222, end: 0.316 },
] as const;

export const philosophyEnd = philosophyCueWindows[2].end;

function fraction(value: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

export function samplePhilosophyCue(
  progress: number, stop: number, cues: readonly PhilosophyCue[],
) {
  const index = philosophyCueWindows.findIndex(({ start, end }) => progress >= (start ?? stop) && progress < end);
  if (index === -1) return null;
  const { start, end } = philosophyCueWindows[index];
  const phase = fraction(progress, start ?? stop, end);
  const { entrance, exit: exitLength } = cues[index];
  const enter = fraction(phase, 0, entrance);
  const exitProgress = fraction(phase, 1 - exitLength, 1);
  const exit = exitProgress * exitProgress * (3 - 2 * exitProgress);
  return { index, enter, exit };
}

export function samplePhilosophyWord(entrance: number, index: number, count: number) {
  // Overlap the sweeps, leaving the last word as much travel as the first.
  const travel = count === 1 ? 1 : 0.4;
  const offset = (1 - travel) * index / Math.max(1, count - 1);
  return (1 - fraction(entrance, offset, offset + travel)) ** 2;
}
