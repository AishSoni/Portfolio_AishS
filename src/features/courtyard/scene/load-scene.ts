import {
  AmbientLight, Color, DirectionalLight,
  Mesh, MeshBasicMaterial, Scene, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { parseRail, type RailExport } from "../rail/rail";

import { addLandscapeHaze, makeSky, skylineMaterial } from "../rendering/shaders/backdrop";
import { prepareForeground } from "../rendering/shaders/surface";
import { indexNodes, resolveBindings } from "./bindings";
import { assetBase, foregroundModels, sceneLighting, sceneModels } from "./scene-constants";
import type { BackdropExport, BindingExport, LightingExport, SkylineLayer } from "./scene-metadata";

async function fetchAsset(path: string) {
  const response = await fetch(assetBase + path);
  if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status}).`);
  return response;
}

async function json<T>(path: string): Promise<T> {
  return (await fetchAsset(path)).json();
}

export async function loadCourtyard() {
  const gltf = new GLTFLoader();
  const textures = new TextureLoader();
  const [loadedModels, csv, metadata, bindingExport, environment] = await Promise.all([
    Promise.all(sceneModels.map((name) => gltf.loadAsync(`${assetBase}models/${name}.glb`))),
    fetchAsset("camera/rail.csv").then((response) => response.text()),
    json<RailExport>("camera/rail.json"),
    json<BindingExport>("camera/bindings.json"),
    Promise.all([
      json<LightingExport>("environment/lighting.json").then(async (lighting) => [
        lighting, await textures.loadAsync(assetBase + lighting.worldAsset),
      ] as const),
      json<BackdropExport>("environment/backdrop.json").then(async ({ layers }) => {
        const skyline = layers.filter((layer): layer is SkylineLayer => layer.kind === "skyline")
          .sort((a, b) => b.radiusM - a.radiusM);
        const masks = await Promise.all(skyline.map(async ({ mask }) => {
          const texture = await textures.loadAsync(assetBase + mask);
          // glTF UVs point down; the raw masks use the same orientation as the embedded textures.
          texture.flipY = false;
          return texture;
        }));
        return { layers, skyline, masks };
      }),
    ]),
  ]);

  const [[lighting, sky], { layers, skyline, masks }] = environment;
  const [sun] = lighting.sun;
  const direction = new Vector3(...sun.directionOfTravel).negate().normalize();
  const scene = new Scene();
  sky.colorSpace = SRGBColorSpace;
  const key = new DirectionalLight(new Color(...sun.colorLinear), sun.energyBlender * sceneLighting.sunEnergyScale);
  key.position.copy(direction).multiplyScalar(sceneLighting.sunDistance);
  scene.add(
    makeSky(sky), new AmbientLight(sceneLighting.ambientColor, sceneLighting.ambientIntensity),
    key, ...loadedModels.map((model) => model.scene),
  );

  const index = indexNodes(loadedModels);
  const bindings = resolveBindings(index, bindingExport);
  const skylineMasks = new Map<SkylineLayer, Texture>(skyline.map((layer, i) => [layer, masks[i]]));
  for (const layer of layers) {
    const node = index.names.get(layer.node);
    if (!node) throw new Error(`Missing backdrop layer: ${layer.node}`);
    node.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      if (layer.kind === "skyline") {
        object.material = skylineMaterial(layer, skylineMasks.get(layer)!, direction);
        object.renderOrder = -skyline.length + skyline.indexOf(layer);
      } else if (object.material instanceof MeshBasicMaterial) {
        addLandscapeHaze(object.material, direction);
      }
    });
  }
  const rail = parseRail(csv, metadata);
  const foreground = loadedModels.slice(0, foregroundModels.length);
  const aoStrength = prepareForeground(foreground.map((model) => model.scene));
  const loadLighting = async () => {
    const { loadBakedLighting } = await import("./baked-lighting");
    return loadBakedLighting(foreground, lighting.bakedLighting, aoStrength);
  };
  return { scene, rail, bindings, aoStrength, loadLighting };
}

export type CourtyardAssets = Awaited<ReturnType<typeof loadCourtyard>>;
