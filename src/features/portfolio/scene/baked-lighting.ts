import { Mesh, MeshStandardMaterial, type DataTexture } from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { fetchAsset, loadJson } from "../loading/asset-requests";
import type { LoadCoordinator } from "../loading/load-coordinator";
import { bakedLightmapResolution, defaultBakedLighting } from "../render-preset-constants";
import { prepareSurface, type BakedSurface } from "../rendering/shaders/surface";
import type { WorldFx } from "./world-fx";
import { createLightmapDecoder } from "./decode-lightmap";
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

export async function loadBakedMaps(load: LoadCoordinator, indexPath: string | undefined) {
  const group = "baked-lighting";
  if (!indexPath) throw new Error("No baked lighting index is present in this scene export.");
  const index = await loadJson<LightmapIndex>(load, group, assetBase + indexPath);
  if (index.schemaVersion !== 2 || index.resolution !== bakedLightmapResolution || !index.zones) {
    throw new Error("Unsupported baked lighting index.");
  }
  const paths = new Set(Object.values(index.zones).flatMap(({ textures }) => [textures.sun, textures.lamps]));
  let decoder: ReturnType<typeof createLightmapDecoder> | undefined;
  const jobs = [...paths].map(async (path) => {
    const url = assetBase + path;
    const texture = await load.asset(group, url, async () => {
      const buffer = await (await fetchAsset(url)).arrayBuffer();
      return load.decode(group, url, async () => {
        decoder ??= createLightmapDecoder();
        const decoded = await decoder.decode(buffer);
        if (decoded.image.width !== index.resolution || decoded.image.height !== index.resolution) {
          decoded.dispose();
          throw new Error(`Unexpected baked lightmap resolution for ${path}.`);
        }
        return decoded;
      });
    });
    return [path, texture] as const;
  });
  // Even if one lightmap fails, let the other cached requests finish before stopping their worker.
  void Promise.allSettled(jobs).then(() => decoder?.dispose());
  const entries = await Promise.all(jobs);
  return { index, textures: new Map<string, DataTexture>(entries) };
}

export function bindBakedLighting(
  models: GLTF[], { index, textures }: Awaited<ReturnType<typeof loadBakedMaps>>, fx?: WorldFx,
) {
  const receivers = findReceivers(models, index);
  if (!receivers.length) throw new Error("The scene has no baked lighting receivers.");
  const variants = new Map<string, MeshStandardMaterial>();
  const aoStrength: { value: number } = { value: defaultBakedLighting.aoStrength };
  const lampGain: { value: number } = { value: defaultBakedLighting.lampGain };
  const swaps = receivers.map(({ mesh, live, zone, uv, paths }) => {
    const key = `${live.id}:${zone}:${uv}`;
    let baked = variants.get(key);
    if (!baked) {
      baked = live.clone();
      prepareSurface(baked, aoStrength, { uv, sun: textures.get(paths.sun)!, lamps: textures.get(paths.lamps)!, lampGain },
        fx, live.userData.fxFoliage === true);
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
    aoStrength,
    lampGain,
    apply,
    textures: [...textures.values()],
  };
}
