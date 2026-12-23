import { useLayoutEffect, type RefObject } from "react";
import type { StopId } from "../rail/rail";
import { reducedMotionQuery } from "../rail/rail-constants";
import { spawnCursorBurst } from "./cursor-burst";

export type CursorTarget = "object" | "device" | "device-action" | null;

export default function WorldCursor({ world, active, section, readTarget, custom = true }: {
  world: RefObject<HTMLDivElement | null>;
  active: boolean;
  section: StopId;
  readTarget: () => CursorTarget;
  custom?: boolean;
}) {
  useLayoutEffect(() => {
    const surface = world.current;
    if (!surface || !active) return;
    const hover = matchMedia("(any-hover: hover)");
    const reducedMotion = matchMedia(reducedMotionQuery);

    function clear() {
      if (!surface) return;
      delete surface.dataset.cursorPointer;
      delete surface.dataset.cursorTarget;
      delete surface.dataset.cursorPressed;
    }

    function update(event: PointerEvent) {
      if (!surface || !hover.matches || event.pointerType === "touch") {
        clear();
        return;
      }
      const target = readTarget();
      surface.dataset.cursorPointer = custom ? "custom" : "native";
      surface.dataset.cursorTarget = target ?? "terrain";
      surface.dataset.cursorPressed = String(event.buttons !== 0);
    }

    function releaseOutside(event: PointerEvent) {
      if (!event.composedPath().includes(surface!)) clear();
    }

    function press(event: PointerEvent) {
      update(event);
      const target = event.target;
      if (!hover.matches || reducedMotion.matches || event.button !== 0 || event.isPrimary === false ||
        event.pointerType === "touch" || surface?.dataset.cursorTarget !== "object" ||
        !(target instanceof HTMLCanvasElement)) return;
      spawnCursorBurst(event.clientX, event.clientY);
    }

    surface.addEventListener("pointermove", update);
    surface.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", releaseOutside);
    surface.addEventListener("pointerup", update);
    surface.addEventListener("pointerleave", clear);
    surface.addEventListener("pointercancel", clear);
    window.addEventListener("blur", clear);
    hover.addEventListener("change", clear);
    return () => {
      clear();
      surface.removeEventListener("pointermove", update);
      surface.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", releaseOutside);
      surface.removeEventListener("pointerup", update);
      surface.removeEventListener("pointerleave", clear);
      surface.removeEventListener("pointercancel", clear);
      window.removeEventListener("blur", clear);
      hover.removeEventListener("change", clear);
    };
  }, [active, custom, readTarget, section, world]);
  return null;
}
