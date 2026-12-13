export function createFramePacer() {
  let previousTick: number | undefined;
  let previousFrame: number | undefined;
  let previousFrameSlot: number | undefined;
  let usingSlots = false;
  let deadline = 0;
  let cap: number | undefined;

  return function shouldRender(now: number, chosen: number, slots?: { current: number; stride?: number }) {
    const period = 1000 / chosen;
    const tickInterval = now - (previousTick ?? now);
    previousTick = now;
    if (slots?.stride !== undefined) {
      usingSlots = true;
      if (previousFrameSlot !== undefined && slots.current - previousFrameSlot < slots.stride) return false;
      // After a missed opportunity, draw once and space the next frame from here.
      previousFrame = now;
      previousFrameSlot = slots.current;
      return true;
    }

    if (chosen !== cap || usingSlots) {
      deadline = previousFrame === undefined ? now : previousFrame + period;
      cap = chosen;
      usingSlots = false;
    }
    // Select the repaint nearest the deadline. Waiting until after the deadline
    // can miss an entire refresh when vsync arrives just a little early.
    const slot = now + Math.min(period, tickInterval) / 2;
    if (slot < deadline) return false;

    // Keep the phase across skipped slots without issuing catch-up draws.
    deadline += (1 + Math.max(0, Math.floor((now - deadline) / period))) * period;
    previousFrame = now;
    previousFrameSlot = slots?.current;
    return true;
  };
}
