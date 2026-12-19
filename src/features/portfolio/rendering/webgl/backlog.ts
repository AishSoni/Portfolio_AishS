// Sample whether a submitted frame is still on the GPU at the next render
// opportunity. This is a load signal, not a measurement of presentation time.
export function createGpuBacklogProbe(gl: WebGL2RenderingContext) {
  let fence: WebGLSync | null = null;
  let frames = 0;
  let supported = true;

  function reset() {
    if (fence) gl.deleteSync(fence);
    fence = null;
    frames = 0;
  }

  return {
    reset,
    poll() {
      if (!fence) return false;
      // Zero timeout: do not wait for outstanding GPU work.
      const status = gl.clientWaitSync(fence, 0, 0);
      gl.deleteSync(fence);
      fence = null;
      if (status === gl.WAIT_FAILED) supported = false;
      return status === gl.TIMEOUT_EXPIRED;
    },
    mark() {
      // The browser flushes rendering commands after the animation callback.
      if (!supported || ++frames % 8 !== 0) return;
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) supported = false;
    },
  };
}
