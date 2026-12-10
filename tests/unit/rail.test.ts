import { expect, test } from "vitest";
import { Quaternion, Vector3 } from "three";
import { buildRail, sampleRail, travelToward, type RailPose } from "../../src/features/courtyard/rail/rail";

const pose = (frame: number, u: number, x: number, fov: number): RailPose => ({
  frame, u, fov, position: new Vector3(x, 0, 0), rotation: new Quaternion(),
});
const rail = buildRail(
  [pose(1, 0, 0, 50), pose(2, 0, 0, 45), pose(3, 0.5, 0.25, 45), pose(4, 1, 0.5, 45)],
  [{ id: "kiosk", frame: 2, u: 0 }],
);

test("resolves the kiosk framing and interpolates poses by distance", () => {
  const position = new Vector3();
  const rotation = new Quaternion();
  expect(sampleRail(rail, rail.stops[0].u, position, rotation)).toBe(45);
  sampleRail(rail, 0.75, position, rotation);
  expect(position.x).toBeCloseTo(0.375);
});

test("caps a large scroll request by elapsed time", () => {
  const position = new Vector3();
  const next = travelToward(0, 1, 0.5, 0.1, rail.length);
  sampleRail(rail, next, position, new Quaternion());
  expect(position.x).toBeGreaterThan(0);
  expect(position.x).toBeLessThanOrEqual(0.5 * 0.1 + Number.EPSILON);
});
