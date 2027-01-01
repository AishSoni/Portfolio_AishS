import {
  AmbientLight, Color, DirectionalLight,
  Mesh, MeshBasicMaterial, Scene, SRGBColorSpace, TextureLoader, Vector3, type Texture,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { MainGroup } from "../loading/asset-groups";
import { fetchAsset, loadJson } from "../loading/asset-requests";
import type { LoadCoordinator } from "../loading/load-coordinator";
import { parseRail, type RailExport } from "../rail/rail";

import { addLandscapeHaze, makeSky, skylineMaterial } from "../rendering/shaders/backdrop";
import { prepareForeground, prepareSurface } from "../rendering/shaders/surface";
import { createAirPetals } from "./air-petals";
import { indexNodes, resolveBindings } from "./bindings";
import { createKioskGlass } from "./kiosk-glass";
import { bindKiosk } from "./kiosk-bindings";
import { createWorldFx, measureScreenFrame, tagFoliage } from "./world-fx";
import { mountKioskLabels } from "./kiosk-labels.in-world-ui";
import { mountPhilosophySign } from "./philosophy-sign.in-world-ui";
import { mountSelectedWorkSign } from "./selected-work-sign.in-world-ui";
import { assetBase, foregroundModels, sceneLighting, sceneModels } from "./scene-constants";
import type { BackdropExport, BindingExport, LightingExport, SkylineLayer } from "./scene-metadata";

export function loadLightingExport(load: LoadCoordinator, group: MainGroup) {
  return loadJson<LightingExport>(load, group, assetBase + "environment/lighting.json");
}

export async function loadPortfolio(load: LoadCoordinator) {
  const group = "world";
  const gltf = new GLTFLoader();
  const textures = new TextureLoader();
  const texture = (path: string) => {
    const url = assetBase + path;
    return load.asset(group, url, () => textures.loadAsync(url));
  };
  const railPath = assetBase + "camera/rail.csv";
  const [loadedModels, csv, metadata, bindingExport, environment] = await Promise.all([
    Promise.all(sceneModels.map((name) => {
      const url = `${assetBase}models/${name}.glb`;
      return load.asset(group, url, async () => {
        const buffer = await (await fetchAsset(url)).arrayBuffer();
        return load.decode(group, url, () => gltf.parseAsync(buffer, `${assetBase}models/`));
      });
    })),
    load.asset(group, railPath, () => fetchAsset(railPath).then((response) => response.text())),
    loadJson<RailExport>(load, group, assetBase + "camera/rail.json"),
    loadJson<BindingExport>(load, group, assetBase + "camera/bindings.json"),
    Promise.all([
      loadLightingExport(load, group).then(async (lighting) => [
        lighting, await texture(lighting.worldAsset),
      ] as const),
      loadJson<BackdropExport>(load, group, assetBase + "environment/backdrop.json").then(async ({ layers }) => {
        const skyline = layers.filter((layer): layer is SkylineLayer => layer.kind === "skyline")
          .sort((a, b) => b.radiusM - a.radiusM);
        const masks = await Promise.all(skyline.map(async ({ mask }) => {
          const maskTexture = await texture(mask);
          // glTF UVs point down; the raw masks use the same orientation as the embedded textures.
          maskTexture.flipY = false;
          return maskTexture;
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
  const kiosk = bindKiosk(index, bindings);
  mountKioskLabels(index);
  mountPhilosophySign(index);
  const drawSelectedWorkSign = mountSelectedWorkSign(index);
  scene.updateMatrixWorld(true);
  const worldFx = createWorldFx();
  worldFx.orientSun(direction);
  worldFx.setScreen(measureScreenFrame(kiosk.screen));
  const foliageRoots = foreground.map((model) => model.scene);
  for (const root of foliageRoots) tagFoliage(root);
  const glass = createKioskGlass(scene, kiosk, worldFx);
  const petals = createAirPetals(scene, worldFx);
  const aoStrength = prepareForeground(foliageRoots, worldFx);
  prepareSurface(kiosk.display, aoStrength);
  const sakuraBlossoms = index.names.get("Sakura GLB / Blossom cards.001");
  return { scene, rail, bindings, index, aoStrength, foreground, kiosk, worldFx, glass, petals, sakuraBlossoms, drawSelectedWorkSign };
}

export type PortfolioAssets = Awaited<ReturnType<typeof loadPortfolio>>;
