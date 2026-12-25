import { Mesh, Vector3, type Object3D } from "three";

export function measureSakuraCanopy(object: Object3D | undefined) {
  if (!(object instanceof Mesh)) throw new Error("Missing courtyard sakura blossom mesh.");
  object.geometry.computeBoundingBox();
  const bounds = object.geometry.boundingBox;
  if (!bounds || bounds.isEmpty()) throw new Error("The courtyard sakura canopy has no bounds.");
  object.updateWorldMatrix(true, false);
  return {
    center: bounds.getCenter(new Vector3()),
    radius: bounds.getSize(new Vector3()).multiplyScalar(0.5),
    transform: object.matrixWorld.clone(),
  };
}
