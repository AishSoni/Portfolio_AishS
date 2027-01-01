import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import { expect, it } from "vitest";
import { captureCameraPose } from "../../src/features/portfolio/rail/controller";
import { projectSurface, surfaceTransform, type SurfaceQuad } from "../../src/features/portfolio/transitions/surface-geometry";
import { SurfaceTransition } from "../../src/features/portfolio/transitions/surface-transition";

const paper: SurfaceQuad<Vector3> = [
  new Vector3(-0.8, 0.5, -2), new Vector3(0.8, 0.5, -3),
  new Vector3(0.8, -0.5, -3), new Vector3(-0.8, -0.5, -2),
];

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
