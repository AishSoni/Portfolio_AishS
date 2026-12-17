import "server-only";
import type { MediaGroup, PortraitReferences } from "../../features/courtyard/media/media-groups";

const query = `*[_type == "courtyardMedia" && group == $group][0...2]{
  natural{"url": asset->url, "mimeType": asset->mimeType},
  solarpunk{"url": asset->url, "mimeType": asset->mimeType},
  "items": items[]{key, "url": file.asset->url, "mimeType": file.asset->mimeType}
}`;

type Asset = { url?: string; mimeType?: string };
type MediaDocument = {
  natural?: Asset;
  solarpunk?: Asset;
  items?: (Asset & { key?: string })[];
};

function originalAssetUrl(asset?: Asset) {
  if (!asset?.url) return null;
  const url = new URL(asset.url);
  if (url.origin !== "https://cdn.sanity.io" || url.username || url.password) return null;
  return `${url.origin}${url.pathname}`;
}

function portraitUrl(asset?: Asset) {
  if (asset?.mimeType !== "image/png" && asset?.mimeType !== "image/webp") return null;
  return originalAssetUrl(asset);
}

export async function readPublishedMedia(group: MediaGroup) {
  const project = process.env.SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET;
  const token = process.env.SANITY_READ_TOKEN;
  if (!project || !/^[a-z0-9]+$/.test(project) || !dataset || !/^[a-z0-9_-]+$/.test(dataset)) {
    throw new Error("The Sanity media project or dataset is not configured.");
  }
  const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
  url.search = new URLSearchParams({ query, perspective: "published", $group: JSON.stringify(group) }).toString();
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The media lookup returned HTTP ${response.status}.`);
  const { result } = await response.json() as { result: MediaDocument[] };
  if (result.length > 1) throw new Error("More than one published media document exists for this group.");
  const document = result[0];
  if (group === "kiosk") {
    const natural = portraitUrl(document?.natural);
    const solarpunk = portraitUrl(document?.solarpunk);
    if (!natural || !solarpunk || natural === solarpunk) return null;
    return { portraits: { natural, solarpunk } satisfies PortraitReferences };
  }
  const items = (document?.items ?? []).flatMap((item) => {
    const url = originalAssetUrl(item);
    const kind = item.mimeType?.split("/")[0];
    return item.key && url && (kind === "image" || kind === "video") ? [{ key: item.key, url, kind }] : [];
  });
  return { items };
}
