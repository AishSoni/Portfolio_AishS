import type { FpsLock } from "../render-presets";

export function createFrameLoop(
  getCap: () => FpsLock,
  render: (now: number, elapsedMs: number) => void,
) {
  let handle: number | undefined;
  let running = false;
  let previous: number | undefined;
  let deadline = 0;
  let cap = 0;

  function tick(now: number) {
    handle = undefined;
    if (!running) return;
    const chosen = getCap();
    const period = 1000 / chosen;
    if (chosen !== cap) {
      deadline = previous === undefined ? now : previous + period;
      cap = chosen;
    }
    // Allow small display-clock jitter without dropping every second 60 Hz tick.
    if (now + 0.5 >= deadline) {
      const elapsed = previous === undefined ? 0 : now - previous;
      previous = now;
      deadline += (1 + Math.max(0, Math.floor((now - deadline) / period))) * period;
      render(now, elapsed);
    }
    if (running && handle === undefined) handle = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      handle = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (handle !== undefined) cancelAnimationFrame(handle);
      handle = previous = undefined;
      deadline = cap = 0;
    },
  };
}
