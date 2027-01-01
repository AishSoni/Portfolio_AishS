export type Triple = [number, number, number];
type Pair = [number, number];

export interface LightingExport {
  worldAsset: string;
  sun: { directionOfTravel: Triple; colorLinear: Triple; energyBlender: number }[];
  bakedLighting?: string;
}

export interface SkylineLayer {
  kind: "skyline";
  node: string;
  mask: string;
  radiusM: number;
  paletteLinear: [Triple, Triple, Triple, Triple];
  opacity: number;
  maskThresholds: Pair;
  paletteTransitions: [Pair, Pair, Pair];
  rimWeight: number;
  bottomFade: Pair;
  rootHazeGain: number;
  hasSourceAlpha: boolean;
}

export interface BackdropExport {
  layers: (SkylineLayer | { kind: "vertex-color-landscape"; node: string })[];
}

export interface BindingExport {
  nodes: Record<string, {
    node: string; type: string; binding?: unknown; pressLocalBlender?: Triple; suggestedTravelMeters?: number;
  }>;
}
