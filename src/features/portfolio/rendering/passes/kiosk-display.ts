import {
  BufferGeometry, Camera, CanvasTexture, Float32BufferAttribute, Mesh, Scene, SRGBColorSpace, Vector2,
  type Texture, type WebGLRenderer,
} from "three";
import palette from "../../../../palettes/in-world.json";
import type { KioskEffect } from "../../kiosk-presets";
import type { KioskBindings } from "../../scene/kiosk-bindings";
import type { WorldFx } from "../../scene/world-fx";
import type {
  KioskIntroductionFrame, KioskIntroductionPlayback,
} from "../../sections/kiosk/kiosk-introduction";
import { kioskBootState } from "../kiosk-boot";
import { kioskSegmentLimit, kioskShaders } from "../shaders/kiosk-display";
import { createKioskTargets, kioskDisplayHeight, kioskDisplayWidth, withKioskTargets } from "../webgl/kiosk-targets";

const wakeLifetime = 1.5;
const strokeGapMs = 140;
const byteTrailStep = 1 / 60;
const idleRasterInterval = 1 / 30;
const verticalHoldResponseSeconds = 0.22;
const sweepSeconds = 1.05;
const portraitSwapSeconds = 0.68;
const displayAspect = kioskDisplayWidth / kioskDisplayHeight;
const portraitBase = -0.035;
const portraitScale = 1.16;
const headingFont = 'bold 53px "Atkinson Hyperlegible"';
const bodyFont = '29px "Atkinson Hyperlegible"';
const bootStandby = kioskBootState(0);

function copyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = kioskDisplayWidth;
  canvas.height = kioskDisplayHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not compose the kiosk text.");
  const ctx = context;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let drawn: KioskIntroductionFrame | undefined;
  let layout: string | undefined;
  let lines: string[] = [];

  return {
    texture,
    invalidate() {
      drawn = undefined;
      layout = undefined;
    },
    draw(frame: KioskIntroductionFrame) {
      if (drawn === frame) return false;
      drawn = frame;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = palette["display-text"];
      ctx.font = `${headingFont}, sans-serif`;
      ctx.fillText(frame.greeting + (frame.cursor ? "|" : ""), 494, 178, 350);
      ctx.font = `${bodyFont}, sans-serif`;
      if (layout !== frame.fullIntroduction) {
        // Wrap the complete introduction so words don't jump lines during typing.
        layout = frame.fullIntroduction;
        lines = [];
        let line = "";
        for (const word of layout.split(" ")) {
          const next = line ? `${line} ${word}` : word;
          if (line && ctx.measureText(next).width > 315) {
            lines.push(line);
            line = word;
          } else {
            line = next;
          }
        }
        lines.push(line);
      }
      let remaining = frame.introduction.length;
      let y = 226;
      for (const line of lines) {
        if (remaining <= 0) break;
        ctx.fillText(line.slice(0, remaining), 495, y, 315);
        remaining -= line.length + 1;
        y += 35;
      }
      texture.needsUpdate = true;
      return true;
    },
  };
}

