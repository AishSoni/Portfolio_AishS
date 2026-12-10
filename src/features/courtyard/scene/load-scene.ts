import {
  AmbientLight, Color, DirectionalLight,
  Mesh, MeshBasicMaterial, Scene, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { parseRail, type RailExport } from "../rail/rail";
import { addLandscapeHaze, makeSky, skylineMaterial } from "../rendering/shaders/backdrop";
import { prepareForeground } from "../rendering/shaders/surface";
import { indexNodes, resolveBindings } from "./bindings";
import type { BackdropExport, BindingExport, LightingExport, SkylineLayer } from "./scene-metadata";

const base = "/assets/stairwell/";
const models = ["courtyard", "courtyard-sakura", "backdrop", "steppe-towers"];

async function fetchAsset(path: string) {
  const response = await fetch(base + path);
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
    Promise.all(models.map((name) => gltf.loadAsync(`${base}models/${name}.glb`))),
    fetchAsset("camera/rail.csv").then((response) => response.text()),
    json<RailExport>("camera/rail.json"),
    json<BindingExport>("camera/bindings.json"),
    Promise.all([
      json<LightingExport>("environment/lighting.json").then(async (lighting) => [
        lighting, await textures.loadAsync(base + lighting.worldAsset),
      ] as const),
      json<BackdropExport>("environment/backdrop.json").then(async ({ layers }) => {
        const skyline = layers.filter((layer): layer is SkylineLayer => layer.kind === "skyline")
          .sort((a, b) => b.radiusM - a.radiusM);
        const masks = await Promise.all(skyline.map(async ({ mask }) => {
          const texture = await textures.loadAsync(base + mask);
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
  const key = new DirectionalLight(new Color(...sun.colorLinear), sun.energyBlender * 0.65);
  key.position.copy(direction).multiplyScalar(50);
  scene.add(makeSky(sky), new AmbientLight("#e2e7f6", 1.15), key, ...loadedModels.map((model) => model.scene));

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
  const aoStrength = prepareForeground(loadedModels.slice(0, 2).map((model) => model.scene));
  return { scene, rail, bindings, aoStrength };
}

export type CourtyardAssets = Awaited<ReturnType<typeof loadCourtyard>>;
