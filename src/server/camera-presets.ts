import { cameraLimits, type CameraPreset, type FovKey } from "../features/courtyard/camera-presets";
import { cameraPresetFile } from "../features/courtyard/courtyard-constants";
import {
  defaultRailSnapMargins, railSnapMarginLimits, stopIds, type RailSnapMargins,
} from "../features/courtyard/rail/rail-constants";
import { cameraPresetPath } from "./preset-constants";
import { bounded, createPresetStore, object } from "./preset-store";

function parseSnapMargins(value: unknown): RailSnapMargins {
  if (value === undefined) return defaultRailSnapMargins;
  const margins = object(value, "snapMargins");
  const { min, max } = railSnapMarginLimits;
  return Object.fromEntries(stopIds.map((id) => {
    const defaults = defaultRailSnapMargins[id];
    if (margins[id] === undefined) return [id, defaults];
    const path = `snapMargins.${id}`;
    const stop = object(margins[id], path);
    return [id, {
      before: stop.before === undefined ? defaults.before : bounded(stop.before, `${path}.before`, min, max),
      after: stop.after === undefined ? defaults.after : bounded(stop.after, `${path}.after`, min, max),
    }];
  })) as RailSnapMargins;
}

function parseFovKeys(value: unknown, legacyFov: unknown): FovKey[] {
  const { min, max } = cameraLimits.verticalFov;
  if (value === undefined) {
    if (legacyFov === undefined || legacyFov === null) return [];
    const fov = bounded(legacyFov, "verticalFov", min, max);
    return [{ u: 0, fov }, { u: 1, fov }];
  }
  if (!Array.isArray(value) || value.length > cameraLimits.maxFovKeys) {
    throw new Error(`fovKeys must be an array of up to ${cameraLimits.maxFovKeys} keys.`);
  }
  const keys = value.map((entry, index) => {
    const path = `fovKeys[${index}]`;
    const key = object(entry, path);
    return { u: bounded(key.u, `${path}.u`, 0, 1), fov: key.fov === null ? null : bounded(key.fov, `${path}.fov`, min, max) };
  }).sort((a, b) => a.u - b.u);
  if (keys.some((key, index) => key.u === keys[index - 1]?.u)) throw new Error("FoV keys must have unique positions.");
  return keys;
}

export function parseCameraPreset(value: unknown): CameraPreset {
  const preset = object(value, "Camera preset");
  return {
    speed: bounded(preset.speed, "speed", cameraLimits.speed.min, cameraLimits.speed.max),
    snapMargins: parseSnapMargins(preset.snapMargins),
    fovKeys: parseFovKeys(preset.fovKeys, preset.verticalFov),
  };
}

export const { read: readCameraPresets, save: saveCameraPreset } =
  createPresetStore(() => cameraPresetPath, cameraPresetFile, parseCameraPreset);
