import { animateRibbonCanvas, type RibbonCanvasMessage } from "./ribbon-canvas";

let animation: ReturnType<typeof animateRibbonCanvas> | undefined;

self.onmessage = ({ data }: MessageEvent<RibbonCanvasMessage>) => {
  if (data.type === "start") {
    const context = data.canvas.getContext("2d");
    if (!context || typeof requestAnimationFrame !== "function") {
      throw new Error("Worker canvas animation is unavailable.");
    }
    // Animation frame timestamps are relative to the worker's own time origin.
    animation = animateRibbonCanvas(context, data.size, data.epoch - performance.timeOrigin, () => {
      self.postMessage("finished", { transfer: [] });
    });
  } else if (data.type === "resize") {
    animation?.resize(data.size);
  } else {
    animation?.close(data.at);
  }
};
