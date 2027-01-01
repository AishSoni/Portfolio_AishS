import { Matrix4, Quaternion, Vector3, type Box3, type PerspectiveCamera } from "three";
import type { FovKey } from "../camera-presets";
import { sampleFov } from "./fov";
import { sampleRail, travelToward, type Rail, type StopId } from "./rail";
import {
  brakeSeconds, defaultRailSnapMargins, inputLeadSeconds, metresPerPixel, railSnapBrakeSeconds,
  railSnapSpeedRatio, reducedWheelBurstMs, type RailSnapMargins,
} from "./rail-constants";

type LoadedRail = Rail & { near: number; far: number };

export type ScrollSpeedZone = { start: number; end: number; ratio: number };
export type ReadingSnaps = { points: readonly number[]; radius: number };
export type CameraPose = { position: Vector3; quaternion: Quaternion; fov: number };

export function captureCameraPose(camera: PerspectiveCamera): CameraPose {
  return { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov };
}

// Measure the slower stretch as extra distance so braking and input lead keep
// the same timing even when a single frame crosses its boundary.
function scrollDistance(progress: number, { start, end, ratio }: ScrollSpeedZone) {
  const inside = Math.max(0, Math.min(end, progress) - start);
  return progress + inside * (1 / ratio - 1);
}

function scrollProgress(distance: number, { start, end, ratio }: ScrollSpeedZone) {
  const inside = Math.max(0, Math.min((end - start) / ratio, distance - start));
  return distance - inside * (1 - ratio);
}

function easeToward(u: number, target: number, speed: number, seconds: number, length: number, brakeTime: number) {
  // Integrate across the brake point so the ease-out is consistent at different FPS caps.
  const remaining = Math.abs(target - u) * length;
  const brakingDistance = speed * brakeTime / 2;
  const timeAtCap = Math.max(0, (remaining - brakingDistance) / speed);
  if (seconds <= timeAtCap) return travelToward(u, target, speed, seconds, length);
  const deceleration = speed / brakeTime;
  const brakeTimeLeft = Math.max(0, Math.sqrt(2 * Math.min(remaining, brakingDistance) / deceleration)
    - (seconds - timeAtCap));
  const distanceLeft = deceleration * brakeTimeLeft ** 2 / 2;
  return target - Math.sign(target - u) * distanceLeft / length;
}

function easeScroll(from: number, to: number, speed: number, seconds: number, length: number,
  brakeTime: number, zone?: ScrollSpeedZone,
) {
  if (!zone) return easeToward(from, to, speed, seconds, length, brakeTime);
  const target = scrollDistance(to, zone);
  const next = easeToward(scrollDistance(from, zone), target, speed, seconds, length, brakeTime);
  return next === target ? to : scrollProgress(next, zone);
}

export class RailController {
  progress = 0;
  private target = 0;
  private direction = 0;
  private snap: "scroll" | "preview" | null = null;
  private readingSnap: number | undefined;
  private skippedReadingSnap: number | undefined;
  private pendingJump: number | undefined;
  private lastReducedEvent = -Infinity;
  private kioskTarget = 0;
  private kioskAmount = 0;
  private travelIntent: "section" | "diagnostic" = "section";
  private localPose?: { origin: CameraPose; destination: CameraPose; amount: number };
  private readonly viewCorner = new Vector3();
  private readonly viewCenter = new Vector3();
  settled = true;
  readonly crossroads: number;

  constructor(readonly rail: LoadedRail, entry: StopId = "kiosk",
    private readonly readyProgress: (from: number, to: number, jump?: boolean) => number = (_from, to) => to,
  ) {
    this.crossroads = this.stopProgress("crossroads");
    this.progress = this.target = this.stopProgress(entry);
  }

  stopProgress(id: StopId) {
    const stop = this.rail.stops.find((entry) => entry.id === id);
    if (!stop) throw new Error(`Unknown rail stop: ${id}`);
    return stop.u;
  }

  get section() {
    return this.rail.stops.findLast((stop) => stop.u <= this.progress)?.id ?? "kiosk";
  }

  get sectionActivationAllowed() { return this.travelIntent === "section"; }

