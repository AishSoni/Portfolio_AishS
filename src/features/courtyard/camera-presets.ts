import type { RailSnapMargins } from "./rail/rail-constants";
import type { PresetName } from "./render-presets";

export const cameraLimits = {
  speed: { min: 0.5, max: 15, step: 0.1 },
  verticalFov: { min: 20, max: 100, step: 0.1 },
  maxFovKeys: 128,
} as const;

export type FovKey = Readonly<{ u: number; fov: number | null }>;

export type CameraPreset = Readonly<{
  speed: number;
  snapMargins: RailSnapMargins;
  fovKeys: readonly FovKey[];
}>;

export type CameraPresets = Record<PresetName, CameraPreset>;
