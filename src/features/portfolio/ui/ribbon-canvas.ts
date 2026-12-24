import { ribbonFieldEnd, ribbonLayout, ribbonSegmentsAt, ribbonSpan, ribbonTopSpread, ribbonXAtY } from "./portfolio-ribbons";

export interface RibbonCanvasSize {
  width: number;
  height: number;
  pixelRatio: number;
  shoulder: number;
  colors: string[];
}

export type RibbonCanvasMessage =
  | { type: "start"; canvas: OffscreenCanvas; size: RibbonCanvasSize; epoch: number }
  | { type: "resize"; size: RibbonCanvasSize }
  | { type: "close"; at: number };

export function animateRibbonCanvas(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  size: RibbonCanvasSize,
  epoch: number,
  onFinished: () => void,
) {
  let layout = ribbonLayout(size.width, size.height);
  let topSpread = ribbonTopSpread(size.width, size.height);
  let closingAt: number | undefined;
  let frame = 0;

  function resize(next: RibbonCanvasSize) {
    const { width, height, pixelRatio } = next;
    const { canvas } = context;
    // Keep the same viewport coordinates while rasterizing only the fan's bounds.
    const span = ribbonSpan(width, height);
    const backingWidth = Math.round(width * span * pixelRatio);
    const backingHeight = Math.round(height * pixelRatio);
    if (canvas.width !== backingWidth) canvas.width = backingWidth;
    if (canvas.height !== backingHeight) canvas.height = backingHeight;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, -(width * (1 - span) / 2) * pixelRatio, 0);
    if (size.width !== width || size.height !== height) {
      layout = ribbonLayout(width, height);
      topSpread = ribbonTopSpread(width, height);
    }
    size = next;
  }

  function tick(now: number) {
    const { width, height, shoulder, colors } = size;
    const time = Math.max(0, (now - epoch) / 1000);
    context.clearRect(0, 0, width, height);
    if (closingAt !== undefined && time >= ribbonFieldEnd(closingAt) - 1e-6) {
      onFinished();
      return;
    }
    for (const segment of ribbonSegmentsAt(time, closingAt)) {
      const band = layout[segment.band];
      const color = colors[segment.band];
      if (!band || !color) continue;
      const length = segment.tail - segment.head;
      const steps = Math.max(10, Math.min(64, Math.ceil(length * 58)));
      context.beginPath();
      for (let step = 0; step <= steps; step++) {
        const y = segment.head + length * (step / steps);
        const x = ribbonXAtY(band.left, y, shoulder, topSpread) * width;
        if (step === 0) context.moveTo(x, y * height);
        else context.lineTo(x, y * height);
      }
      for (let step = steps; step >= 0; step--) {
        const y = segment.head + length * (step / steps);
        context.lineTo(ribbonXAtY(band.right, y, shoulder, topSpread) * width, y * height);
      }
      context.closePath();
      context.fillStyle = color;
      context.fill();
    }
    frame = requestAnimationFrame(tick);
  }

  resize(size);
  frame = requestAnimationFrame(tick);
  return {
    resize,
    close(at: number) { closingAt = at; },
    dispose() { cancelAnimationFrame(frame); },
  };
}
