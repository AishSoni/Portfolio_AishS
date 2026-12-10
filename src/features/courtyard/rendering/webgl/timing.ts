import type { Scene } from "three";
import { gpuPendingQueryLimit, gpuSampleEveryFrames } from "../../dev/performance-constants";
import type { MeasurePass, PassName } from "../pipeline";

interface TimerExtension {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export function createGpuTiming(gl: WebGL2RenderingContext) {
  const extension = gl.getExtension("EXT_disjoint_timer_query_webgl2") as TimerExtension | null;
  const values: Partial<Record<PassName, number>> = {};
  const pending: { name: PassName; query: WebGLQuery }[] = [];
  let sample = false;
  let frame = 0;

  function deletePending() {
    for (const { query } of pending) gl.deleteQuery(query);
    pending.length = 0;
  }

  function drawWithoutPerf(scene: Scene, draw: () => void) {
    // Override the profiler's scene hooks to avoid nesting elapsed queries.
    const before = Object.getOwnPropertyDescriptor(scene, "onBeforeRender");
    const after = Object.getOwnPropertyDescriptor(scene, "onAfterRender");
    Object.defineProperties(scene, {
      onBeforeRender: { value: () => {}, configurable: true },
      onAfterRender: { value: () => {}, configurable: true },
    });
    try {
      draw();
    } finally {
      if (before) Object.defineProperty(scene, "onBeforeRender", before);
      else Reflect.deleteProperty(scene, "onBeforeRender");
      if (after) Object.defineProperty(scene, "onAfterRender", after);
      else Reflect.deleteProperty(scene, "onAfterRender");
    }
  }

  const measure: MeasurePass = (name, scene, draw) => {
    if (!sample || !extension) {
      draw();
      return;
    }
    const query = gl.createQuery();
    if (!query) {
      draw();
      return;
    }
    gl.beginQuery(extension.TIME_ELAPSED_EXT, query);
    try {
      if (name === "World") drawWithoutPerf(scene, draw);
      else draw();
    } finally {
      gl.endQuery(extension.TIME_ELAPSED_EXT);
      pending.push({ name, query });
    }
  };

  return {
    measure,
    available: !!extension,
    values,
    nextFrame() {
      if (!extension) return;
      if (gl.getParameter(extension.GPU_DISJOINT_EXT)) {
        deletePending();
        for (const key of Object.keys(values) as PassName[]) delete values[key];
      }
      while (pending.length && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const { name, query } = pending.shift()!;
        values[name] = Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6;
        gl.deleteQuery(query);
      }
      sample = ++frame % gpuSampleEveryFrames === 0 && pending.length < gpuPendingQueryLimit;
    },
    dispose: deletePending,
  };
}
