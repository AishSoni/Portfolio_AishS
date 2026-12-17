import type { WebGLRenderer } from "three";
import type { CameraPreset, CameraPresets } from "./camera-presets";
import type { CourtyardStore } from "./courtyard-store";
import type { CourtyardLoading } from "./loading/courtyard-loading";
import { RailController } from "./rail/controller";
import { defaultRailSnapMargins } from "./rail/rail-constants";
import { loadRenderSettings, type PresetName, type RenderPresets, type RenderSettings } from "./render-presets";
import type { FramePacing } from "./rendering/auto-frame-pacing";
import type { MeasurePass, RenderCounters } from "./rendering/pipeline";
import type { CourtyardAssets } from "./scene/load-scene";

const kioskCoverageEnd = defaultRailSnapMargins.kiosk.after;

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
  loadCapture?: {
    frame: () => void;
    interrupt: (reason: string) => void;
    fail: (reason: string) => void;
  };
  private holding = false;

  constructor(
    readonly assets: CourtyardAssets, readonly store: CourtyardStore,
    readonly presets: RenderPresets, readonly cameraPresets: CameraPresets, readonly defaultPreset: PresetName,
    readonly loading: CourtyardLoading, preset: PresetName = defaultPreset,
    settings = loadRenderSettings(presets[preset]), camera = cameraPresets[preset],
  ) {
    this.rail = new RailController(assets.rail, loading.destination, (from, to) => {
      const edge = this.rail.stopProgress("kiosk") + kioskCoverageEnd;
      if (from >= edge && to < edge && loading.status("kiosk-portraits") !== "ready") {
        if (!this.holding) loading.record({ type: "hold-start", group: "kiosk-portraits", position: from });
        this.holding = true;
        return edge;
      }
      if (to > from) this.releaseHold(from);
      return to;
    });
    this.preset = preset;
    this.settings = settings;
    this.camera = camera;
  }

  get atKiosk() {
    return this.rail.progress < this.rail.stopProgress("kiosk") + kioskCoverageEnd;
  }

  setSettings(settings: RenderSettings, preset = this.preset) {
    const lightingChanged = this.settings.bakedLighting !== settings.bakedLighting;
    this.loadCapture?.interrupt("Graphics settings changed.");
    this.settings = settings;
    this.preset = preset;
    if (lightingChanged) this.syncLighting();
  }

  syncLighting() {
    if (!this.settings.bakedLighting) {
      this.loading.lighting?.apply(false);
      this.store.setState({ bakedLighting: "off" });
      return;
    }
    this.store.setState({ bakedLighting: this.loading.status("baked-lighting") === "ready" ? "on" : "loading" });
    void this.loading.requestLighting().catch((error: unknown) => {
      if (!this.settings.bakedLighting) return;
      console.error("[Courtyard] Could not load baked lighting.", error);
      this.store.setState({ bakedLighting: "failed" });
    });
  }

  releaseHold(position = this.rail.progress) {
    if (!this.holding) return;
    this.holding = false;
    this.loading.record({ type: "hold-end", group: "kiosk-portraits", position });
  }

  // A later flat view can keep control even if the retained WebGL world recovers.
  suspendWorld(suspend: boolean) {
    this.worldSuspended = suspend;
    this.syncVisibility?.();
  }
}
