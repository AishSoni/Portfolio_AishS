import { Mesh, MeshStandardMaterial, type DataTexture } from "three";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { bakedLightmapResolution, defaultBakedLighting } from "../render-preset-constants";
import { prepareSurface, type BakedSurface } from "../rendering/shaders/surface";
import { assetBase, bakedLightmapUvAttributes } from "./scene-constants";

type LightmapIndex = {
  schemaVersion: number;
  resolution: number;
  zones: Record<string, { textures: { sun: string; lamps: string } }>;
};

function findReceivers(models: GLTF[], index: LightmapIndex) {
  const receivers: {
    mesh: Mesh;
    live: MeshStandardMaterial;
    zone: string;
    uv: BakedSurface["uv"];
    paths: { sun: string; lamps: string };
  }[] = [];
  for (const { scene, parser } of models) {
    scene.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const association = parser.associations.get(mesh);
      if (association?.meshes == null || association.primitives == null) return;
      const primitive = parser.json.meshes[association.meshes].primitives[association.primitives];
      const bake = primitive.extras?.stairwellLightmap as { zone: string; texCoord: number } | undefined;
      if (!bake) return;
      const zone = index.zones[bake.zone]?.textures;
      const sun = zone?.sun;
      const lamps = zone?.lamps;
      const uv = bakedLightmapUvAttributes[bake.texCoord];
      if (!sun || !lamps || !uv || !mesh.geometry.getAttribute(uv) ||
          !(mesh.material instanceof MeshStandardMaterial)) {
        throw new Error(`Invalid baked lighting binding for ${mesh.name || bake.zone}.`);
      }
      receivers.push({ mesh, live: mesh.material, zone: bake.zone, uv, paths: { sun, lamps } });
    });
  }
  return receivers;
}

export async function loadBakedLighting(
  models: GLTF[], indexPath: string | undefined, aoStrength: { value: number },
) {
  if (!indexPath) throw new Error("No baked lighting index is present in this scene export.");
  const response = await fetch(assetBase + indexPath);
  if (!response.ok) throw new Error(`Could not load ${indexPath} (HTTP ${response.status}).`);
  const index: LightmapIndex = await response.json();
  if (index.schemaVersion !== 2 || index.resolution !== bakedLightmapResolution || !index.zones) {
    throw new Error("Unsupported baked lighting index.");
  }
  const receivers = findReceivers(models, index);
  if (!receivers.length) throw new Error("The scene has no baked lighting receivers.");

  const paths = new Set(receivers.flatMap(({ paths }) => [paths.sun, paths.lamps]));
  const loader = new EXRLoader();
  const textures = new Map<string, DataTexture>();
  const results = await Promise.allSettled([...paths].map(async (path) => {
    const texture = await loader.loadAsync(assetBase + path);
    if (texture.image.width !== index.resolution || texture.image.height !== index.resolution) {
      texture.dispose();
      throw new Error(`Unexpected baked lightmap resolution for ${path}.`);
    }
    textures.set(path, texture);
  }));
  const failure = results.find((result) => result.status === "rejected");
  if (failure) {
    for (const texture of textures.values()) texture.dispose();
    throw failure.reason;
  }

  const variants = new Map<string, MeshStandardMaterial>();
  const lampGain: { value: number } = { value: defaultBakedLighting.lampGain };
  const swaps = receivers.map(({ mesh, live, zone, uv, paths }) => {
    const key = `${live.id}:${zone}:${uv}`;
    let baked = variants.get(key);
    if (!baked) {
      baked = live.clone();
      prepareSurface(baked, aoStrength, { uv, sun: textures.get(paths.sun)!, lamps: textures.get(paths.lamps)!, lampGain });
      variants.set(key, baked);
    }
    return { mesh, live, baked };
  });
  let applied = false;
  function apply(enabled: boolean) {
    if (enabled === applied) return;
    for (const { mesh, live, baked } of swaps) mesh.material = enabled ? baked : live;
    applied = enabled;
  }

  return {

    lampGain,
    apply,
    dispose() {
      apply(false);
      for (const material of variants.values()) material.dispose();
      for (const texture of textures.values()) texture.dispose();
    },
  };
}
