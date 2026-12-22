import { DataTexture } from "three";
import type { LightmapDecodeResult } from "./decode-lightmap.worker";

export function createLightmapDecoder() {
  const worker = new Worker(new URL("./decode-lightmap.worker.ts", import.meta.url), { type: "module" });
  const pending = new Map<number, { resolve: (texture: DataTexture) => void; reject: (error: Error) => void }>();
  let nextId = 0;
  let failure: Error | undefined;

  function fail(error: Error) {
    failure = error;
    worker.terminate();
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  }

  worker.onerror = (event) => fail(new Error(event.message || "The lightmap decoder could not start."));
  worker.onmessageerror = () => fail(new Error("Could not read the decoded lightmap."));
  worker.onmessage = ({ data }: MessageEvent<LightmapDecodeResult>) => {
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id);
    if ("error" in data) {
      request.reject(new Error(data.error));
      return;
    }
    const { pixels } = data;
    const texture = new DataTexture(pixels.data, pixels.width, pixels.height, pixels.format, pixels.type,
      undefined, undefined, undefined, pixels.magFilter, pixels.minFilter, undefined, pixels.colorSpace);
    texture.needsUpdate = true;
    request.resolve(texture);
  };

  return {
    decode(buffer: ArrayBuffer) {
      return new Promise<DataTexture>((resolve, reject) => {
        if (failure) {
          reject(failure);
          return;
        }
        const id = nextId++;
        worker.postMessage({ id, buffer }, [buffer]);
        pending.set(id, { resolve, reject });
      });
    },
    dispose: () => worker.terminate(),
  };
}
