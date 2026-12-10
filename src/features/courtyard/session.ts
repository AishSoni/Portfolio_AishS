import type { WebGLRenderer } from "three";
import type { CourtyardStore } from "./courtyard-store";
import { RailController } from "./rail/controller";
import { loadRenderSettings, type PresetName, type RenderPresets, type RenderSettings } from "./render-presets";
import type { MeasurePass, RenderCounters } from "./rendering/pipeline";
import type { CourtyardAssets } from "./scene/load-scene";

export interface ObservedFrame extends RenderCounters {
  now: number;
  elapsedMs: number;
  cpuMs: number;
  width: number;
  height: number;
  fov: number;
}

export interface FrameObserver {
  beforeFrame: () => void;
  measure: MeasurePass;
  afterFrame: (frame: ObservedFrame) => void;
  paused: (reason: string) => void;
  connect: (gl: WebGLRenderer) => () => void;
}

export class CourtyardSession {
  readonly rail: RailController;
  settings: RenderSettings;
  observer?: FrameObserver;
  benchmarking = false;
  worldSuspended = false;
  syncVisibility?: () => void;

  constructor(
    readonly assets: CourtyardAssets, readonly store: CourtyardStore,
    readonly presets: RenderPresets, readonly defaultPreset: PresetName,
  ) {
    this.rail = new RailController(assets.rail);
    this.settings = loadRenderSettings(presets[defaultPreset]);
  }

  // A later flat view can keep control even if the retained WebGL world recovers.
  suspendWorld(suspend: boolean) {
    this.worldSuspended = suspend;
    this.syncVisibility?.();
  }
}
