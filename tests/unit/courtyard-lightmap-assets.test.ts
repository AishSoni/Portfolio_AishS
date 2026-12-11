import { readFileSync, readdirSync } from "node:fs";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
import { expect, test } from "vitest";
import { bakedLightmapResolution } from "../../src/features/courtyard/render-preset-constants";

const root = new URL("../../public/assets/stairwell/", import.meta.url);

test("the portfolio ships a single 512 px direct-light atlas set", () => {
  const index = JSON.parse(readFileSync(new URL("lighting/lightmaps.json", root), "utf8")) as {
    schemaVersion: number;
    resolution: number;
    zones: Record<string, { textures: Record<string, string> }>;
  };
  expect(index.schemaVersion).toBe(2);
  expect(index.resolution).toBe(512);
  expect(index.resolution).toBe(bakedLightmapResolution);
  expect(index).not.toHaveProperty("tiers");

  const paths = Object.values(index.zones).flatMap(({ textures }) => {
    expect(Object.keys(textures).sort()).toEqual(["lamps", "sun", "sunVisibility"]);
    return Object.values(textures);
  });
  const files = readdirSync(new URL("lighting/", root)).filter((name) => name.endsWith(".exr"));
  expect(files.map((name) => `lighting/${name}`).sort()).toEqual(paths.sort());

  const loader = new EXRLoader();
  for (const path of paths) {
    expect(path).toMatch(/-512\.exr$/);
    const bytes = readFileSync(new URL(path, root));
    const { width, height } = loader.parse(Uint8Array.from(bytes).buffer);
    expect([width, height], path).toEqual([512, 512]);
  }
});
