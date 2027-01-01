import { Mesh, Raycaster, Vector2, type Object3D, type PerspectiveCamera } from "three";

export function createWorldHit<T>(
  world: HTMLElement, camera: PerspectiveCamera, roots: readonly Object3D[], targets: ReadonlyMap<Object3D, T>,
) {
  const ray = new Raycaster();
  const ndc = new Vector2();
  const meshes = [...targets.keys()];
  const occluders: Mesh[] = [];
  for (const root of roots) root.traverse((object) => {
    if (object instanceof Mesh && !targets.has(object)) occluders.push(object);
  });

  function visible(object: Object3D, materialIndex = 0) {
    if (!camera.layers.test(object.layers)) return false;
    if (object instanceof Mesh) {
      const material = Array.isArray(object.material) ? object.material[materialIndex] : object.material;
      if (!material?.visible) return false;
    }
    for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
    return true;
  }

  return (event: Pick<PointerEvent, "clientX" | "clientY">) => {
    const { left, top, width, height } = world.getBoundingClientRect();
    if (!width || !height) return;
    ndc.set((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return;
    ray.layers.mask = camera.layers.mask;
    ray.setFromCamera(ndc, camera);
    ray.near = camera.near;
    ray.far = camera.far;
    const candidate = ray.intersectObjects(meshes, false)
      .find(({ object, face }) => visible(object, face?.materialIndex));
    if (!candidate) return;
    // Nearby scenery wins, allowing a small tolerance for coplanar decals.
    ray.far = candidate.distance - 0.0005;
    if (ray.intersectObjects(occluders, false).some(({ object, face }) => visible(object, face?.materialIndex))) return;
    return { target: targets.get(candidate.object)!, uv: candidate.uv };
  };
}
