import type { MainGroup } from "./asset-groups";
import type { LoadCoordinator } from "./load-coordinator";

export async function fetchAsset(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Asset request failed (HTTP ${response.status}).`);
  return response;
}

export function loadJson<T>(load: LoadCoordinator, group: MainGroup, url: string): Promise<T> {
  return load.asset(group, url, async () => {
    const text = await (await fetchAsset(url)).text();
    return load.decode(group, url, () => JSON.parse(text) as T);
  });
}
