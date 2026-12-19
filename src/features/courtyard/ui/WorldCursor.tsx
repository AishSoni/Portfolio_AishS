import { useLayoutEffect, type RefObject } from "react";
import type { StopId } from "../rail/rail";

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

    surface.addEventListener("pointermove", update);
    surface.addEventListener("pointerdown", update);
    window.addEventListener("pointerup", releaseOutside);
    surface.addEventListener("pointerup", update);
    surface.addEventListener("pointerleave", clear);
    surface.addEventListener("pointercancel", clear);
    window.addEventListener("blur", clear);
    hover.addEventListener("change", clear);
    return () => {
      clear();
      surface.removeEventListener("pointermove", update);
      surface.removeEventListener("pointerdown", update);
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
