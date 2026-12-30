import { expect, test } from "vitest";
import { Box3, PerspectiveCamera, Quaternion, Vector3 } from "three";
import { RailController } from "../../src/features/portfolio/rail/controller";
import { defaultRailSnapMargins } from "../../src/features/portfolio/rail/rail-constants";
import { buildRail, sampleRail, travelToward, type RailPose } from "../../src/features/portfolio/rail/rail";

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
    [pose(1, 0, 0, 45), pose(2, 0.2, 2, 45), pose(3, 0.35, 3.5, 45), pose(4, 0.8, 8, 45),
      pose(5, 1, 10, 45)],
    [{ id: "kiosk", frame: 1, u: 0 }, { id: "philosophy", frame: 2, u: 0.2 },
      { id: "more-work", frame: 3, u: 0.35 }, { id: "crossroads", frame: 4, u: 0.8 },
      { id: "contact", frame: 5, u: 1 }],
  ),
  near: 0.1, far: 100,
};

test("returns from the mobile close-up before applying the same queued scroll to the rail", () => {
  const controller = new RailController(scrollRail);
  const camera = new PerspectiveCamera();
  const bounds = new Box3(new Vector3(-0.75, -0.5, -2), new Vector3(0.75, 0.4, -1.8));
  const apply = () => controller.apply(camera, [], 9 / 16, bounds);
  apply();
  const openingPosition = camera.position.clone();
  const openingFov = camera.fov;

  controller.openKiosk(false);
  expect(controller.stepKiosk(0.48, false)).toBe(true);
  apply();
  expect(camera.position.z).toBeLessThan(openingPosition.z);
  expect(controller.kioskHandoff).toBe(1);
  expect(controller.progress).toBe(0);

  controller.scroll(5000, false, 0, 4);
  expect(controller.stepKiosk(0.28, false)).toBe(true);
  apply();
  expect(camera.position).toEqual(openingPosition);
  expect(camera.fov).toBe(openingFov);
  expect(controller.progress).toBe(0);
  expect(controller.stepKiosk(1 / 60, false)).toBe(false);
  controller.step(1 / 60, 4);
  expect(controller.progress).toBeGreaterThan(0);
  expect(controller.progress * scrollRail.length).toBeLessThanOrEqual(4 / 60);
});

test("reduced motion hands off the kiosk copy immediately and scroll moves to the next stop", () => {
  const controller = new RailController(scrollRail);
  controller.openKiosk(true);
  expect(controller.kioskHandoff).toBe(1);
  expect(controller.stepKiosk(1 / 60, true)).toBe(false);
  controller.scroll(100, true, 0, 4);
  expect(controller.kioskHandoff).toBe(0);
  expect(controller.section).toBe("philosophy");
});

test("eases FoV by distance in either direction and falls back to the exported lens outside the keys", () => {
  const controller = new RailController(scrollRail);
  const camera = new PerspectiveCamera();
  const keys = [
    { u: 0.125, fov: null }, { u: 0.375, fov: 61 },
    { u: 0.625, fov: 61 }, { u: 0.875, fov: null },
  ];
  const positions = [
    { u: 0, fov: 45 }, { u: 0.125, fov: 45 }, { u: 0.1875, fov: 47.5 },
    { u: 0.375, fov: 61 }, { u: 0.5, fov: 61 }, { u: 0.8125, fov: 47.5 }, { u: 1, fov: 45 },
  ];
  for (const { u, fov } of [...positions, ...positions.toReversed()]) {
    controller.seek(u);
    controller.apply(camera, keys, 0.5);
    expect(camera.fov).toBeCloseTo(fov);
    expect(camera.position.x).toBeCloseTo(u * 10);
    expect(camera.aspect).toBe(0.5);
  }
  controller.seek(0.5);
  controller.apply(camera, [], 1.8);
  expect(camera.fov).toBe(45);
});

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

const scrollSpeedZone = { start: 0.2, end: 0.316, ratio: 0.25 };

test.each([
  [0.1, 1, 0.108], [0.4, -1, 0.392],
  [0.25, 1, 0.252], [0.25, -1, 0.248],
  [0.196, 1, 0.201], [0.32, -1, 0.315],
  [0.201, -1, 0.196], [0.315, 1, 0.32],
])("changes speed only inside the stretch when scrolling from %s in direction %s", (from, direction, expected) => {
  const controller = new RailController(scrollRail);
  controller.seek(from);
  controller.scroll(direction * 5000, false, 0, 4, scrollSpeedZone);
  controller.step(0.02, 4, defaultRailSnapMargins, scrollSpeedZone);
  expect(controller.progress).toBeCloseTo(expected, 10);
});

test("bounds scroll lead inside the stretch and leaves jumps and scripted travel alone", () => {
  const controller = new RailController(scrollRail);
  controller.seek(0.25);
  controller.scroll(5000, false, 0, 4, scrollSpeedZone);
  controller.step(1, 4, defaultRailSnapMargins, scrollSpeedZone);
  expect(controller.progress).toBeCloseTo(0.2575, 10);

  controller.scroll(-100, true, 200, 4, scrollSpeedZone);
  expect(controller.progress).toBe(0.2);
  controller.driveTo(0.25, "section");
  controller.step(0.02, 4, defaultRailSnapMargins, scrollSpeedZone);
  expect(controller.progress).toBeCloseTo(0.208, 10);
});

