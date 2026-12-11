export const assetBase = "/assets/stairwell/";

// The foreground models come first so only they get the cel surface material.
export const foregroundModels = ["courtyard", "courtyard-sakura"] as const;
export const sceneModels = [...foregroundModels, "backdrop", "steppe-towers"] as const;

export const bakedLightmapUvAttributes = ["uv", "uv1", "uv2", "uv3"] as const;

export const sceneLighting = {
  sunEnergyScale: 0.65,
  sunDistance: 50,
  ambientColor: "#e2e7f6",
  ambientIntensity: 1.15,
  warmHaze: "#d7b7a3",
  coolHaze: "#a4a7ba",
} as const;

// The panorama is an unsegmented box and is counted separately from the world.
export const skyDrawCalls = 1;
export const skyTriangles = 12;
export const skyRenderOrder = -100;
