import { Quaternion, Vector3 } from "three";

export const stopIds = [
  "kiosk", "philosophy", "selected-work", "more-work", "experience",
  "life-beyond", "crossroads", "contact", "closing",
] as const;

export type StopId = (typeof stopIds)[number];

export interface RailPose {
  frame: number;
  u: number;
  position: Vector3;
  rotation: Quaternion;
  fov: number;
}

export interface RailStop {
  id: StopId;
  frame: number;
  u: number;
}

export interface RailExport {
  near: number;
  far: number;
  stops: { frame: number; routeU: number }[];
}

export function parseRail(csv: string, metadata: RailExport) {
  const samples = csv.trim().split(/\r?\n/).slice(1).map((line): RailPose => {
    const [frame, , u, x, y, z, qx, qy, qz, qw, fov] = line.split(",").map(Number);
    if (![frame, u, x, y, z, qx, qy, qz, qw, fov].every(Number.isFinite)) {
      throw new Error("Invalid camera rail sample.");
    }
    return {
      frame, u, position: new Vector3(x, y, z),
      rotation: new Quaternion(qx, qy, qz, qw).normalize(), fov,
    };
  });
  const stops = metadata.stops.slice(1).map(({ frame, routeU }, index) => ({
    id: stopIds[index], frame, u: routeU,
  }));
  if (stops.length !== stopIds.length || !(metadata.near > 0 && metadata.far > metadata.near)) {
    throw new Error("Invalid camera rail metadata.");
  }
  return { ...buildRail(samples, stops), near: metadata.near, far: metadata.far };
}

export function buildRail(samples: RailPose[], stops: RailStop[]) {
  const byDistance = new Map<number, RailPose>();
  const byFrame = new Map<number, RailPose>();
  for (const sample of samples) {
    if (!byDistance.has(sample.u)) byDistance.set(sample.u, sample);
    byFrame.set(sample.frame, sample);
  }

  let length = 0;
  for (let i = 1; i < samples.length; i++) {
    length += samples[i].position.distanceTo(samples[i - 1].position);
  }
  if (!(length > 0)) throw new Error("The camera rail has no length.");

  for (const stop of stops) {
    const pose = byFrame.get(stop.frame);
    if (!pose || Math.abs(pose.u - stop.u) > 1e-8) {
      throw new Error(`Missing camera pose for ${stop.id}.`);
    }
    byDistance.delete(pose.u);
    byDistance.set(stop.u, pose);
  }
  const track = [...byDistance].sort(([a], [b]) => a - b);
  return { track, stops, length };
}

export type Rail = ReturnType<typeof buildRail>;

export function sampleRail(rail: Rail, u: number, position: Vector3, rotation: Quaternion) {
  const { track } = rail;
  let low = 0;
  let high = track.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (track[middle][0] < u) low = middle + 1;
    else high = middle;
  }
  const [endU, end] = track[low];
  const [startU, start] = track[Math.max(0, low - 1)];
  const t = endU === startU ? 1 : Math.max(0, Math.min(1, (u - startU) / (endU - startU)));
  position.lerpVectors(start.position, end.position, t);
  rotation.slerpQuaternions(start.rotation, end.rotation, t);
  return start.fov + (end.fov - start.fov) * t;
}

export function travelToward(u: number, target: number, speed: number, seconds: number, length: number) {
  const cap = speed * seconds / length;
  return u + Math.max(-cap, Math.min(cap, target - u));
}
