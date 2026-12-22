import { EXRLoader } from "three/addons/loaders/EXRLoader.js";

const loader = new EXRLoader();

function decode(buffer: ArrayBuffer) {
  const { data, width, height, format, type, colorSpace, minFilter, magFilter } = loader.parse(buffer);
  if (!data || !width || !height) throw new Error("Missing EXR pixel data.");
  return { data, width, height, format, type, colorSpace, minFilter, magFilter };
}

export type LightmapDecodeResult = { id: number } & (
  { pixels: ReturnType<typeof decode> } | { error: string }
);

self.onmessage = ({ data: { id, buffer } }: MessageEvent<{ id: number; buffer: ArrayBuffer }>) => {
  try {
    const pixels = decode(buffer);
    self.postMessage({ id, pixels } satisfies LightmapDecodeResult, { transfer: [pixels.data.buffer] });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies LightmapDecodeResult);
  }
};
