import type { PerspectiveCamera } from "three";
import { sampleRail, travelToward, type Rail, type StopId } from "./rail";
import { brakeSeconds, inputLeadSeconds, metresPerPixel, pullInMetres, reducedWheelBurstMs } from "./rail-constants";

type LoadedRail = Rail & { near: number; far: number };

export class RailController {
  progress = 0;
  private target = 0;
  private direction = 0;
  private lastReducedEvent = -Infinity;
  readonly crossroads: number;

  constructor(readonly rail: LoadedRail) {
    this.crossroads = this.stopProgress("crossroads");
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
    this.lastReducedEvent = -Infinity;
  }

  seek(u: number) {
    this.progress = Math.max(0, Math.min(1, u));
    this.clearInput();
  }

  scroll(pixels: number, reducedMotion: boolean, time: number, speed: number) {
    const direction = Math.sign(pixels);
    if (!Number.isFinite(pixels) || direction === 0) return;
    if (direction > 0 && this.progress >= this.crossroads) return;
    if (reducedMotion) {
      const consecutive = direction === this.direction && time - this.lastReducedEvent < reducedWheelBurstMs;
      this.lastReducedEvent = time;
      this.direction = direction;
      if (consecutive) return;
      const stop = direction > 0
        ? this.rail.stops.find((entry) => entry.u > this.progress && entry.u <= this.crossroads)
        : this.rail.stops.findLast((entry) => entry.u < this.progress && entry.u <= this.crossroads);
      if (stop) this.progress = this.target = stop.u;
      return;
    }

    if (direction !== this.direction) this.target = this.progress;
    this.direction = direction;
    const { length, stops } = this.rail;
    // Keep only enough input ahead of the camera to bridge nearby events.
    const queue = speed * inputLeadSeconds / length;
    const requested = this.target + pixels * metresPerPixel / length;
    const limit = Math.max(this.crossroads, this.progress);
    this.target = Math.max(0, this.progress - queue, Math.min(limit, this.progress + queue, requested));

    const pullIn = Math.min(pullInMetres, speed * brakeSeconds / 2) / length;
    const stop = stops.find(({ u }) =>
      u <= this.crossroads &&
      (u - this.progress) * direction > 0 &&
      (u - this.target) * direction >= 0 &&
      Math.abs(u - this.target) <= pullIn);
    if (stop) this.target = stop.u;
  }

  step(seconds: number, speed: number) {
    const { length } = this.rail;
    const delta = this.target - this.progress;
    if (!this.direction || !delta || seconds <= 0) {
      this.progress = travelToward(this.progress, this.target, speed, seconds, length);
      return;
    }

    // Integrate across the brake point so the ease-out is consistent at different FPS caps.
    const remaining = Math.abs(delta) * length;
    const brakingDistance = speed * brakeSeconds / 2;
    const timeAtCap = Math.max(0, (remaining - brakingDistance) / speed);
    if (seconds <= timeAtCap) {
      this.progress = travelToward(this.progress, this.target, speed, seconds, length);
      return;
    }
    const deceleration = speed / brakeSeconds;
    const brakeTimeLeft = Math.max(0, Math.sqrt(2 * Math.min(remaining, brakingDistance) / deceleration)
      - (seconds - timeAtCap));
    const distanceLeft = deceleration * brakeTimeLeft ** 2 / 2;
    this.progress = this.target - Math.sign(delta) * distanceLeft / length;
  }

  driveTo(u: number) {
    this.direction = 0;
    this.target = u;
  }

  apply(camera: PerspectiveCamera, verticalFov: number | null, aspect: number) {
    const fov = sampleRail(this.rail, this.progress, camera.position, camera.quaternion);
    const { near, far } = this.rail;
    const lens = verticalFov ?? fov;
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
