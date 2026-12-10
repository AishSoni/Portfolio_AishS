import type { FpsLock } from "../render-presets";

export function createFramePacer() {
  let previousTick: number | undefined;
  let previousFrame: number | undefined;
  let deadline = 0;
  let cap: FpsLock | undefined;

  return function shouldRender(now: number, chosen: FpsLock) {
    const period = 1000 / chosen;
    if (chosen !== cap) {
      deadline = previousFrame === undefined ? now : previousFrame + period;
      cap = chosen;
    }
    // Select the repaint nearest the deadline. Waiting until after the deadline
    // can miss an entire refresh when vsync arrives just a little early.
    const lookahead = Math.min(period, now - (previousTick ?? now)) / 2;
    previousTick = now;
    const slot = now + lookahead;
    if (slot < deadline) return false;

    // Keep the phase across skipped slots without issuing catch-up draws.
    deadline += (1 + Math.max(0, Math.floor((now - deadline) / period))) * period;
    previousFrame = now;
    return true;
  };
}
