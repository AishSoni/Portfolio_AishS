import type { PerspectiveCamera, WebGLRenderer } from "three";
import type { CameraPreset, CameraPresets } from "./camera-presets";
import type { KioskEffect, KioskPresets } from "./kiosk-presets";
import type { PortfolioStore, PortfolioView, ReturnSnapshot } from "./portfolio-store";
import type { PortfolioLoading } from "./loading/portfolio-loading";
import type { MainGroup } from "./loading/asset-groups";
import type { JourneyHistory } from "./navigation/journey-history";
import type { CursorTarget } from "./ui/WorldCursor";
import { captureCameraPose, RailController, type CameraPose } from "./rail/controller";
import { defaultRailSnapMargins } from "./rail/rail-constants";
import { worldFxDefaults } from "./render-preset-constants";
import { loadRenderSettings, type PresetName, type RenderPresets, type RenderSettings } from "./render-presets";
import type { FramePacing } from "./rendering/auto-frame-pacing";
import type { MeasurePass, RenderCounters } from "./rendering/pipeline";
import type { PortfolioAssets } from "./scene/load-scene";
import { philosophyEnd, philosophyStart } from "./sections/philosophy/presentation";
import type { PhilosophyPresets } from "./sections/philosophy/presets";
import type { ProjectConsole } from "./sections/selected-work/project-console";
import { SurfaceTransition, type SurfacePresentation } from "./transitions/surface-transition";

const kioskCoverageEnd = defaultRailSnapMargins.kiosk.after;
type SurfaceOrigin = ReturnSnapshot & { pose: CameraPose; focus?: () => void };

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

export class PortfolioSession {
  readonly rail: RailController;
  settings: RenderSettings;
  camera: CameraPreset;
  kioskEffect: KioskEffect;
  philosophyPresentation: PhilosophyPresets;
  preset: PresetName;
  observer?: FrameObserver;
  benchmarkSpeedLimit?: number;
  worldSuspended = false;
  syncVisibility?: () => void;
  resetWorldInput?: () => void;
  discardRailGesture?: () => void;
  setKioskVerticalHold?: (hold: number) => void;
  syncPhilosophyPresentation?: (progress: number) => void;
  clearPhilosophyLeaves?: () => void;
  journey?: JourneyHistory;
  onContactBypass?: () => void;
  replayLoader?: () => boolean;
  replayKioskBoot?: () => boolean;
  // Section runtimes supply their existing hit target here as they are integrated.
  readHitTarget?: () => CursorTarget;
  selectedWorkConsole?: ProjectConsole;
  positionWorkbenchDialogue?: () => void;
  focusWorkbenchConfirm?: () => void;
  loadCapture?: {
    frame: () => void;
    interrupt: (reason: string) => void;
    fail: (reason: string) => void;
  };
  private holding?: MainGroup;
  private philosophyVisit = 0;
  private philosophyPreviewAt?: number;
  private returningFromResume = false;
  private contactAfterReturn = false;
  private returnFocus?: () => void;
  private surfaceView?: { origin: SurfaceOrigin; view: PortfolioView };

  constructor(
    readonly assets: PortfolioAssets, readonly store: PortfolioStore,
    readonly presets: RenderPresets, readonly cameraPresets: CameraPresets, readonly kioskPresets: KioskPresets,
    readonly philosophyPresets: PhilosophyPresets,
    readonly defaultPreset: PresetName,
    readonly loading: PortfolioLoading, preset: PresetName = defaultPreset,
    settings = loadRenderSettings(presets[preset]), camera = cameraPresets[preset],
  ) {
    this.rail = new RailController(assets.rail, loading.destination, (from, to, jump) => {
      const edge = this.rail.stopProgress("kiosk") + kioskCoverageEnd;
      if (from >= edge && to < edge && loading.status("kiosk-portraits") !== "ready") {
        this.holdGroup("kiosk-portraits", from);
        return edge;
      }
      const philosophy = this.rail.stopProgress("philosophy");
      if (this.rail.sectionActivationAllowed && (!jump || to === philosophy) &&
          loading.status("philosophy") !== "ready") {
        const { after } = defaultRailSnapMargins.philosophy;
        const low = philosophyStart(philosophy);
        const high = philosophy + after;
        if ((from < philosophy && to > from && to > low) || (from > philosophy && to < from && to < high)) {
          this.holdGroup("philosophy", from);
          return to > from ? Math.max(from, low) : Math.min(from, high);
        }
      }
      const selectedWork = this.rail.stopProgress("selected-work");
      if (this.rail.sectionActivationAllowed && (!jump || to === selectedWork) &&
          loading.status("selected-work") !== "ready") {
        const { before, after } = defaultRailSnapMargins["selected-work"];
        const low = selectedWork - before;
        const high = selectedWork + after;
        if ((from < selectedWork && to > from && to > low) ||
          (from > selectedWork && to < from && to < high)) {
          this.holdGroup("selected-work", from);
          return to > from ? Math.max(from, low) : Math.min(from, high);
        }
      }
      this.releaseHold(from);
      return to;
    });
    this.preset = preset;
    this.settings = settings;
    this.camera = camera;
    this.kioskEffect = kioskPresets[defaultPreset];
    this.philosophyPresentation = philosophyPresets;
    this.syncWorldFx();
  }

