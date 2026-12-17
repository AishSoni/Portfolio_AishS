import { SRGBColorSpace, Texture } from "three";
import { portraitNames, type PortraitReferences } from "../media/media-groups";
import { assetBase } from "../scene/scene-constants";
import { fetchAsset } from "./asset-requests";
import type { LoadCoordinator } from "./load-coordinator";

const group = "kiosk-portraits";
const referencesUrl = "/api/media/kiosk";

export async function loadPortraits(load: LoadCoordinator, fixtures: boolean) {
  const references = fixtures ? {
    natural: `${assetBase}textures/kiosk/portrait-color.png`,
    solarpunk: `${assetBase}textures/kiosk/solarpunk-portrait.png`,
  } : await load.asset(group, referencesUrl, async () => {
    const text = await (await fetchAsset(referencesUrl)).text();
    return load.decode(group, referencesUrl, () => {
      const { portraits } = JSON.parse(text) as { portraits?: PortraitReferences };
      if (!portraits?.natural || !portraits.solarpunk) throw new Error("Both kiosk portraits are required.");
      return portraits;
    });
  });

  const results = await Promise.allSettled(portraitNames.map((name) => {
    const url = references[name];
    return load.asset(group, url, async () => {
      const image = new Image();
      image.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(`Could not load the ${name} portrait.`));
        image.src = url;
      });
      await load.decode(group, url, () => image.decode());
      const texture = new Texture(image);
      texture.colorSpace = SRGBColorSpace;
      texture.needsUpdate = true;
      return texture;
    });
  }));
  const [naturalResult, solarpunkResult] = results;
  function invalidPair(error: unknown): never {
    if (!fixtures) load.discardAsset(referencesUrl);
    throw error;
  }
  if (naturalResult.status === "rejected") return invalidPair(naturalResult.reason);
  if (solarpunkResult.status === "rejected") return invalidPair(solarpunkResult.reason);
  const natural = naturalResult.value;
  const solarpunk = solarpunkResult.value;
  const naturalImage = natural.image;
  const solarpunkImage = solarpunk.image;
  const commonWidth = Math.min(naturalImage.width, solarpunkImage.width);
  const naturalAspect = naturalImage.height / naturalImage.width;
  const solarpunkAspect = solarpunkImage.height / solarpunkImage.width;
  // Allow a one-pixel export rounding difference at the smaller image's width.
  if (!fixtures && Math.abs(naturalAspect - solarpunkAspect) * commonWidth > 1) {
    return invalidPair(new Error("The kiosk portraits must use the same canvas aspect ratio."));
  }
  return { natural, solarpunk };
}