  /** A short off-rail framing move. The station's rail position and history do not move. */
  frameSurface(origin: CameraPose, corners: readonly Vector3[], aspect: number, push: number) {
    const center = corners.reduce((sum, corner) => sum.add(corner), new Vector3()).divideScalar(corners.length);
    const offset = center.clone().sub(origin.position);
    const distance = offset.length();
    const position = origin.position.clone().addScaledVector(offset, Math.min(push / Math.max(distance, 0.001), 0.30));
    const up = new Vector3(0, 1, 0).applyQuaternion(origin.quaternion);
    const quaternion = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, center, up));
    const inverse = quaternion.clone().invert();
    let tangent = Math.tan(origin.fov * Math.PI / 360);
    for (const corner of corners) {
      const view = corner.clone().sub(position).applyQuaternion(inverse);
      if (view.z >= -this.rail.near * 2) return origin;
      tangent = Math.max(tangent, Math.abs(view.x) / (-view.z * aspect * 0.90), Math.abs(view.y) / (-view.z * 0.90));
    }
    return { position, quaternion, fov: Math.min(100, Math.atan(tangent) * 360 / Math.PI) };
  }

  applyLocalPose(origin: CameraPose, destination = origin, amount = 0) {
    this.localPose = { origin, destination, amount };
  }

  clearLocalPose() { this.localPose = undefined; }

  get kioskCloseup() { return this.kioskTarget === 1 || this.kioskAmount > 0; }
  get kioskTextOnGlass() { return this.kioskTarget === 1; }
  get kioskHandoff() { return this.kioskAmount ** 2 * (3 - 2 * this.kioskAmount); }

  openKiosk(reducedMotion: boolean) {
    this.clearInput();
    this.kioskTarget = 1;
    if (reducedMotion) this.kioskAmount = 1;
  }

  resetKiosk() {
    this.kioskAmount = this.kioskTarget = 0;
  }

  stepKiosk(seconds: number, reducedMotion: boolean) {
    if (this.kioskAmount === this.kioskTarget) return false;
    const returning = this.kioskTarget === 0;
    const step = reducedMotion ? 1 : seconds / (returning ? 0.28 : 0.48);
    this.kioskAmount = returning ? Math.max(0, this.kioskAmount - step) : Math.min(1, this.kioskAmount + step);
    return true;
  }

  clearInput() {
    this.target = this.progress;
    this.direction = 0;
    this.snap = null;
    this.readingSnap = this.skippedReadingSnap = undefined;
    this.pendingJump = undefined;
    this.lastReducedEvent = -Infinity;
    this.settled = true;
  }

  seek(u: number) {
    this.clearLocalPose();
    this.travelIntent = "diagnostic";
    this.clearInput();
    this.resetKiosk();
    this.jumpTo(Math.max(0, Math.min(1, u)));
  }

  seekStop(id: StopId) {
    this.clearLocalPose();
    this.clearInput();
    this.resetKiosk();
    this.travelIntent = "section";
    this.jumpTo(this.stopProgress(id));
  }

  restore(progress: number) {
    this.clearLocalPose();
    // The origin was already rendered and its scene resources were retained.
    if (progress !== this.progress) this.resetKiosk();
    this.progress = progress;
    this.clearInput();
  }

  private jumpTo(u: number) {
    if (this.readyProgress(this.progress, u, true) === u) {
      this.progress = this.target = u;
      this.pendingJump = undefined;
      this.settled = true;
    } else {
      this.pendingJump = u;
      this.settled = false;
    }
  }

  previewSnap(u: number) {
    this.seek(u);
    this.snap = "preview";
  }

  scroll(pixels: number, reducedMotion: boolean, time: number, speed: number, zone?: ScrollSpeedZone) {
    const direction = Math.sign(pixels);
    if (!Number.isFinite(pixels) || direction === 0) return;
    if (direction > 0 && this.progress >= this.crossroads) return;
    this.clearLocalPose();
    this.travelIntent = "section";
    this.kioskTarget = 0;
    if (reducedMotion) this.kioskAmount = 0;
    if (reducedMotion) {
      this.snap = null;
      this.readingSnap = this.skippedReadingSnap = undefined;
      this.target = this.progress;
      const consecutive = direction === this.direction && time - this.lastReducedEvent < reducedWheelBurstMs;
      this.lastReducedEvent = time;
      this.direction = direction;
      if (consecutive) return;
      this.pendingJump = undefined;
      const stop = direction > 0
        ? this.rail.stops.find((entry) => entry.u > this.progress && entry.u <= this.crossroads)
        : this.rail.stops.findLast((entry) => entry.u < this.progress && entry.u <= this.crossroads);
      if (stop) this.jumpTo(stop.u);
      return;
    }

    this.pendingJump = undefined;
    if (this.readingSnap !== undefined) {
      this.skippedReadingSnap = this.readingSnap;
      this.readingSnap = undefined;
    }
    if (direction !== this.direction) this.target = this.progress;
    this.direction = direction;
    this.snap = "scroll";
    this.settled = false;
    const { length } = this.rail;
    // Keep only enough input ahead of the camera to bridge nearby events.
    const queue = speed * inputLeadSeconds / length;
    const requested = this.target + pixels * metresPerPixel / length;
    const limit = Math.max(this.crossroads, this.progress);
    const distance = zone ? scrollDistance(this.progress, zone) : this.progress;
    const low = zone ? scrollProgress(distance - queue, zone) : distance - queue;
    const high = zone ? scrollProgress(distance + queue, zone) : distance + queue;
    this.target = Math.max(0, low, Math.min(limit, high, requested));
  }

  step(seconds: number, speed: number, margins: RailSnapMargins = defaultRailSnapMargins, zone?: ScrollSpeedZone,
    readingSnaps?: ReadingSnaps,
  ) {
    if (seconds <= 0 || speed <= 0) return;
    if (this.pendingJump !== undefined) {
      this.jumpTo(this.pendingJump);
      return;
    }
    const { length, stops } = this.rail;
    if (!readingSnaps) this.readingSnap = this.skippedReadingSnap = undefined;
    if (readingSnaps && this.skippedReadingSnap !== undefined &&
        Math.abs(this.progress - this.skippedReadingSnap) > readingSnaps.radius) {
      this.skippedReadingSnap = undefined;
    }
    // Drain direct travel first. Fresh input always takes over from a pull-in.
    if (this.progress !== this.target) {
      const next = this.snap === "scroll"
        ? easeScroll(this.progress, this.target, speed, seconds, length, brakeSeconds, zone)
        : travelToward(this.progress, this.target, speed, seconds, length);
      this.progress = this.readyProgress(this.progress, next);
      return;
    }
    if (!this.snap) {
      this.settled = true;
      return;
    }

    const limit = this.snap === "preview" || this.progress > this.crossroads ? 1 : this.crossroads;
    let nearest = this.progress;
    let distance = Infinity;
    for (const { id, u } of stops) {
      if (u > limit) continue;
      const { before, after } = margins[id];
      if (this.progress < u - before || this.progress > u + after) continue;
      const gap = Math.abs(u - this.progress);
      if (gap < distance) {
        nearest = u;
        distance = gap;
      }
    }
    this.readingSnap = undefined;
    if (readingSnaps && this.snap === "scroll") {
      for (const point of readingSnaps.points) {
        const gap = Math.abs(point - this.progress);
        if (point <= limit && point !== this.skippedReadingSnap && gap <= readingSnaps.radius && gap < distance) {
          nearest = this.readingSnap = point;
          distance = gap;
        }
      }
    }
    if (nearest === this.progress) {
      this.settled = true;
      return;
    }
    const next = easeScroll(
      this.progress, nearest, speed * railSnapSpeedRatio, seconds, length, railSnapBrakeSeconds,
      this.snap === "scroll" ? zone : undefined,
    );
    this.target = this.progress = this.readyProgress(this.progress, next);
    this.settled = this.progress === nearest;
  }

  driveTo(u: number, intent: "section" | "diagnostic" = "diagnostic") {
    this.clearLocalPose();
    this.travelIntent = intent;
    this.clearInput();
    this.resetKiosk();
    this.target = u;
    this.settled = this.progress === u;
  }

  apply(camera: PerspectiveCamera, fovKeys: readonly FovKey[], aspect: number, kioskBounds?: Box3, workbenchBounds?: Box3) {
    const exportedFov = sampleRail(this.rail, this.progress, camera.position, camera.quaternion);
    const { near, far } = this.rail;
    let lens = sampleFov(fovKeys, this.progress, exportedFov);
    if (kioskBounds) {
      const coverage = 1 - Math.min(1, (this.progress - this.stopProgress("kiosk")) / defaultRailSnapMargins.kiosk.after);
      if (coverage > 0) lens = this.frameKiosk(camera, kioskBounds, lens, aspect, coverage);
    }
    if (workbenchBounds && !this.localPose) {
      const offset = this.progress - this.stopProgress("selected-work");
      const margins = defaultRailSnapMargins["selected-work"];
      const coverage = Math.max(0, 1 - Math.abs(offset) / (offset < 0 ? margins.before : margins.after));
      if (coverage > 0) lens = this.frameWorkbench(camera, workbenchBounds, lens, aspect, coverage);
    }
    if (this.localPose) {
      const { origin, destination, amount } = this.localPose;
      camera.position.lerpVectors(origin.position, destination.position, amount);
      camera.quaternion.slerpQuaternions(origin.quaternion, destination.quaternion, amount);
      lens = origin.fov + (destination.fov - origin.fov) * amount;
    }
    if (camera.fov !== lens || camera.aspect !== aspect || camera.near !== near || camera.far !== far) {
      camera.fov = lens;
      camera.aspect = aspect;
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  private frameWorkbench(camera: PerspectiveCamera, bounds: Box3, lens: number, aspect: number, coverage: number) {
    camera.updateMatrixWorld(true);
    bounds.getCenter(this.viewCenter).applyMatrix4(camera.matrixWorldInverse);
    const fitLens = aspect < 1 ? Math.max(lens, 80) : lens;
    const tangent = Math.tan(fitLens * Math.PI / 360);
    const { min, max } = bounds;
    let setback = 0;
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      this.viewCorner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const horizontal = Math.abs(this.viewCorner.x - this.viewCenter.x) / aspect;
      const vertical = Math.abs(this.viewCorner.y - this.viewCenter.y);
      setback = Math.max(setback, this.viewCorner.z + Math.max(horizontal / 0.92, vertical / 0.78) / tangent);
    }
    const blend = coverage ** 2 * (3 - 2 * coverage);
    camera.translateX(this.viewCenter.x * blend);
    camera.translateY(this.viewCenter.y * blend);
    camera.translateZ(setback * blend);
    return lens + (fitLens - lens) * blend;
  }

  private frameKiosk(camera: PerspectiveCamera, bounds: Box3, lens: number, aspect: number, coverage: number) {
    const mix = this.kioskHandoff;
    const fitAspect = Math.min(9 / 16, aspect);
    const tangent = Math.tan(lens * Math.PI / 360);
    bounds.getCenter(this.viewCenter);
    camera.updateMatrixWorld(true);
    this.viewCenter.applyMatrix4(camera.matrixWorldInverse);
    let setback = 0;
    let closeTangent = tangent;
    const push = 0.92;
    const { min, max } = bounds;
    for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
      this.viewCorner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
      const horizontal = Math.abs(this.viewCorner.x - this.viewCenter.x) / fitAspect;
      const vertical = Math.abs(this.viewCorner.y - this.viewCenter.y);
      const distance = Math.max(horizontal / 0.83, vertical / 0.50) / tangent;
      setback = Math.max(setback, distance + this.viewCorner.z);
      if (mix) {
        // The second calculation can use the largest required opening distance.
        closeTangent = Math.max(closeTangent, horizontal / 0.96, vertical / 0.76);
      }
    }
    const blend = (coverage ** 2 * (3 - 2 * coverage)) * (1 - mix) + mix;
    camera.translateX(this.viewCenter.x * blend);
    camera.translateY(this.viewCenter.y * blend);
    camera.translateZ((setback - push * mix) * blend);
    const closest = this.viewCenter.z + bounds.max.z - (bounds.min.z + bounds.max.z) / 2;
    const closeLens = Math.atan(Math.max(tangent, closeTangent / Math.max(0.3, setback - push - closest))) * 360 / Math.PI;
    return lens + (closeLens - lens) * mix;
  }
}
