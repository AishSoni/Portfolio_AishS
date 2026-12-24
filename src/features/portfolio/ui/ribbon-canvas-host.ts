import { ribbonSpan } from "./portfolio-ribbons";
import { animateRibbonCanvas, type RibbonCanvasMessage, type RibbonCanvasSize } from "./ribbon-canvas";

export function startRibbonCanvas(
  host: HTMLElement,
  size: RibbonCanvasSize,
  epoch: number,
  onFinished: () => void,
) {
  let canvas = document.createElement("canvas");
  host.append(canvas);
  let worker: Worker | undefined;
  let animation: ReturnType<typeof animateRibbonCanvas> | undefined;
  let closingAt: number | undefined;

  function fitCanvas() {
    canvas.style.inlineSize = `${ribbonSpan(size.width, size.height) * 100}%`;
  }
  fitCanvas();

  function startFallback() {
    if (worker) {
      worker.terminate();
      worker = undefined;
      // A transferred canvas cannot be reused on the main thread.
      const replacement = document.createElement("canvas");
      canvas.replaceWith(replacement);
      canvas = replacement;
      fitCanvas();
    }
    const context = canvas.getContext("2d");
    if (!context) return;
    animation = animateRibbonCanvas(context, size, epoch, onFinished);
    if (closingAt !== undefined) animation.close(closingAt);
  }

  if (typeof Worker === "function" && typeof canvas.transferControlToOffscreen === "function") {
    try {
      worker = new Worker(new URL("./ribbon-canvas.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = onFinished;
      worker.onerror = (event) => {
        event.preventDefault();
        startFallback();
      };
      worker.onmessageerror = startFallback;
      const offscreen = canvas.transferControlToOffscreen();
      worker.postMessage({
        type: "start", canvas: offscreen, size, epoch: performance.timeOrigin + epoch,
      } satisfies RibbonCanvasMessage, [offscreen]);
    } catch {
      startFallback();
    }
  } else {
    startFallback();
  }

  return {
    resize(next: RibbonCanvasSize) {
      size = next;
      fitCanvas();
      worker?.postMessage({ type: "resize", size } satisfies RibbonCanvasMessage);
      animation?.resize(size);
    },
    close(at: number) {
      closingAt = at;
      worker?.postMessage({ type: "close", at } satisfies RibbonCanvasMessage);
      animation?.close(at);
    },
    dispose() {
      worker?.terminate();
      animation?.dispose();
      canvas.remove();
    },
  };
}
