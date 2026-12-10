declare module "*.glsl" {
  const source: string;
  export default source;
}

declare module "spectorjs" {
  export class Spector {
    displayUI(): void;
    captureNextFrame(canvas: HTMLCanvasElement, quickCapture?: boolean): void;
  }
}
