import type { Object3D } from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { BindingExport } from "./scene-metadata";

export function indexNodes(models: GLTF[]) {
  const names = new Map<string, Object3D>();
  const ids = new Map<string, Object3D>();
  for (const { scene, parser } of models) {
    scene.traverse((object) => {
      const node = parser.associations.get(object)?.nodes;
      if (node !== undefined) {
        const name = parser.json.nodes[node]?.name;
        if (name) names.set(name, object);
      }
      if (typeof object.userData.runtime_id === "string") ids.set(object.userData.runtime_id, object);
    });
  }
  return { names, ids };
}

export function resolveBindings(index: ReturnType<typeof indexNodes>, bindings: BindingExport) {
  return new Map(Object.entries(bindings.nodes).map(([id, metadata]) => {
    const object = index.ids.get(id) ?? index.names.get(metadata.node);
    if (!object) throw new Error(`Missing Courtyard binding: ${id}`);
    return [id, { ...metadata, object }] as const;
  }));
}