export function createKioskDisplay(gl: WebGLRenderer, bindings: KioskBindings,
  portraits: { natural: Texture; solarpunk: Texture }, introduction: KioskIntroductionPlayback, initialEffect: KioskEffect,
  fx?: WorldFx,
) {
  const text = copyTexture();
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
  const syncScanlines = () => Boolean(
    fx && shaders.setScanlines(fx.settings.scanlineIntensity, fx.settings.scanlineDensity));
  syncScanlines();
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
  let rasterElapsed = 0;
  let scanDrift = 0;
  let rollProgress = 0.2;
  let rasterMoving = false;
  let verticalHold = 0;
  let resetPending = true;
  let dirty = true;
  let sweepProgress = 1;
  let portraitMix = 0;
  let settlePortrait = false;
  let disposed = false;
  // Presentation time drives boot static and freezes once the power-up settles.
  let presentationTime = 0;
  let bootPending = false;
  let bootElapsed = -1;
  let bootReduced = false;
  const greeting = introduction.copy.greeting + "|";
  const introductions = introduction.copy.introductions.join(" ");
  void Promise.all([document.fonts.load(headingFont, greeting), document.fonts.load(bodyFont, introductions)])
    .then(() => {
      if (!disposed) text.invalidate();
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

  function readBoot() {
    if (bootPending) return bootStandby;
    return bootElapsed >= 0 ? kioskBootState(bootElapsed, bootReduced) : undefined;
  }

  function displayPass(copyMix: number, disturbance: number, reducedMotion: boolean) {
    quad.material = shaders.displayMaterial;
    const boot = readBoot();
    if (boot?.active) {
      display.uBootA.value.set(boot.line, boot.flash, boot.phosphor, boot.static);
      display.uBootB.value.set(boot.reveal, boot.text, 0, 1);
    } else {
      display.uBootA.value.set(0, 0, 0, 0);
      display.uBootB.value.set(1, 1, 0, 0);
    }
    display.uPresentationTime.value = presentationTime;
    display.uTrail.value = read.texture;
    display.uWake.value = Number(remaining > 0);
    display.uCopyMix.value = copyMix;
    display.uPortraitMix.value = portraitMix;
    const sweepStrength = reducedMotion
      ? 0.34 * (1 - sweepProgress)
      : Math.min(1, (1 - sweepProgress) / 0.12);
    display.uSweep.value.set(reducedMotion ? -1 : sweepProgress, sweepStrength);
    const glitchFade = Math.min(1, (1 - disturbance) / 0.22);
    const glitchSurge = 0.78 + 0.22 * Math.cos(disturbance * 34);
    display.uSyncGlitch.value.set(reducedMotion ? 0.56 : 0.10 + 0.85 * disturbance,
      glitchFade * (reducedMotion ? 0.55 : glitchSurge));
    const scanPhase = verticalHold * 2.25 + (rasterMoving ? scanDrift : 0);
    const rollCenter = rasterMoving ? 1.16 - 1.32 * ((rollProgress + 1 + verticalHold * 0.22) % 1) : -1;
    display.uRaster.value.set(scanPhase, rollCenter, verticalHold);
    const center = 0.5 - 0.22 * copyMix;
    display.uPortrait.value.set(center - portraitWidth / 2, portraitBase, portraitWidth, portraitHeight);
    gl.setRenderTarget(targets.display);
    gl.render(scene, camera);
    dirty = false;
  }

  return {
    get glow() {
      const boot = readBoot();
      if (boot) return boot.glow;
      return 0.74 + (remaining > 0 ? 0.10 : 0) + (sweepProgress < 1 ? 0.05 : 0);
    },
    /** Lens powers while the boot timeline owns the indicators; undefined once idle logic can take over. */
    ledPowers(): [number, number, number] | undefined {
      const boot = readBoot();
      return boot?.active ? boot.leds : undefined;
    },
    get booting() { return bootElapsed >= 0; },
    get introductionVisible() { return (readBoot()?.text ?? 1) >= 0.5; },
    /** Start the power-up clock after the first visible arrival. */
    beginBoot(reducedMotion: boolean, restart = false) {
      if (bootElapsed >= 0 && !restart) return;
      bootPending = false;
      bootElapsed = 0;
      bootReduced = reducedMotion;
      presentationTime = 0;
      dirty = true;
    },
    warm(copyMix: number, hold: number, solarpunk: boolean, waitForBoot: boolean) {
      bootPending = waitForBoot;
      syncScanlines();
      if (copyMix > 0) text.draw(introduction.getSnapshot());
      verticalHold = hold * 2 - 1;
      portraitMix = Number(solarpunk);
      withKioskTargets(gl, () => {
        trailPass(true, 0);
        trail.uSegments.value[0].set(0.48, 0.5, 0.53, 0.5);
        trail.uMotion.value[0].set(0.5, 0, 0.03, 0);
        count = 1;
        trailPass(false, 1 / 60);
        remaining = wakeLifetime;
        displayPass(copyMix, 1, false);
        trailPass(true, 0);
        remaining = 0;
        displayPass(copyMix, 1, false);
      });
      resetPending = false;
      bindings.display.map = targets.display.texture;
      bindings.display.needsUpdate = true;
      bindings.screen.material = bindings.display;
    },
    sample(uv: Vector2, now: number) {
      const elapsed = now - previousTime;
      if (elapsed >= 0 && elapsed < strokeGapMs) {
        const dx = (uv.x - previous.x) * displayAspect;
        const dy = uv.y - previous.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0.00025) {
          const speed = Math.min(1, distance / Math.max(4, elapsed) * 92);
          const radius = (0.014 + 0.052 * speed) * effect.aoeRadius;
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
    sweep() {
      sweepProgress = 0;
      dirty = true;
    },
    reset() {
      previousTime = -Infinity;
      count = 0;
      byteTrailElapsed = 0;
      if (remaining || sweepProgress < 1) {
        dirty = true;
        resetPending ||= remaining > 0;
      }
      remaining = 0;
      sweepProgress = 1;
      settlePortrait = true;
    },
    render(elapsed: number, copyMix: number, next: KioskEffect, hold: number, solarpunk: boolean,
      disturbance: number, animateRaster: boolean, reducedMotion: boolean,
    ) {
      const targetHold = hold * 2 - 1;
      if (copyMix > 0 && text.draw(introduction.getSnapshot())) dirty = true;
      const rasterChanged = animateRaster !== rasterMoving || (!animateRaster && targetHold !== verticalHold);
      const scanlinesChanged = syncScanlines();
      rasterMoving = animateRaster;
      if (rasterMoving) {
        // The dial moves immediately; the raster settles toward it over several frames.
        verticalHold += (targetHold - verticalHold) * -Math.expm1(-elapsed / verticalHoldResponseSeconds);
        scanDrift = (scanDrift + elapsed * (1.4 + 2.4 * verticalHold)) % 1;
        rollProgress = (rollProgress + elapsed * (0.16 + 0.07 * verticalHold)) % 1;
        rasterElapsed += elapsed;
      } else {
        verticalHold = targetHold;
        rasterElapsed = 0;
      }
      if (effect !== next) {
        remaining *= next.persistence / effect.persistence;
        effect = next;
        shaders.setEffect(effect);
        dirty = true;
      }
      const wasLive = remaining > 0;
      remaining = count ? wakeLifetime * effect.persistence : Math.max(0, remaining - elapsed);
      const portraitTarget = Number(solarpunk);
      if (settlePortrait) {
        portraitMix = portraitTarget;
        settlePortrait = false;
      } else if (portraitMix !== portraitTarget) {
        const step = elapsed / (reducedMotion ? 0.3 : portraitSwapSeconds);
        portraitMix = solarpunk ? Math.min(1, portraitMix + step) : Math.max(0, portraitMix - step);
      }
      const sweepActive = sweepProgress < 1;
      const glitchNeedsDraw = disturbance < 1 || display.uSyncGlitch.value.y > 0;
      if (!remaining && wasLive) {
        resetPending = true;
        byteTrailElapsed = 0;
      }
      if (remaining && targets.byte) byteTrailElapsed += elapsed;
      const trailDue = remaining > 0 && (!targets.byte || count > 0 || byteTrailElapsed >= byteTrailStep);

      const bootWasActive = bootElapsed >= 0;
      let bootEnded = false;
      if (bootWasActive) {
        bootElapsed += elapsed;
        presentationTime += elapsed;
        dirty = true;
        bootEnded = !kioskBootState(bootElapsed, bootReduced).active;
      }

      if (!resetPending && !trailDue && !dirty && !rasterChanged && !scanlinesChanged && !sweepActive &&
        !glitchNeedsDraw && !bootWasActive && rasterElapsed < idleRasterInterval &&
        display.uCopyMix.value === copyMix && display.uPortraitMix.value === portraitMix) return;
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
        displayPass(copyMix, disturbance, reducedMotion);
        sweepProgress = Math.min(1, sweepProgress + elapsed / sweepSeconds);
        // Redraw once with the sweep cleared when it ends.
        dirty = sweepActive && sweepProgress === 1;
        // Cap CRT-only updates; active input still draws on the normal frame cadence.
        rasterElapsed %= idleRasterInterval;
      });
      if (bootEnded) bootElapsed = -1;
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
