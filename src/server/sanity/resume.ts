import "server-only";
import { queryPublished, sanityDataset } from "./published";

// Legacy persisted Sanity document type; keep in sync with studio/schema.ts.
const query = `*[_type == "courtyardResume"][0...2]{
  "url": pdf.asset->url, "mimeType": pdf.asset->mimeType
}`;

export async function readPublishedResume() {
  const { project, dataset } = sanityDataset();
  const entries = await queryPublished<{ url?: string; mimeType?: string }[]>(query);
  if (entries.length > 1) throw new Error("Publish only one portfolio résumé document.");
  const entry = entries[0];
  if (!entry?.url || entry.mimeType !== "application/pdf") return null;
  const url = new URL(entry.url);
  const directory = `/files/${project}/${dataset}/`;
  if (url.origin !== "https://cdn.sanity.io" || url.username || url.password ||
    !url.pathname.startsWith(directory) || !/^[a-z0-9]+\.pdf$/i.test(url.pathname.slice(directory.length))) return null;
  return new URL(url.pathname, url.origin);
}
