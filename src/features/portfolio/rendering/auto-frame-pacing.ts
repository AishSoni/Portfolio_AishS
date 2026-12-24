import { autoFpsRange } from "../render-preset-constants";
import type { PresetName } from "../render-presets";

export type FrameTarget = { fps: number; stride?: number };
export type FramePacing = FrameTarget & { browserHz?: number };

// Match nominal rates despite fractional clocks and a small measurement error.
const nominalTolerance = 0.005;
const evaluationMs = 1200;
const recoveryMs = 8000;

export function manualTarget(fps: number, browserHz: number | undefined): FrameTarget {
  if (browserHz === undefined) return { fps };
  const stride = Math.round(browserHz / fps);
  if (stride > 0 && Math.abs(browserHz / (fps * stride) - 1) <= nominalTolerance) return { fps, stride };
  return { fps };
}

function autoLevels(preset: PresetName, browserHz: number | undefined) {
  const { min, max } = autoFpsRange[preset];
  const levels: FramePacing[] = [];
  if (browserHz !== undefined) {
    const first = Math.max(1, Math.ceil(browserHz / (max * (1 + nominalTolerance))));
    const last = Math.floor(browserHz / (min * (1 - nominalTolerance)));
    for (let stride = first; stride <= last; stride++) {
      const fps = Math.max(min, Math.min(max, browserHz / stride));
      levels.push({ fps, stride, browserHz });
    }
  }
  if (!levels.length) levels.push({ fps: max, browserHz });
  return levels;
}

export function createAutoFramePacing(preset: PresetName, browserHz: number | undefined) {
  const levels = autoLevels(preset, browserHz);
  let index = 0;
  let windowStart: number | undefined;
  let frames = 0;
  let lateFrames = 0;
  let headroomFrames = 0;
  let cleanSince: number | undefined;
  let upgradeAt: number | undefined;
  let retryDelay = recoveryMs;

  return {
    get target() { return levels[index]; },
    report(now: number, cpuMs: number, missedSlot: boolean, gpuBehind: boolean) {
      const target = levels[index];
      const faster = levels[index - 1];
      const budget = 1000 / target.fps;
      windowStart ??= now;
      frames++;
      if (missedSlot || gpuBehind || cpuMs > budget * 0.9) lateFrames++;
      if (!missedSlot && !gpuBehind && cpuMs < 0.7 * (1000 / (faster?.fps ?? target.fps))) headroomFrames++;
      if (now - windowStart < evaluationMs) return;

      if (lateFrames >= 3 && lateFrames / frames >= 0.08) {
        cleanSince = undefined;
        if (index < levels.length - 1) index++;
        if (upgradeAt !== undefined && now - upgradeAt < recoveryMs) {
          retryDelay = Math.min(retryDelay * 2, 60_000);
        }
        upgradeAt = undefined;
      } else if (lateFrames === 0 && headroomFrames / frames >= 0.95) {
        cleanSince ??= windowStart;
        if (faster && now - cleanSince >= retryDelay) {
          index--;
          upgradeAt = now;
          cleanSince = undefined;
        }
      } else {
        cleanSince = undefined;
      }
      windowStart = now;
      frames = lateFrames = headroomFrames = 0;
    },
  };
}
