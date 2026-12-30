import { philosophyEntranceMax, philosophyExitMax, type PhilosophyCue } from "./presets";

// Leave clear frames between shots and clear the composition before Selected Work.
export const philosophyCueWindows = [
  { title: "Sakura", start: null, readAt: null, end: 0.103 },
  { title: "Stair turn", start: 0.12, readAt: 0.184, end: 0.215 },
  { title: "Landing", start: 0.222, readAt: 0.296, end: 0.316 },
] as const;

export const philosophyReadingSnaps = {
  points: [philosophyCueWindows[1].readAt, philosophyCueWindows[2].readAt],
  radius: 0.004,
};
export const philosophyEnd = philosophyCueWindows[2].end;

export function philosophyStart(stop: number) {
  return Math.max(0, stop - 0.015);
}

function fraction(value: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (value - from) / (to - from)));
}

export function philosophyShot(index: number, stop: number, cue: PhilosophyCue) {
  const shot = philosophyCueWindows[index];
  const start = shot.start ?? philosophyStart(stop);
  const readAt = shot.readAt ?? stop;
  const length = shot.end - start;
  // Keep both blocks still throughout the narrow camera pull-in around each reading pose.
  const entrySpace = Math.min(length, (readAt - start - philosophyReadingSnaps.radius) / philosophyEntranceMax);
  const exitSpace = Math.min(length, (shot.end - readAt - philosophyReadingSnaps.radius) / philosophyExitMax);
  const enterEnd = start + entrySpace * cue.entrance;
  const exitStart = shot.end - exitSpace * cue.exit;
  return { start, readAt, enterEnd, exitStart, end: shot.end };
}

export function samplePhilosophyCue(
  progress: number, stop: number, cues: readonly PhilosophyCue[],
) {
  const index = philosophyCueWindows.findIndex(({ start, end }) => progress >= (start ?? philosophyStart(stop)) && progress < end);
  if (index === -1) return null;
  const { start, enterEnd, exitStart, end } = philosophyShot(index, stop, cues[index]);
  const enter = fraction(progress, start, enterEnd);
  const paragraph = fraction(enter, 0.55, 1);
  const exitProgress = fraction(progress, exitStart, end);
  const exit = exitProgress * exitProgress * (3 - 2 * exitProgress);
  return { index, enter, paragraph: paragraph * (2 - paragraph), exit };
}

export function samplePhilosophyWord(entrance: number, index: number, count: number) {
  // Overlap the sweeps, leaving the last word as much travel as the first.
  const travel = count === 1 ? 1 : 0.4;
  const offset = (1 - travel) * index / Math.max(1, count - 1);
  return (1 - fraction(entrance, offset, offset + travel)) ** 2;
}