const snapMargins = { ...defaultRailSnapMargins, philosophy: { before: 0.03, after: 0.06 } };

test.each([[0.145, 5000, 0.175], [0.275, -5000, 0.245]])(
  "slowly pulls to the stop from %s after input settles inside its window",
  (start, delta, inputEnd) => {
    const controller = new RailController(scrollRail);
    const speed = 4;
    controller.seek(start);
    controller.scroll(delta, false, 0, speed);
    controller.step(0.2, speed, snapMargins);
    expect(controller.progress).toBeCloseTo(inputEnd);

    const gap = Math.abs(0.2 - controller.progress);
    controller.step(1 / 60, speed, snapMargins);
    expect(Math.abs(0.2 - controller.progress)).toBeLessThan(gap);
    expect(controller.progress).not.toBe(0.2);
    expect(Math.abs(controller.progress - inputEnd) * scrollRail.length).toBeLessThan(speed / 60);

    controller.step(1, speed, snapMargins);
    expect(controller.progress).toBe(0.2);
  },
);

test("does not pull outside the narrower side; a dev seek is exact while a preview enables snap", () => {
  const controller = new RailController(scrollRail);
  controller.seek(0.13);
  controller.scroll(5000, false, 0, 4);
  controller.step(0.2, 4, snapMargins);
  controller.step(1, 4, snapMargins);
  expect(controller.progress).toBeCloseTo(0.16);

  controller.seek(0.175);
  controller.step(1, 4, snapMargins);
  expect(controller.progress).toBe(0.175);
  controller.previewSnap(0.175);
  controller.step(1, 4, snapMargins);
  expect(controller.progress).toBe(0.2);
});

test("scroll can interrupt a pull-in, pass the stop, and keep scripted travel intact", () => {
  const controller = new RailController(scrollRail);
  controller.previewSnap(0.175);
  controller.step(0.02, 4, snapMargins);
  const beforeReverse = controller.progress;
  controller.scroll(-5000, false, 20, 4);
  controller.step(0.02, 4, snapMargins);
  expect(controller.progress).toBeLessThan(beforeReverse);

  for (let frame = 0; frame < 30; frame++) {
    controller.scroll(5000, false, frame * 16 + 40, 4);
    controller.step(0.016, 4, snapMargins);
  }
  expect(controller.progress).toBeGreaterThan(0.26);

  controller.driveTo(1);
  controller.step(10, 4, snapMargins);
  expect(controller.progress).toBe(1);
});

test("uses the nearest eligible stop when two windows overlap", () => {
  const controller = new RailController(scrollRail);
  const margins = {
    ...snapMargins,
    philosophy: { before: 0.03, after: 0.1 },
    "more-work": { before: 0.1, after: 0.004 },
  };
  controller.previewSnap(0.28);
  controller.step(2, 4, margins);
  expect(controller.progress).toBe(0.35);
});

test.each([1, -1])("local reading snaps settle and release in direction %s without changing section", (direction) => {
  const controller = new RailController(scrollRail);
  const point = 0.28;
  const reading = { points: [point], radius: 0.004 };
  const step = (seconds: number) => controller.step(seconds, 4, defaultRailSnapMargins, undefined, reading);
  controller.seek(point - direction * 0.006);
  controller.scroll(direction * 3, false, 0, 4);
  step(0.2);
  expect(controller.progress).toBeCloseTo(point - direction * 0.0024);
  step(0.02);
  expect(Math.abs(controller.progress - point)).toBeLessThan(0.0024);
  step(1);
  expect(controller.progress).toBe(point);
  expect(controller.settled).toBe(true);
  expect(controller.section).toBe("philosophy");

  controller.scroll(direction * 1, false, 400, 4);
  step(0.2);
  step(1);
  expect(controller.progress).toBeCloseTo(point + direction * 0.0012);
  controller.scroll(direction * 5, false, 500, 4);
  step(0.2);
  step(1);
  expect(controller.progress).toBeCloseTo(point + direction * 0.0072);

  controller.scroll(-direction * 4, false, 600, 4);
  step(0.2);
  step(0.02);
  const pulling = controller.progress;
  controller.scroll(direction * 1, false, 630, 4);
  step(0.2);
  step(1);
  expect(controller.progress).toBeCloseTo(pulling + direction * 0.0012);

  controller.previewSnap(point + 0.002);
  step(1);
  expect(controller.progress).toBe(point + 0.002);
  controller.driveTo(point - 0.002, "section");
  step(1);
  step(1);
  expect(controller.progress).toBe(point - 0.002);
  controller.scroll(100, true, 700, 4);
  expect(controller.progress).toBe(0.35);
});

test("public scroll cannot open the route beyond the crossroads", () => {
  const controller = new RailController(scrollRail);
  controller.seek(0.78);
  controller.scroll(5000, false, 0, 4);
  controller.step(1, 4, snapMargins);
  expect(controller.progress).toBe(0.8);
});
