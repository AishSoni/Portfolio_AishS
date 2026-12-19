import "server-only";

export function sanityDataset() {
  const project = process.env.SANITY_PROJECT_ID;
  const dataset = process.env.SANITY_DATASET;
  if (!project || !/^[a-z0-9]+$/.test(project) || !dataset || !/^[a-z0-9_-]+$/.test(dataset)) {
    throw new Error("The Sanity project or dataset is not configured.");
  }
  return { project, dataset };
}

export async function queryPublished<T>(query: string, params: Record<string, string> = {}) {
  const { project, dataset } = sanityDataset();
  const token = process.env.SANITY_READ_TOKEN;
  const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
  url.search = new URLSearchParams({ query, perspective: "published", ...params }).toString();
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The published Sanity lookup returned HTTP ${response.status}.`);
  const { result } = await response.json() as { result: T };
  return result;
}
