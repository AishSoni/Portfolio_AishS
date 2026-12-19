import type { PerspectiveCamera } from "three";
import type { FovKey } from "../camera-presets";
import { sampleFov } from "./fov";
import { sampleRail, travelToward, type Rail, type StopId } from "./rail";
import {
  brakeSeconds, defaultRailSnapMargins, inputLeadSeconds, metresPerPixel, railSnapBrakeSeconds,
  railSnapSpeedRatio, reducedWheelBurstMs, type RailSnapMargins,
} from "./rail-constants";

type LoadedRail = Rail & { near: number; far: number };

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

export class RailController {
  progress = 0;
  private target = 0;
  private direction = 0;
  private snap: "scroll" | "preview" | null = null;
  private pendingJump: number | undefined;
  private lastReducedEvent = -Infinity;
  settled = true;
  readonly crossroads: number;

  constructor(readonly rail: LoadedRail, entry: StopId = "kiosk",
    private readonly readyProgress: (from: number, to: number) => number = (_from, to) => to,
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

  clearInput() {
    this.target = this.progress;
    this.direction = 0;
    this.snap = null;
    this.pendingJump = undefined;
    this.lastReducedEvent = -Infinity;
    this.settled = true;
  }

  seek(u: number) {
    this.clearInput();
    this.jumpTo(Math.max(0, Math.min(1, u)));
  }

  restore(progress: number) {
    // The origin was already rendered and its scene resources were retained.
    this.progress = progress;
    this.clearInput();
  }

  private jumpTo(u: number) {
    if (this.readyProgress(this.progress, u) === u) {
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

  scroll(pixels: number, reducedMotion: boolean, time: number, speed: number) {
    const direction = Math.sign(pixels);
    if (!Number.isFinite(pixels) || direction === 0) return;
    if (direction > 0 && this.progress >= this.crossroads) return;
    if (reducedMotion) {
      this.snap = null;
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
    if (direction !== this.direction) this.target = this.progress;
    this.direction = direction;
    this.snap = "scroll";
    this.settled = false;
    const { length } = this.rail;
    // Keep only enough input ahead of the camera to bridge nearby events.
    const queue = speed * inputLeadSeconds / length;
    const requested = this.target + pixels * metresPerPixel / length;
    const limit = Math.max(this.crossroads, this.progress);
    this.target = Math.max(0, this.progress - queue, Math.min(limit, this.progress + queue, requested));
  }

  step(seconds: number, speed: number, margins: RailSnapMargins = defaultRailSnapMargins) {
    if (seconds <= 0 || speed <= 0) return;
    if (this.pendingJump !== undefined) {
      this.jumpTo(this.pendingJump);
      return;
    }
    const { length, stops } = this.rail;
    // Drain direct travel first. Fresh input always takes over from a pull-in.
    if (this.progress !== this.target) {
      const next = this.snap === "scroll"
        ? easeToward(this.progress, this.target, speed, seconds, length, brakeSeconds)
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
    if (nearest === this.progress) {
      this.settled = true;
      return;
    }
    const next = easeToward(
      this.progress, nearest, speed * railSnapSpeedRatio, seconds, length, railSnapBrakeSeconds,
    );
    this.target = this.progress = this.readyProgress(this.progress, next);
    this.settled = this.progress === nearest;
  }

  driveTo(u: number) {
    this.clearInput();
    this.target = u;
    this.settled = this.progress === u;
  }

  apply(camera: PerspectiveCamera, fovKeys: readonly FovKey[], aspect: number) {
    const exportedFov = sampleRail(this.rail, this.progress, camera.position, camera.quaternion);
    const { near, far } = this.rail;
    const lens = sampleFov(fovKeys, this.progress, exportedFov);
    if (camera.fov !== lens || camera.aspect !== aspect || camera.near !== near || camera.far !== far) {
      camera.fov = lens;
      camera.aspect = aspect;
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
}
