import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import { captureCameraPose, RailController } from "../../src/features/portfolio/rail/controller";
import { projectSurface, surfaceTransform, type SurfaceQuad } from "../../src/features/portfolio/transitions/surface-geometry";
import { SurfaceTransition } from "../../src/features/portfolio/transitions/surface-transition";

const paper: SurfaceQuad<Vector3> = [
  new Vector3(-0.8, 0.5, -2), new Vector3(0.8, 0.5, -3),
  new Vector3(0.8, -0.5, -3), new Vector3(-0.8, -0.5, -2),
];

function makeRail(camera: PerspectiveCamera) {
  const { position, quaternion, fov } = captureCameraPose(camera);
  return new RailController({
    track: [[0, { frame: 0, u: 0, position, rotation: quaternion, fov }]],
    stops: [{ id: "selected-work", frame: 0, u: 0 }, { id: "crossroads", frame: 1, u: 1 }],
    length: 1, near: camera.near, far: camera.far,
  }, "selected-work");
}

it("maps all four corners of an angled paper source into the viewport", () => {
  const camera = new PerspectiveCamera(50, 800 / 600);
  camera.updateMatrixWorld();
  const projected = projectSurface(paper, camera, 800, 600)!;
  const css = surfaceTransform(projected, 800, 600)!;
  const matrix = new Matrix4().fromArray(css.slice("matrix3d(".length, -1).split(",").map(Number));
  const windowCorners = [
    new Vector3(), new Vector3(800, 0, 0), new Vector3(800, 600, 0), new Vector3(0, 600, 0),
  ];
  windowCorners.forEach((corner, i) => {
    corner.applyMatrix4(matrix);
    expect(corner.x).toBeCloseTo(projected[i].x);
    expect(corner.y).toBeCloseTo(projected[i].y);
  });
});

it("finishes with an editorial fade when the source is back-facing", () => {
  const camera = new PerspectiveCamera(50, 800 / 600);
  camera.updateMatrixWorld();
  const transition = new SurfaceTransition({
    geometry: () => [paper[1], paper[0], paper[3], paper[2]],
    image: "paper",
    opening: "Editorial opening",
  }, captureCameraPose(camera), false);
  const frames: { transform?: string; imageOpacity: number; openingOpacity: number }[] = [];
  transition.connect((frame) => frames.push(frame));

  expect(transition.transfer(camera, 800, 600, 0.18)).toBe(false);
  expect(transition.transfer(camera, 800, 600, 0.05)).toBe(true);
  expect(frames[0]).toMatchObject({ transform: undefined, imageOpacity: 0, openingOpacity: 0 });
  expect(frames[1]).toMatchObject({ transform: undefined, imageOpacity: 0, openingOpacity: 1 });
});

it.each([1440, 390])("fills the viewport height before starting the fade at width %i and reverses from that frame", (width) => {
  const height = 900;
  const camera = new PerspectiveCamera(50, width / height);
  const origin = captureCameraPose(camera);
  const rail = makeRail(camera);
  const transition = new SurfaceTransition({
    geometry: () => paper,
    approach: "fill-height",
    opening: "Editorial opening",
  }, origin, false);
  const frames: { transform?: string; openingOpacity: number }[] = [];
  transition.connect((frame) => frames.push(frame));

  transition.advanceCamera(rail, 0.3, false);
  rail.apply(camera, [], width / height);
  expect(transition.transfer(camera, width, height, 0.3)).toBe(false);
  expect(frames).toHaveLength(0);
  expect(camera.fov).toBe(origin.fov);

  transition.advanceCamera(rail, 0.4, false);
  rail.apply(camera, [], width / height);
  const [a, b, c, d] = projectSurface(paper, camera, width, height)!;
  expect(a.y).toBeCloseTo(0);
  expect(b.y).toBeCloseTo(0);
  expect(c.y).toBeCloseTo(height);
  expect(d.y).toBeCloseTo(height);
  expect((a.x + b.x) / 2).toBeCloseTo(width / 2);
  expect(camera.fov).toBe(origin.fov);
  const aligned = captureCameraPose(camera);
  expect(transition.transfer(camera, width, height, 0.3)).toBe(false);
  expect(frames[0]).toMatchObject({ transform: undefined, openingOpacity: 0 });
  expect(transition.transfer(camera, width, height, 0.01)).toBe(true);

  transition.reverse();
  const opacity: number[] = [];
  transition.connectReturn((value) => opacity.push(value));
  transition.advanceCamera(rail, 0.3, false);
  rail.apply(camera, [], width / height);
  expect(captureCameraPose(camera)).toEqual(aligned);
  expect(transition.transfer(camera, width, height, 0.3)).toBe(false);
  expect(opacity).toEqual([1, 1]);
  transition.advanceCamera(rail, 0.35, false);
  rail.apply(camera, [], width / height);
  expect(transition.transfer(camera, width, height, 0.35)).toBe(false);
  expect(opacity.at(-1)).toBe(0);
  transition.advanceCamera(rail, 0.35, false);
  rail.apply(camera, [], width / height);
  expect(transition.transfer(camera, width, height, 0.01)).toBe(true);
  expect(captureCameraPose(camera)).toEqual(origin);
  expect(rail.progress).toBe(0);
});

it("skips the filling camera move for reduced motion", () => {
  const camera = new PerspectiveCamera(50, 800 / 600);
  const origin = captureCameraPose(camera);
  const rail = makeRail(camera);
  const transition = new SurfaceTransition({
    geometry: () => paper, approach: "fill-height", opening: "Editorial opening",
  }, origin, true);
  transition.connect(() => {});
  transition.advanceCamera(rail, 1, true);
  rail.apply(camera, [], 800 / 600);
  expect(captureCameraPose(camera)).toEqual(origin);
  expect(transition.transfer(camera, 800, 600, 0.18)).toBe(false);
  expect(transition.transfer(camera, 800, 600, 0.01)).toBe(true);
});
