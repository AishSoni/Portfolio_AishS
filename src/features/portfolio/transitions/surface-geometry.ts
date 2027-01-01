import { Vector2, Vector3, type Mesh, type PerspectiveCamera } from "three";

/** Clockwise from top left when the surface is viewed from its front. */
export type SurfaceQuad<T> = readonly [T, T, T, T];
export type SurfaceGeometry = () => SurfaceQuad<Vector3>;

/** Recover a glTF image plane (top-left UV origin), including its cropped or rounded corners. */
export function meshImagePlane(mesh: Mesh): SurfaceGeometry {
  const positions = mesh.geometry.getAttribute("position");
  const uvs = mesh.geometry.getAttribute("uv");
  if (!positions || !uvs || positions.count !== uvs.count || uvs.count < 3) {
    throw new Error(`No image plane UVs on ${mesh.name}.`);
  }
  const vertices = Array.from({ length: uvs.count }, (_, i) => ({
    uv: new Vector2(uvs.getX(i), uvs.getY(i)),
    position: new Vector3().fromBufferAttribute(positions, i),
  }));
  const origin = vertices[0];
  const horizontal = vertices.reduce((best, vertex) =>
    vertex.uv.distanceToSquared(origin.uv) > best.uv.distanceToSquared(origin.uv) ? vertex : best);
  const primary = horizontal.uv.clone().sub(origin.uv);
  const area = (vertex: typeof origin) => primary.cross(vertex.uv.clone().sub(origin.uv));
  const vertical = vertices.reduce((best, vertex) => Math.abs(area(vertex)) > Math.abs(area(best)) ? vertex : best);
  const secondary = vertical.uv.clone().sub(origin.uv);
  const determinant = primary.cross(secondary);
  if (Math.abs(determinant) < 1e-6) throw new Error(`Degenerate image plane on ${mesh.name}.`);
  const edge1 = horizontal.position.clone().sub(origin.position);
  const edge2 = vertical.position.clone().sub(origin.position);
  function corner(u: number, v: number) {
    const offset = new Vector2(u, v).sub(origin.uv);
    return origin.position.clone()
      .addScaledVector(edge1, offset.cross(secondary) / determinant)
      .addScaledVector(edge2, primary.cross(offset) / determinant);
  }
  const corners = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)] as const;
  return () => {
    mesh.updateWorldMatrix(true, false);
    const world = (position: Vector3) => position.clone().applyMatrix4(mesh.matrixWorld);
    return [world(corners[0]), world(corners[1]), world(corners[2]), world(corners[3])];
  };
}

export function projectSurface(
  corners: SurfaceQuad<Vector3>, camera: PerspectiveCamera, width: number, height: number,
): SurfaceQuad<Vector2> | undefined {
  const ndc = (point: Vector3) => point.clone().project(camera);
  const projected = [ndc(corners[0]), ndc(corners[1]), ndc(corners[2]), ndc(corners[3])] as const;
  if (projected.some(({ x, y, z }) => !Number.isFinite(x + y + z) || z <= -1 || z >= 1)) return;
  const pixel = ({ x, y }: Vector3) => new Vector2((x + 1) * width / 2, (1 - y) * height / 2);
  const quad = [pixel(projected[0]), pixel(projected[1]), pixel(projected[2]), pixel(projected[3])] as const;
  const cross = (i: number) => quad[(i + 1) % 4].clone().sub(quad[i])
    .cross(quad[(i + 2) % 4].clone().sub(quad[(i + 1) % 4]));
  if ([0, 1, 2, 3].some((i) => cross(i) < 4)) return;
  if (quad.every(({ x }) => x < 0) || quad.every(({ x }) => x > width) ||
    quad.every(({ y }) => y < 0) || quad.every(({ y }) => y > height)) return;
  return quad;
}

/** CSS homography from a width × height box to a perspective quad. */
export function surfaceTransform([a, b, c, d]: SurfaceQuad<Vector2>, width: number, height: number) {
  const bc = b.clone().sub(c);
  const dc = d.clone().sub(c);
  const delta = a.clone().sub(b).add(c).sub(d);
  const determinant = bc.cross(dc);
  if (Math.abs(determinant) < 1e-6) return;
  const g = delta.cross(dc) / determinant;
  const h = bc.cross(delta) / determinant;
  const columnX = b.clone().multiplyScalar(1 + g).sub(a).divideScalar(width);
  const columnY = d.clone().multiplyScalar(1 + h).sub(a).divideScalar(height);
  return `matrix3d(${columnX.x},${columnX.y},0,${g / width},${columnY.x},${columnY.y},0,${h / height},0,0,1,0,${a.x},${a.y},0,1)`;
}
