import type { FovKey } from "../camera-presets";

const start: FovKey = { u: 0, fov: null };
const end: FovKey = { u: 1, fov: null };

export function sampleFov(keys: readonly FovKey[], u: number, exportedFov: number) {
  if (keys.length === 0) return exportedFov;

  let low = 0;
  let high = keys.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (keys[middle].u < u) low = middle + 1;
    else high = middle;
  }
  const right = keys[low] ?? end;
  if (right.u === u) return right.fov ?? exportedFov;
  const left = keys[low - 1] ?? start;
  if (left.fov === null && right.fov === null) return exportedFov;

  // At an exported key blend against the live lens track, keeping its motion at the boundary.
  const t = (u - left.u) / (right.u - left.u);
  const blend = t * t * (3 - 2 * t);
  const from = left.fov ?? exportedFov;
  const to = right.fov ?? exportedFov;
  return from + (to - from) * blend;
}
