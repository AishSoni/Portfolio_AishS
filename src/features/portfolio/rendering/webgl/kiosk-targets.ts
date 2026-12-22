import {
  HalfFloatType, LinearFilter, UnsignedByteType, WebGLRenderTarget, type WebGLRenderer,
} from "three";
import { orientKioskTexture } from "../../scene/kiosk-bindings";

export const kioskDisplayWidth = 896;
export const kioskDisplayHeight = 432;

export function withKioskTargets<T>(gl: WebGLRenderer, draw: () => T): T {
  const target = gl.getRenderTarget();
  const face = gl.getActiveCubeFace();
  const level = gl.getActiveMipmapLevel();
  const autoClear = gl.autoClear;
  gl.autoClear = false;
  try {
    return draw();
  } finally {
    gl.setRenderTarget(target, face, level);
    gl.autoClear = autoClear;
  }
}

export function createKioskTargets(gl: WebGLRenderer) {
  const context = gl.getContext();
  function target(width: number, height: number, type: typeof UnsignedByteType | typeof HalfFloatType = UnsignedByteType) {
    return new WebGLRenderTarget(width, height, {
      type, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false,
    });
  }
  function complete(renderTarget: WebGLRenderTarget) {
    gl.setRenderTarget(renderTarget);
    return context.checkFramebufferStatus(context.FRAMEBUFFER) === context.FRAMEBUFFER_COMPLETE;
  }

  return withKioskTargets(gl, () => {
    for (const type of [HalfFloatType, UnsignedByteType] as const) {
      if (type === HalfFloatType &&
        !gl.extensions.has("EXT_color_buffer_float") && !gl.extensions.has("EXT_color_buffer_half_float")) continue;
      const read = target(320, 154, type);
      const write = target(320, 154, type);
      const display = target(kioskDisplayWidth, kioskDisplayHeight);
      const dispose = () => { read.dispose(); write.dispose(); display.dispose(); };
      try {
        if ([read, write, display].every(complete) && context.getError() === context.NO_ERROR) {
          orientKioskTexture(display.texture);
          return { read, write, display, byte: type === UnsignedByteType, dispose };
        }
      } catch (error) {
        dispose();
        if (type === UnsignedByteType || context.isContextLost()) throw error;
      }
      dispose();
      // A rejected candidate may leave an error; validate the fallback independently.
      context.getError();
    }
    throw new Error("No complete kiosk render target format.");
  });
}
