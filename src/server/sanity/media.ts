import "server-only";
import type { MediaGroup, PortraitReferences } from "../../features/portfolio/media/media-groups";
import { queryPublished } from "./published";

// Legacy persisted Sanity document type; keep in sync with studio/schema.ts.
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
  const result = await queryPublished<MediaDocument[]>(query, { $group: JSON.stringify(group) });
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