  private syncWorldFx() {
    const fx = this.assets.worldFx;
    if (!fx) return;
    Object.assign(fx.settings, worldFxDefaults, this.settings.attributes);
    fx.apply();
  }

  get atKiosk() {
    return this.rail.progress < this.rail.stopProgress("kiosk") + kioskCoverageEnd;
  }

  get benchmarking() {
    return this.benchmarkSpeedLimit !== undefined;
  }

  get atSelectedWork() {
    return this.rail.sectionActivationAllowed && this.rail.settled &&
      this.rail.progress === this.rail.stopProgress("selected-work") && this.loading.status("selected-work") === "ready";
  }

  get acceptsWorldInput() {
    const state = this.store.getState();
    return state.status === "ready" && state.loaderCleared && !state.confirmation &&
      !state.resume && !state.view && !state.returning && !state.surfaceTransition && !this.worldSuspended && !this.benchmarking;
  }

  private get acceptsNavbarInput() {
    const state = this.store.getState();
    return this.acceptsWorldInput || (state.status === "ready" && state.loaderCleared &&
      state.view?.kind === "write-up" && !!state.view.editorial && !state.confirmation && !state.resume &&
      !state.returning && !state.surfaceTransition && !this.benchmarking);
  }

  holdInput() {
    this.rail.clearInput();
    this.resetWorldInput?.();
  }

  toggleKioskLock() {
    if (!this.atKiosk || !this.acceptsWorldInput) return;
    const locked = !this.store.getState().kioskScrollLocked;
    if (locked) {
      this.rail.clearInput();
      this.discardRailGesture?.();
    }
    this.store.setState({ kioskScrollLocked: locked });
  }

  openContact() {
    if (!this.acceptsNavbarInput) return;
    this.holdInput();
    this.store.setState({ confirmation: "contact" });
  }

  confirmContact(confirmed: boolean) {
    if (this.store.getState().confirmation !== "contact") return;
    this.store.setState({ confirmation: null });
    if (!confirmed || !this.onContactBypass) return;
    if (this.store.getState().view?.kind === "write-up") {
      this.contactAfterReturn = true;
      this.journey?.close();
      return;
    }
    this.clearPhilosophy();
    this.onContactBypass();
  }

  private clearPhilosophy() {
    this.philosophyPreviewAt = undefined;
    if (this.store.getState().philosophyVisit !== null) this.store.setState({ philosophyVisit: null });
    this.clearPhilosophyLeaves?.();
  }

  previewPhilosophy(progress: number) {
    const start = philosophyStart(this.rail.stopProgress("philosophy"));
    if (!this.acceptsWorldInput || this.loading.status("philosophy") !== "ready" ||
        progress < start || progress >= philosophyEnd) return;
    if (this.philosophyPreviewAt === progress && this.rail.progress === progress &&
        !this.rail.sectionActivationAllowed) return;
    this.rail.seek(progress);
    this.philosophyPreviewAt = progress;
  }

  replayPhilosophy() {
    if (!this.acceptsWorldInput) return;
    this.clearPhilosophy();
    this.rail.seekStop("philosophy");
  }

  /** Scrubs the statement in either direction; leaves only emit at the settled stop. */
  stepPhilosophy(canActivate: boolean) {
    const { progress, settled, sectionActivationAllowed } = this.rail;
    const previewing = !sectionActivationAllowed && progress === this.philosophyPreviewAt && !this.benchmarking;
    if (!sectionActivationAllowed && !previewing) {
      this.clearPhilosophy();
      return false;
    }
    if (!previewing && this.philosophyPreviewAt !== undefined) this.clearPhilosophy();

    const stop = this.rail.stopProgress("philosophy");
    const { philosophyVisit } = this.store.getState();
    if (progress < philosophyStart(stop) || progress >= philosophyEnd) {
      if (philosophyVisit !== null) this.store.setState({ philosophyVisit: null });
      return false;
    }
    if (this.loading.status("philosophy") !== "ready") return false;

    if (canActivate) {
      if (philosophyVisit === null) this.store.setState({ philosophyVisit: ++this.philosophyVisit });
      this.syncPhilosophyPresentation?.(progress);
    }
    return !previewing && progress === stop && settled && (canActivate || philosophyVisit !== null);
  }

  openResume(mobile: boolean) {
    if (!this.acceptsNavbarInput) return;
    if (mobile && !this.journey?.open("normal", () => this.releaseResume())) return;
    this.holdInput();
    this.store.setState({ resume: mobile ? "mobile" : "desktop" });
    if (mobile) this.suspendWorld(true);
  }

  closeResume() {
    if (this.store.getState().resume === "mobile") this.journey?.close();
    else this.releaseResume();
  }

