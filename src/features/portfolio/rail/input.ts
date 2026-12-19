import type { RailController } from "./controller";
import { reducedMotionQuery, reducedTouchThresholdPixels, wheelLinePixels } from "./rail-constants";

export function connectRailInput(
  world: HTMLElement, rail: RailController, canTravel: () => boolean, getSpeed: () => number,
) {
  const reduced = matchMedia(reducedMotionQuery);
  let touch: { id: number; y: number } | undefined;

  function wheel(event: WheelEvent) {
    if (!canTravel() || event.ctrlKey) return;
    event.preventDefault();
    const multiplier = event.deltaMode === 1 ? wheelLinePixels : event.deltaMode === 2 ? world.clientHeight : 1;
    rail.scroll(event.deltaY * multiplier, reduced.matches, performance.now(), getSpeed());
  }

  function start(event: PointerEvent) {
    if (event.pointerType !== "touch" || !event.isPrimary || !canTravel()) return;
    reducedDelta = 0;
    touch = { id: event.pointerId, y: event.clientY };
    world.setPointerCapture(event.pointerId);
  }

  let reducedDelta = 0;
  function move(event: PointerEvent) {
    if (touch?.id !== event.pointerId) return;
    const delta = touch.y - event.clientY;
    touch.y = event.clientY;
    if (!canTravel()) return;
    if (reduced.matches) {
      reducedDelta += delta;
      if (Math.abs(reducedDelta) < reducedTouchThresholdPixels) return;
      rail.scroll(reducedDelta, true, performance.now(), getSpeed());
      reset();
    } else {
      rail.scroll(delta, false, performance.now(), getSpeed());
    }
  }

  function reset() {
    const pointer = touch?.id;
    touch = undefined;
    reducedDelta = 0;
    if (pointer !== undefined && world.hasPointerCapture(pointer)) world.releasePointerCapture(pointer);
  }

  function end(event: PointerEvent) {
    if (touch?.id === event.pointerId) reset();
  }

  world.addEventListener("wheel", wheel, { passive: false });
  world.addEventListener("pointerdown", start);
  world.addEventListener("pointermove", move);
  world.addEventListener("pointerup", end);
  world.addEventListener("pointercancel", end);
  world.addEventListener("lostpointercapture", end);
  return {
    reset,
    dispose() {
      reset();
      world.removeEventListener("wheel", wheel);
      world.removeEventListener("pointerdown", start);
      world.removeEventListener("pointermove", move);
      world.removeEventListener("pointerup", end);
      world.removeEventListener("pointercancel", end);
      world.removeEventListener("lostpointercapture", end);
    },
  };
}
