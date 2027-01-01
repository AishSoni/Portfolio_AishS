import type { RailController, ScrollSpeedZone } from "./controller";
import { reducedMotionQuery, reducedTouchThresholdPixels, wheelLinePixels } from "./rail-constants";
import type { KioskInteraction } from "../sections/kiosk/kiosk-interaction";
import type { ProjectConsole } from "../sections/selected-work/project-console";

export function connectRailInput(
  world: HTMLElement, rail: RailController, canTravel: () => boolean, getSpeed: () => number,
  getKiosk: () => KioskInteraction | undefined = () => undefined,
  railLocked: () => boolean = () => false,
  getSpeedZone: () => ScrollSpeedZone | undefined = () => undefined,
  getWorkbench: () => ProjectConsole | undefined = () => undefined,
) {
  const reduced = matchMedia(reducedMotionQuery);
  const tapSlop = 9;
  let pointer: { id: number; owner: "kiosk" | "workbench" | "rail" | "discard"; x: number; y: number } | undefined;
  let reducedDelta = 0;

  function wheel(event: WheelEvent) {
    if (!canTravel() || event.ctrlKey) return;
    event.preventDefault();
    if (railLocked() || pointer?.owner === "kiosk") return;
    const multiplier = event.deltaMode === 1 ? wheelLinePixels : event.deltaMode === 2 ? world.clientHeight : 1;
    rail.scroll(event.deltaY * multiplier, reduced.matches, performance.now(), getSpeed(), getSpeedZone());
  }

  function start(event: PointerEvent) {
    if (pointer || !event.isPrimary || event.button !== 0 || !canTravel()) return;
    const kiosk = getKiosk();
    const claimed = kiosk?.down(event);
    const workbench = !claimed && getWorkbench();
    const tap = workbench && workbench.enabled();
    if (!claimed && !tap && event.pointerType !== "touch") return;
    if (claimed) rail.clearInput();
    if (tap) workbench.down(event);
    reducedDelta = 0;
    const owner = claimed ? "kiosk" : tap ? "workbench" : railLocked() ? "discard" : "rail";
    pointer = { id: event.pointerId, owner, x: event.clientX, y: event.clientY };
    world.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary || !canTravel()) return;
    if (!pointer || pointer.owner === "kiosk") {
      if ((!pointer && event.pointerType !== "touch") || pointer?.id === event.pointerId) getKiosk()?.move(event);
      if (!pointer && event.pointerType !== "touch") getWorkbench()?.move(event);
      return;
    }
    if (pointer.id !== event.pointerId) return;
    if (pointer.owner === "workbench") {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) <= tapSlop) return;
      getWorkbench()?.cancel();
      pointer.owner = event.pointerType === "touch" ? "rail" : "discard";
    }
    if (pointer.owner !== "rail" || railLocked()) return;
    const delta = pointer.y - event.clientY;
    pointer.y = event.clientY;
    if (reduced.matches) {
      reducedDelta += delta;
      if (Math.abs(reducedDelta) < reducedTouchThresholdPixels) return;
      rail.scroll(reducedDelta, true, performance.now(), getSpeed());
      discardRailGesture();
    } else {
      rail.scroll(delta, false, performance.now(), getSpeed(), getSpeedZone());
    }
  }

  function reset() {
    getKiosk()?.reset();
    getWorkbench()?.cancel();
    release();
  }

  function release() {
    const id = pointer?.id;
    pointer = undefined;
    reducedDelta = 0;
    if (id !== undefined && world.hasPointerCapture(id)) world.releasePointerCapture(id);
  }

  function end(event: PointerEvent) {
    if (pointer?.id !== event.pointerId) return;
    if (pointer.owner === "kiosk") {
      if (event.type === "pointerup" && canTravel()) getKiosk()?.up(event);
      else getKiosk()?.cancel();
    } else if (pointer.owner === "workbench") {
      if (event.type === "pointerup" && canTravel() &&
        Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) <= tapSlop) getWorkbench()?.up(event);
      else getWorkbench()?.cancel();
    }
    release();
  }

  function discardRailGesture() {
    if (pointer?.owner === "rail") pointer.owner = "discard";
  }

  function leave() { getKiosk()?.leave(); getWorkbench()?.leave(); }

  function blur() {
    reset();
    rail.clearInput();
  }

  world.addEventListener("wheel", wheel, { passive: false });
  world.addEventListener("pointerdown", start, true);
  world.addEventListener("pointermove", move, true);
  world.addEventListener("pointerup", end, true);
  world.addEventListener("pointercancel", end, true);
  world.addEventListener("lostpointercapture", end, true);
  world.addEventListener("pointerleave", leave);
  window.addEventListener("blur", blur);
  return {
    reset, discardRailGesture,
    resetKiosk() {
      getKiosk()?.reset();
      if (pointer?.owner === "kiosk") release();
    },
    reducedMotion: () => reduced.matches,
    dispose() {
      reset();
      world.removeEventListener("wheel", wheel);
      world.removeEventListener("pointerdown", start, true);
      world.removeEventListener("pointermove", move, true);
      world.removeEventListener("pointerup", end, true);
      world.removeEventListener("pointercancel", end, true);
      world.removeEventListener("lostpointercapture", end, true);
      world.removeEventListener("pointerleave", leave);
      window.removeEventListener("blur", blur);
    },
  };
}