  private releaseResume() {
    const { resume, view } = this.store.getState();
    if (resume !== "mobile" || view?.kind === "write-up") {
      this.store.setState({ resume: null });
      return;
    }
    this.returningFromResume = true;
    this.store.setState({ returning: true });
    this.suspendWorld(false);
  }

  openResumeDocument() {
    const { resume, resumeDocument, view, returning } = this.store.getState();
    if (!resume || resumeDocument || returning) return;
    if (view?.kind === "write-up") {
      if (this.journey?.open("normal", () => this.store.setState({ resumeDocument: false }))) {
        this.store.setState({ resumeDocument: true });
      }
      return;
    }
    this.openView({ kind: "resume", title: "Résumé" });
  }

  /** Call at the section transition's input handoff, or immediately for a flat origin. */
  openView(view: PortfolioView, origin?: SurfaceOrigin, transition?: SurfaceTransition) {
    const { status, loaderCleared, confirmation, view: active, selection, returning } = this.store.getState();
    if (status !== "ready" || !loaderCleared || confirmation || active || returning || this.benchmarking ||
      (view.kind === "write-up" && !view.contentId)) return false;
    const snapshot = {
      section: origin?.section ?? this.rail.section, progress: origin?.progress ?? this.rail.progress,
      selection: origin ? origin.selection : selection,
    };
    if (!this.journey?.open(view.kind === "photos" ? "photos" : "normal", () => {
      this.rail.restore(snapshot.progress);
      if (origin) this.rail.applyLocalPose(origin.pose);
      transition?.reverse();
      this.returnFocus = origin?.focus;
      this.store.setState({
        returning: true, section: snapshot.section, selection: snapshot.selection, surfaceTransition: transition ?? null,
      });
      this.suspendWorld(false);
    })) return false;
    this.holdInput();
    this.store.setState({ view, returnSnapshot: snapshot, surfaceTransition: null });
    this.suspendWorld(true);
    return true;
  }

  captureSurfaceOrigin(camera: PerspectiveCamera, focus?: () => void): SurfaceOrigin {
    return {
      section: this.rail.section, progress: this.rail.progress, selection: this.store.getState().selection,
      pose: captureCameraPose(camera), focus,
    };
  }

  beginSurfaceView(view: PortfolioView, origin: SurfaceOrigin, presentation: SurfacePresentation, reduced: boolean) {
    if (!this.acceptsWorldInput || this.rail.progress !== origin.progress) return false;
    this.holdInput();
    this.surfaceView = { origin, view };
    this.store.setState({ surfaceTransition: new SurfaceTransition(presentation, origin.pose, reduced) });
    return true;
  }

  finishSurfaceView() {
    const pending = this.surfaceView;
    if (!pending) return;
    const transition = this.store.getState().surfaceTransition;
    if (this.openView(pending.view, pending.origin, transition ?? undefined)) this.surfaceView = undefined;
    else this.cancelSurfaceView();
  }

  cancelSurfaceView() {
    const pending = this.surfaceView;
    if (!pending) return;
    this.surfaceView = undefined;
    this.rail.restore(pending.origin.progress);
    this.rail.applyLocalPose(pending.origin.pose);
    this.store.setState({ surfaceTransition: null });
  }

  finishReturn() {
    if (!this.store.getState().returning) return;
    const closeResume = this.returningFromResume;
    this.returningFromResume = false;
    this.store.setState({
      view: null, returnSnapshot: null, returning: false, surfaceTransition: null, ...(closeResume ? { resume: null } : {}),
    });
    const focus = this.returnFocus;
    this.returnFocus = undefined;
    if (this.contactAfterReturn) {
      this.contactAfterReturn = false;
      this.clearPhilosophy();
      this.onContactBypass?.();
      return;
    }
    if (focus) requestAnimationFrame(focus);
    if (this.store.getState().resume === "mobile") this.suspendWorld(true);
  }

  markSwipeReady() {
    if (this.store.getState().swipeReady) return;
    this.store.setState({ swipeReady: true });
    this.loading.record?.({ type: "swipe-ready" });
  }

  setSettings(settings: RenderSettings, preset = this.preset) {
    const lightingChanged = this.settings.bakedLighting !== settings.bakedLighting;
    this.loadCapture?.interrupt("Graphics settings changed.");
    this.settings = settings;
    this.preset = preset;
    this.syncWorldFx();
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
      console.error("[Portfolio] Could not load baked lighting.", error);
      this.store.setState({ bakedLighting: "failed" });
    });
  }

  private holdGroup(group: MainGroup, position: number) {
    if (this.holding === group) return;
    this.releaseHold(position);
    this.holding = group;
    this.loading.record?.({ type: "hold-start", group, position });
  }

  releaseHold(position = this.rail.progress, group = this.holding) {
    if (group !== this.holding) return;
    if (!this.holding) return;
    this.loading.record?.({ type: "hold-end", group: this.holding, position });
    this.holding = undefined;
  }

  // A later flat view can keep control even if the retained WebGL world recovers.
  suspendWorld(suspend: boolean) {
    this.worldSuspended = suspend;
    this.syncVisibility?.();
  }
}
