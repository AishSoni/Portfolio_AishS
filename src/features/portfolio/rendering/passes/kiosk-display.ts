import {
  BufferGeometry, Camera, CanvasTexture, Float32BufferAttribute, Mesh, Scene, SRGBColorSpace, Vector2, Vector3,
  type Texture, type WebGLRenderer,
} from "three";
import palette from "../../../../palettes/in-world.json";
import type { KioskEffect } from "../../kiosk-presets";
import type { KioskCopy } from "../../portfolio-copy";
import type { KioskBindings } from "../../scene/kiosk-bindings";
import { kioskSegmentLimit, kioskShaders } from "../shaders/kiosk-display";
import { createKioskTargets, kioskDisplayHeight, kioskDisplayWidth, withKioskTargets } from "../webgl/kiosk-targets";

const wakeLifetime = 1.5;
const strokeGapMs = 140;
const byteTrailStep = 1 / 60;
const displayAspect = kioskDisplayWidth / kioskDisplayHeight;
const portraitBase = -0.035;
const portraitScale = 1.16;
const headingFont = 'bold 53px "Atkinson Hyperlegible"';
const bodyFont = '29px "Atkinson Hyperlegible"';

function copyTexture(copy: KioskCopy) {
  const canvas = document.createElement("canvas");
  canvas.width = kioskDisplayWidth;
  canvas.height = kioskDisplayHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not compose the kiosk text.");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  function draw() {
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.fillStyle = palette["display-text"];
    ctx!.font = `${headingFont}, sans-serif`;
    ctx!.fillText(copy.greeting, 494, 178, 350);
    ctx!.font = `${bodyFont}, sans-serif`;
    let line = "";
    let y = 226;
    for (const word of copy.introduction.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx!.measureText(next).width > 315) {
        ctx!.fillText(line, 495, y, 315);
        line = word;
        y += 35;
      } else {
        line = next;
      }
    }
    ctx!.fillText(line, 495, y, 315);
    texture.needsUpdate = true;
  }
  draw();
  return { texture, draw };
}

