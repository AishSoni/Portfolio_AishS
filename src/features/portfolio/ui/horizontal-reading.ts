const settleDelay = 360;
const settleDuration = 520;
const wheelPause = 160;
const touchSlop = 8;
const dominant = (x: number, y: number) => Math.abs(x) >= Math.abs(y) ? x : y;
const interactive = "a, button, input, select, textarea, video, audio, [contenteditable]";

/** Keeps real horizontal scrolling for reading, with a reversible pull beyond the last column. */
export function connectHorizontalReading(
  viewport: HTMLElement, sheet: HTMLElement, dialog: HTMLDialogElement, exit: () => void,
) {
  let pull = 0;
  let leaving = false;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  let settleFrame = 0;
  let wheelTime = -Infinity;
  let wheelReachedEnd = false;
  let touch: { id: number; x: number; y: number; axis?: "x" | "y" } | undefined;
  const end = () => Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  const atEnd = () => end() - viewport.scrollLeft < 1;
  const edgeTravel = () => Math.min(340, Math.max(220, viewport.clientWidth * .65));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function updateScroll() {
    const max = end();
    sheet.dataset.readingEdge = atEnd() ? "end" : viewport.scrollLeft < 1 ? "start" : "reading";
    sheet.style.setProperty("--reading-progress", String(max ? Math.min(1, viewport.scrollLeft / max) : 1));
  }

  function paintPull(distance: number) {
    pull = distance;
    const progress = Math.min(1, pull / edgeTravel());
    sheet.style.setProperty("--reading-pull", String(Math.sin(progress * Math.PI / 2)));
  }

  function stopSettling() {
    clearTimeout(settleTimer);
    cancelAnimationFrame(settleFrame);
  }

  function settle() {
    stopSettling();
    if (leaving || !pull) return;
    if (reducedMotion.matches) {
      paintPull(0);
      return;
    }
    const distance = pull;
    const start = performance.now();
    function restore(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / settleDuration));
      paintPull(distance * (1 - t * t * (3 - 2 * t)));
      if (t < 1) settleFrame = requestAnimationFrame(restore);
    }
    settleFrame = requestAnimationFrame(restore);
  }

  function scheduleSettle(delay = settleDelay) {
    if (!leaving && pull) settleTimer = setTimeout(settle, delay);
  }

  function move(delta: number, allowPull = true) {
    if (!delta || leaving || dialog.inert) return;
    stopSettling();

    if (delta < 0 && pull > 0) {
      const rewind = Math.min(pull, -delta);
      paintPull(pull - rewind);
      delta += rewind;
    }
    if (delta > 0 && atEnd()) {
      if (!allowPull) return;
      const limit = edgeTravel();
      paintPull(Math.min(limit, pull + delta));
      if (pull === limit) {
        leaving = true;
        exit();
      }
    } else {
      viewport.scrollLeft = Math.min(end(), Math.max(0, viewport.scrollLeft + delta));
    }
    updateScroll();
  }

  function onWheel(event: WheelEvent) {
    if (event.ctrlKey || event.defaultPrevented || dialog.inert) return;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    const delta = dominant(event.deltaX, event.deltaY) * scale;
    if (!delta) return;
    event.preventDefault();
    if (event.timeStamp - wheelTime > wheelPause) wheelReachedEnd = false;
    wheelTime = event.timeStamp;
    const wasAtEnd = atEnd();
    // A fling that reaches the edge can finish reading before a fresh gesture exits.
    move(delta, !wheelReachedEnd);
    if (delta > 0 && !wasAtEnd && atEnd()) wheelReachedEnd = true;
    scheduleSettle();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || dialog.inert ||
        (event.target instanceof Element && event.target.closest(interactive))) return;
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (leaving) return;
      stopSettling();
      paintPull(0);
      viewport.scrollLeft = event.key === "Home" ? 0 : end();
      updateScroll();
      return;
    }
    const spread = Math.max(80, viewport.clientWidth * .82);
    const offset: Record<string, number> = {
      ArrowRight: 64, ArrowDown: 64, ArrowLeft: -64, ArrowUp: -64,
      PageDown: spread, PageUp: -spread, " ": event.shiftKey ? -spread : spread,
    };
    const delta = offset[event.key];
    if (!delta) return;
    event.preventDefault();
    move(delta, !event.repeat || pull > 0);
    scheduleSettle(480);
  }

  function onPointerDown(event: PointerEvent) {
    if (event.pointerType !== "touch" || !event.isPrimary || leaving ||
        (event.target instanceof Element && event.target.closest("video, audio, input, select, textarea"))) return;
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stopSettling();
  }

  function onPointerMove(event: PointerEvent) {
    if (touch?.id !== event.pointerId) return;
    const x = touch.x - event.clientX;
    const y = touch.y - event.clientY;
    if (!touch.axis) {
      if (Math.max(Math.abs(x), Math.abs(y)) < touchSlop) return;
      touch.axis = Math.abs(x) >= Math.abs(y) ? "x" : "y";
      viewport.setPointerCapture(event.pointerId);
    }
    touch.x = event.clientX;
    touch.y = event.clientY;
    move(touch.axis === "x" ? x : y);
  }

  function onPointerEnd(event: PointerEvent) {
    if (touch?.id !== event.pointerId) return;
    touch = undefined;
    scheduleSettle();
  }

  let connected = true;
  const size = new ResizeObserver(updateScroll);
  size.observe(viewport);
  void document.fonts.ready.then(() => { if (connected) updateScroll(); });
  updateScroll();
  dialog.addEventListener("wheel", onWheel, { passive: false });
  dialog.addEventListener("keydown", onKeyDown);
  viewport.addEventListener("scroll", updateScroll, { passive: true });
  viewport.addEventListener("load", updateScroll, true);
  viewport.addEventListener("pointerdown", onPointerDown);
  viewport.addEventListener("pointermove", onPointerMove);
  viewport.addEventListener("pointerup", onPointerEnd);
  viewport.addEventListener("pointercancel", onPointerEnd);
  viewport.addEventListener("lostpointercapture", onPointerEnd);
  return () => {
    connected = false;
    stopSettling();
    size.disconnect();
    dialog.removeEventListener("wheel", onWheel);
    dialog.removeEventListener("keydown", onKeyDown);
    viewport.removeEventListener("scroll", updateScroll);
    viewport.removeEventListener("load", updateScroll, true);
    viewport.removeEventListener("pointerdown", onPointerDown);
    viewport.removeEventListener("pointermove", onPointerMove);
    viewport.removeEventListener("pointerup", onPointerEnd);
    viewport.removeEventListener("pointercancel", onPointerEnd);
    viewport.removeEventListener("lostpointercapture", onPointerEnd);
  };
}
