import { Timer } from "three";
import type { FpsLock } from "../render-presets";
import { createFramePacer } from "./frame-pacer";

export function createFrameLoop(
  getCap: () => FpsLock,
  render: (now: number, elapsedMs: number) => void,
) {
  // Prefer THREE.Timer over deprecated THREE.Clock: update once per rendered frame
  // and share its delta between the rail and metrics, including FPS-cap skips.
  let timer: Timer;
  let shouldRender: ReturnType<typeof createFramePacer>;
  let handle: number | undefined;
  let running = false;
  let firstFrame = true;

  function tick(now: number) {
    handle = undefined;
    if (!running) return;
    if (shouldRender(now, getCap())) {
      timer.update(now);
      const elapsed = firstFrame ? 0 : timer.getDelta() * 1000;
      firstFrame = false;
      render(now, elapsed);
    }
    if (running && handle === undefined) handle = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      timer = new Timer();
      shouldRender = createFramePacer();
      firstFrame = true;
      handle = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (handle !== undefined) cancelAnimationFrame(handle);
      handle = undefined;
    },
  };
}