export function createKioskDisplay(gl: WebGLRenderer, bindings: KioskBindings,
  portraits: { natural: Texture; solarpunk: Texture }, copy: KioskCopy, initialEffect: KioskEffect,
) {
  const text = copyTexture(copy);
  let targets: ReturnType<typeof createKioskTargets>;
  try {
    targets = createKioskTargets(gl);
  } catch (error) {
    text.texture.dispose();
    throw error;
  }
  let { read, write } = targets;
  let effect = initialEffect;
  const shaders = kioskShaders(portraits.natural, portraits.solarpunk, text.texture, targets.display.texture,
    read.width, read.height, targets.byte, effect);
  const { trailUniforms: trail, displayUniforms: display } = shaders;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new Mesh(geometry, shaders.trailMaterial);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);
  const camera = new Camera();

  const { width, height } = portraits.natural.image as HTMLImageElement;
  const portraitWidth = Math.min(0.45, portraitScale * width / height / displayAspect);
  const portraitHeight = portraitWidth * displayAspect * height / width;
  const previous = new Vector2();
  let previousTime = -Infinity;
  let count = 0;
  let remaining = 0;
  let byteTrailElapsed = 0;
  let resetPending = true;
  let dirty = true;
  const response = new Vector3();
  let disposed = false;
  void Promise.all([document.fonts.load(headingFont, copy.greeting), document.fonts.load(bodyFont, copy.introduction)])
    .then(() => {
      if (disposed) return;
      text.draw();
      dirty = true;
    }).catch(() => {}); // The first draw already has a local fallback.

  function trailPass(reset: boolean, elapsed: number) {
    quad.material = shaders.trailMaterial;
    trail.uTrail.value = read.texture;
    trail.uReset.value = reset;
    trail.uDelta.value = elapsed;
    trail.uCount.value = count;
    gl.setRenderTarget(write);
    gl.render(scene, camera);
    [read, write] = [write, read];
    count = 0;
  }

  function displayPass(copyMix: number) {
    quad.material = shaders.displayMaterial;
    display.uTrail.value = read.texture;
    display.uWake.value = Number(remaining > 0);
    display.uCopyMix.value = copyMix;
    display.uResponse.value.copy(response);
    const center = 0.5 - 0.22 * copyMix;
    display.uPortrait.value.set(center - portraitWidth / 2, portraitBase, portraitWidth, portraitHeight);
    gl.setRenderTarget(targets.display);
    gl.render(scene, camera);
    dirty = false;
  }

  return {
    warm(copyMix: number) {
      withKioskTargets(gl, () => {
        trailPass(true, 0);
        trail.uSegments.value[0].set(0.48, 0.5, 0.53, 0.5);
        trail.uMotion.value[0].set(0.5, 0, 0.03, 0);
        count = 1;
        trailPass(false, 1 / 60);
        remaining = wakeLifetime;
        displayPass(copyMix);
        trailPass(true, 0);
        remaining = 0;
        displayPass(copyMix);
      });
      resetPending = false;
      bindings.display.map = targets.display.texture;
      bindings.display.needsUpdate = true;
      bindings.screen.material = bindings.display;
    },
    sample(uv: Vector2, now: number, reach: number) {
      const elapsed = now - previousTime;
      if (elapsed >= 0 && elapsed < strokeGapMs) {
        const dx = (uv.x - previous.x) * displayAspect;
        const dy = uv.y - previous.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.00025) {
          const speed = Math.min(1, distance / Math.max(4, elapsed) * 92);
          const radius = (0.014 + 0.052 * speed) * (0.65 + 0.7 * reach) * effect.aoeRadius;
          if (count === kioskSegmentLimit) {
            // Keep the most recent segments, without joining separate strokes.
            for (let i = 1; i < count; i++) {
              trail.uSegments.value[i - 1].copy(trail.uSegments.value[i]);
              trail.uMotion.value[i - 1].copy(trail.uMotion.value[i]);
            }
            count--;
          }
          const segment = count++;
          trail.uSegments.value[segment].set(previous.x, previous.y, uv.x, uv.y);
          trail.uMotion.value[segment].set(dx / distance * speed, dy / distance * speed, radius, 0);
        }
      }
      previous.copy(uv);
      previousTime = now;
    },
    breakStroke() { previousTime = -Infinity; },
    pulse(key: number) {
      response.setComponent(key, 1);
    },
    reset() {
      previousTime = -Infinity;
      count = 0;
      byteTrailElapsed = 0;
      response.setScalar(0);
      if (remaining || display.uResponse.value.lengthSq()) {
        dirty = true;
        resetPending ||= remaining > 0;
      }
      remaining = 0;
    },
    render(elapsed: number, copyMix: number, next: KioskEffect) {
      if (effect !== next) {
        remaining *= next.persistence / effect.persistence;
        effect = next;
        shaders.setEffect(effect);
        dirty = true;
      }
      const wasLive = remaining > 0;
      remaining = count ? wakeLifetime * effect.persistence : Math.max(0, remaining - elapsed);
      const fade = elapsed * 2.4;
      response.set(Math.max(0, response.x - fade), Math.max(0, response.y - fade), Math.max(0, response.z - fade));
      if (!remaining && wasLive) {
        resetPending = true;
        byteTrailElapsed = 0;
      }
      if (remaining && targets.byte) byteTrailElapsed += elapsed;
      const trailDue = remaining > 0 && (!targets.byte || count > 0 || byteTrailElapsed >= byteTrailStep);
      if (!resetPending && !trailDue && !dirty && display.uCopyMix.value === copyMix &&
        display.uResponse.value.equals(response)) return;
      withKioskTargets(gl, () => {
        // A reset from leaving the stop runs before any samples from the next visit.
        if (resetPending) {
          const queued = count;
          trailPass(true, 0);
          count = queued;
          resetPending = false;
        }
        if (trailDue && targets.byte) {
          // Keep quantized decay on a fixed clock, even when the world renders faster.
          const steps = Math.floor(byteTrailElapsed / byteTrailStep);
          byteTrailElapsed -= steps * byteTrailStep;
          // Coalesce long stalls so catching up can't flood the frame with draws.
          const passes = Math.min(steps, 4);
          for (let pass = 0; pass < passes; pass++) {
            trailPass(false, byteTrailStep * (pass === 0 ? steps - passes + 1 : 1));
          }
          if (!steps) trailPass(false, 0); // Deposit fresh input without aging it.
        } else if (trailDue) {
          trailPass(false, elapsed);
        }
        displayPass(copyMix);
      });
    },
    dispose() {
      disposed = true;
      bindings.screen.material = bindings.standby;
      bindings.display.map = null;
      bindings.display.dispose();
      targets.dispose();
      text.texture.dispose();
      geometry.dispose();
      shaders.trailMaterial.dispose();
      shaders.displayMaterial.dispose();
    },
  };
}

export type KioskDisplay = ReturnType<typeof createKioskDisplay>;
