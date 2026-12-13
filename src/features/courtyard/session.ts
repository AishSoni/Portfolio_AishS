import type { WebGLRenderer } from "three";
import type { CameraPreset, CameraPresets } from "./camera-presets";
import type { CourtyardStore } from "./courtyard-store";
import { RailController } from "./rail/controller";
import { loadRenderSettings, type PresetName, type RenderPresets, type RenderSettings } from "./render-presets";
import type { FramePacing } from "./rendering/auto-frame-pacing";
import type { MeasurePass, RenderCounters } from "./rendering/pipeline";
import type { CourtyardAssets } from "./scene/load-scene";

export interface ObservedFrame extends RenderCounters {
  now: number;
  elapsedMs: number;
  cpuMs: number;
  width: number;
  height: number;
  fov: number;
  pacing: FramePacing;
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
  camera: CameraPreset;
  preset: PresetName;
  observer?: FrameObserver;
  benchmarking = false;
  worldSuspended = false;
  syncVisibility?: () => void;
  private syncLighting?: () => void;

  constructor(
    readonly assets: CourtyardAssets, readonly store: CourtyardStore,
    readonly presets: RenderPresets, readonly cameraPresets: CameraPresets, readonly defaultPreset: PresetName,
  ) {
    this.rail = new RailController(assets.rail);
    this.preset = defaultPreset;
    this.settings = loadRenderSettings(presets[defaultPreset]);
    this.camera = cameraPresets[defaultPreset];
  }

  setSettings(settings: RenderSettings, preset = this.preset) {
    const lightingChanged = this.settings.bakedLighting !== settings.bakedLighting ||
      this.settings.bakedLightingTuning !== settings.bakedLightingTuning;
    this.settings = settings;
    this.preset = preset;
    if (lightingChanged) this.syncLighting?.();
  }

  connectLighting() {
    let active = true;
    let pending = false;
    let lighting: Awaited<ReturnType<CourtyardAssets["loadLighting"]>> | undefined;
    this.syncLighting = () => {
      const { lampGain } = this.settings.bakedLightingTuning;
      if (!this.settings.bakedLighting) {
        lighting?.apply(false);
        this.store.setState({ bakedLighting: "off" });
        return;
      }
      if (lighting) {
        lighting.lampGain.value = lampGain;
        lighting.apply(true);
        this.store.setState({ bakedLighting: "on" });
        return;
      }
      this.store.setState({ bakedLighting: "loading" });
      if (pending) return;
      pending = true;
      this.assets.loadLighting().then((loaded) => {
        pending = false;
        if (!active) {
          loaded.dispose();
          return;
        }
        lighting = loaded;
        this.syncLighting?.();
      }).catch((error: unknown) => {
        pending = false;
        if (!active || !this.settings.bakedLighting) return;

        console.error("[Courtyard] Could not load baked lighting.", error);
        this.store.setState({ bakedLighting: "failed" });
      });
    };
    this.syncLighting();
    return () => {
      active = false;
      this.syncLighting = undefined;
      lighting?.dispose();
    };
  }

  // A later flat view can keep control even if the retained WebGL world recovers.
  suspendWorld(suspend: boolean) {
    this.worldSuspended = suspend;
    this.syncVisibility?.();
  }
}
