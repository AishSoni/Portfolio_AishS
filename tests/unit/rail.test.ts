import { expect, test } from "vitest";
import { Quaternion, Vector3 } from "three";
import { RailController } from "../../src/features/courtyard/rail/controller";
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

const scrollRail = {
  ...buildRail(
    [pose(1, 0, 0, 45), pose(2, 0.2, 2, 45), pose(3, 0.8, 8, 45), pose(4, 1, 10, 45)],
    [{ id: "kiosk", frame: 1, u: 0 }, { id: "philosophy", frame: 2, u: 0.2 },
      { id: "crossroads", frame: 3, u: 0.8 }, { id: "contact", frame: 4, u: 1 }],
  ),
  near: 0.1, far: 100,
};

test("fast scroll sheds its excess input and eases out at different FPS caps", () => {
  for (const fps of [24, 60, 144]) {
    const controller = new RailController(scrollRail);
    const speed = 4;
    controller.scroll(5000, false, 0, speed);
    const steps = [];
    for (let frame = 0; frame < Math.ceil(fps / 4); frame++) {
      const start = controller.progress;
      controller.step(1 / fps, speed);
      steps.push((controller.progress - start) * scrollRail.length);
    }
    const brakingStep = steps[Math.floor(fps * 0.09)];
    expect(brakingStep).toBeGreaterThan(0);
    expect(brakingStep).toBeLessThan(steps[0]);
    expect(Math.max(...steps)).toBeLessThanOrEqual(speed / fps + Number.EPSILON);
    expect(controller.progress * scrollRail.length).toBeCloseTo(0.3);
    expect(steps.at(-1)).toBe(0);
  }
});

test("scroll can reverse immediately, settle on a nearby stop, and leave scripted travel intact", () => {
  const controller = new RailController(scrollRail);
  controller.seek(0.16);
  controller.scroll(5000, false, 0, 4);
  controller.step(0.2, 4);
  expect(controller.progress).toBe(0.2);

  controller.scroll(5000, false, 200, 4);
  controller.step(0.02, 4);
  const beforeReverse = controller.progress;
  controller.scroll(-5000, false, 220, 4);
  controller.step(0.02, 4);
  expect(controller.progress).toBeLessThan(beforeReverse);

  controller.driveTo(1);
  controller.step(10, 4);
  expect(controller.progress).toBe(1);
});
