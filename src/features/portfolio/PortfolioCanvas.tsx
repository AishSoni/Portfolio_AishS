"use client";

import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { Component, useCallback, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { PerspectiveCamera, WebGLRenderer, type WebGLRendererParameters } from "three";
import { canvasRecoveryTimeoutMs, canvasRendererOptions, canvasStartupTimeoutMs } from "./canvas-constants";
import type { PortfolioSession } from "./session";
import { connectRailInput } from "./rail/input";
import { createFrameLoop } from "./rendering/frame-loop";
import { createPipeline, type RenderCounters } from "./rendering/pipeline";
import { kioskBootSeenInSession, markKioskBootSeenInSession } from "./rendering/kiosk-boot";
import { createKioskDisplay, type KioskDisplay } from "./rendering/passes/kiosk-display";
import { createGpuBacklogProbe } from "./rendering/webgl/backlog";
import { createKioskInteraction, type KioskInteraction } from "./sections/kiosk/kiosk-interaction";
import type { KioskIntroductionPlayback } from "./sections/kiosk/kiosk-introduction";
import { philosophyEnd, philosophyReadingSnaps } from "./sections/philosophy/presentation";
import { createSakuraLeaves } from "./sections/philosophy/sakura-leaves";
import { createProjectDisplays } from "./sections/selected-work/project-displays";
import { createProjectConsole } from "./sections/selected-work/project-console";
import { createProjectHandoff } from "./sections/selected-work/project-handoff";
import { ProjectOpeningPreview } from "./sections/selected-work/ProjectWriteUp";
import { projectSlots, type WorkbenchProp } from "./sections/selected-work/content";

const diagnostics = process.env.PORTFOLIO_DEV_ENABLED === "1";
const mobileKioskQuery = "(max-width: 767px)";

function WorldRuntime({ session, world, attempt, failStartup, introduction }: {
  session: PortfolioSession; world: RefObject<HTMLDivElement | null>; attempt: number;
  failStartup: (message?: string) => void;
  introduction: KioskIntroductionPlayback;
}) {
  // A positive priority hands ownership of rendering to the manual pipeline.
  const renderFrame = useRef<(() => void) | undefined>(undefined);
  useFrame(() => renderFrame.current?.(), 1);
  const root = useThree((state) => state.get);

  useEffect(() => {
    const { gl, advance, camera: activeCamera } = root();
    const surface = world.current;
    if (!(activeCamera instanceof PerspectiveCamera) || !surface) return;
    const camera = activeCamera;
    const mobile = matchMedia(mobileKioskQuery);
    const portrait = matchMedia("(orientation: portrait)");
    const canvas = gl.domElement;
    const context = gl.getContext();
    const { rail, store, loading } = session;
    const philosophyStart = rail.stopProgress("philosophy");
    const fx = session.assets.worldFx;
    loading.invalidateRenderer();
    store.setState({ swipeReady: false });
    let display: KioskDisplay | undefined;
    let kiosk: KioskInteraction | undefined;
    let leaves: ReturnType<typeof createSakuraLeaves> | undefined;
    let workbenchDisplays: ReturnType<typeof createProjectDisplays> | undefined;
    let projectHandoff: ReturnType<typeof createProjectHandoff> | undefined;
    let bootSeen = kioskBootSeenInSession();
    let wasAtKiosk = session.atKiosk;
    let pipeline = createPipeline(gl, session.assets.aoStrength);
    let gpu = true;
    let failed = false;
    let needsValidation = true;
    let hasValidatedFrame = false;
    let compilation: { cel: boolean; baked: boolean; finished: boolean } | undefined;
    let lastDraw: { settings: typeof session.settings; size: RootState["size"] } | undefined;
    let lastTravelProgress = rail.progress;
    let travelPending = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let connected = session.observer;
    let disconnect = connected?.connect(gl);

    function philosophySpeedZone() {
      const { scrollSpeed } = session.philosophyPresentation[portrait.matches ? "Mobile" : "Desktop"];
      return scrollSpeed === 100 ? undefined : { start: philosophyStart, end: philosophyEnd, ratio: scrollSpeed / 100 };
    }

    const input = connectRailInput(
      surface, rail,
      () => !document.hidden && session.acceptsWorldInput,
      () => session.camera.speed,
      () => kiosk,
      () => mobile.matches && session.atKiosk && store.getState().kioskScrollLocked,
      philosophySpeedZone,
      () => session.selectedWorkConsole,
    );

    function disposeKiosk() {
      kiosk?.reset();
      kiosk = undefined;
      display?.dispose();
      display = undefined;
    }

    function disposePhilosophy() {
      leaves?.dispose();
      leaves = undefined;
    }

    function closeWorkbenchUi() {
      projectHandoff?.cancel();
      const { selectedWorkActive, workbenchDialogue } = store.getState();
      if (selectedWorkActive || workbenchDialogue) {
        store.setState({ selectedWorkActive: false, workbenchDialogue: null });
        session.selectedWorkConsole?.cancel();
        session.selectedWorkConsole?.focusKey();
      }
    }

    function disposeWorkbench() {
      closeWorkbenchUi();
      session.cancelSurfaceView();
      session.selectedWorkConsole?.dispose();
      session.selectedWorkConsole = undefined;
      workbenchDisplays?.dispose();
      workbenchDisplays = projectHandoff = undefined;
    }

    function prepareWorkbench() {
      const prepared = loading.selectedWork;
      if (!prepared) throw new Error("Missing prepared Selected Work assets.");
      const { copy, displays } = prepared;
      const foreground = session.assets.foreground.map((model) => model.scene);
      const previews = createProjectDisplays(gl, displays, copy, session.assets.aoStrength);
      workbenchDisplays = previews;
      const enabled = () => !document.hidden && session.atSelectedWork && session.acceptsWorldInput &&
        store.getState().selectedWorkActive;
      const handoff = createProjectHandoff(session, camera, enabled, input.reducedMotion, (project, detail) => {
        const slot = projectSlots.find((slot) => copy.slots[slot].id === project.id)!;
        const display = previews.displays[slot];
        previews.show(project.id, true);
        const cover = display.coverImage();
        return {
          cover,
          surface: {
            geometry: display.geometry,
            approach: "fill-height",
            opening: <ProjectOpeningPreview slot={slot} title={project.title} liveUrl={detail.liveUrl}
              preview={project.preview} cover={cover} />,
          },
        };
      });
      projectHandoff = handoff;
      function dialogue(prop?: WorkbenchProp) {
        const current = store.getState().workbenchDialogue;
        const next = prop && prop !== current ? prop : null;
        if (next !== current) store.setState({ workbenchDialogue: next });
      }
      session.selectedWorkConsole = createProjectConsole(surface!, camera, foreground, prepared.console, enabled,
        (slot) => {
          const project = copy.slots[slot];
          if (store.getState().selection === project.id) return;
          handoff.cancel();
          store.setState({ selection: project.id });
        },
        () => {
          const project = Object.values(copy.slots).find(({ id }) => id === store.getState().selection);
          if (project) void handoff.confirm(project);
        }, dialogue);
    }

    function warmKiosk(copyMix: number) {
      if (!loading.portraits) throw new Error("Missing decoded kiosk portraits.");
      const { kiosk: bindings, foreground } = session.assets;
      const { kioskVerticalHold, kioskSolarpunk } = store.getState();
      display = createKioskDisplay(gl, bindings, loading.portraits, introduction, session.kioskEffect, fx);
      display.warm(copyMix, kioskVerticalHold, kioskSolarpunk, !bootSeen);
      fx?.setScreenPower(display.glow);
      kiosk = createKioskInteraction(surface!, camera, foreground.map((model) => model.scene), bindings,
        () => session.atKiosk && session.acceptsWorldInput && store.getState().swipeReady && !document.hidden,
        () => display,
        () => {
          if (mobile.matches && !rail.kioskCloseup && session.atKiosk) rail.openKiosk(input.reducedMotion());
        },
        kioskVerticalHold,
        (hold) => store.setState({ kioskVerticalHold: hold }),
        () => store.setState((state) => ({ kioskSolarpunk: !state.kioskSolarpunk })),
      );
    }

    function fail(message: string) {
      failed = true;
      loop.stop();
      rail.clearInput();
      input.reset();
      disposeWorkbench();
      session.observer?.paused(message);
      if (hasValidatedFrame) session.loadCapture?.fail(message);
      clearTimeout(timeout);
      if (hasValidatedFrame) store.setState({ status: "failed", message });
      else failStartup(message);
    }

    const loop = createFrameLoop(() => session.settings, () => session.preset, (now, elapsedMs, pacing) => {
      if (store.getState().status === "failed") {
        loop.stop();
        return;
      }
      if (document.hidden || !gpu || failed) return;
      const observer = session.observer;
      if (connected !== observer) {
        disconnect?.();
        connected = observer;
        disconnect = connected?.connect(gl);
      }
      const { settings } = session;
      const { size, viewport, setDpr } = root();
      if (size.width < 1 || size.height < 1) return;
      const start = observer ? performance.now() : 0;
      const validating = needsValidation;
      const preparingKiosk = !display && loading.status("kiosk-portraits") === "prepared";
      const preparingPhilosophy = loading.status("philosophy") === "prepared";
      const preparingWorkbench = loading.status("selected-work") === "prepared" &&
        (loading.destination === "selected-work" || (!validating && !preparingKiosk && !preparingPhilosophy));
      let shaderError = false;
      const original = gl.debug.onShaderError;
      if (validating || preparingKiosk || preparingPhilosophy || preparingWorkbench) {
        gl.debug.onShaderError = (...args) => {
          shaderError = true;
          if (original) original(...args);
          else console.error(`[Portfolio WebGL #${attempt}] Shader compilation failed.`, {
            program: context.getProgramInfoLog(args[1]),
            vertex: context.getShaderInfoLog(args[2]),
            fragment: context.getShaderInfoLog(args[3]),
          });
        };
      }
      try {
        if (viewport.dpr !== settings.dpr) setDpr(settings.dpr);
        const usingBaked = settings.bakedLighting && loading.prepareLighting(gl);
        if (validating && settings.bakedLighting && loading.initialBaked && !usingBaked) return;
        let philosophyError: unknown;
        let workbenchError: unknown;
        if (preparingWorkbench && !workbenchDisplays) {
          try {
            loading.record?.({ type: "renderer-start", group: "selected-work" });
            prepareWorkbench();
          } catch (error) {
            workbenchError = error;
          }
        }
        if (preparingPhilosophy && !leaves) {
          try {
            if (!loading.philosophy) throw new Error("Missing prepared Philosophy assets.");
            loading.record?.({ type: "renderer-start", group: "philosophy" });
            leaves = createSakuraLeaves(session.assets.scene, loading.philosophy.canopy);
          } catch (error) {
            philosophyError = error;
          }
        }
        if (validating && gl.extensions.has("KHR_parallel_shader_compile")) {
          if (compilation?.cel !== settings.cel || compilation.baked !== usingBaked) {
            loading.lighting?.apply(usingBaked);
            compilation = { cel: settings.cel, baked: usingBaked, finished: false };
            const pending = compilation;
            // Let the driver compile the world shaders before the first draw needs their uniforms.
            void pipeline.compileWorld(session.assets.scene, camera, settings).then(() => {
              pending.finished = true;
            });
          }
          if (!compilation.finished) return;
        }
        const lightingFirstUse = usingBaked && loading.status("baked-lighting") === "prepared";
        let warm = false;
        let kioskError: unknown;
        if (preparingKiosk) {
          try {
            warm = loading.preparePortraits(gl);
          } catch (error) {
            kioskError = error;
          }
        }
        const reducedMotion = input.reducedMotion();
        // Hold the first validated image behind the loader, including during its fade.
        // Continue required uploads and redraw if the prepared scene or viewport changes.
        const { status, loaderCleared, returning } = store.getState();
        if (!loaderCleared && !validating && !warm && !kioskError && !lightingFirstUse && !preparingPhilosophy && !preparingWorkbench &&
          !returning && !session.benchmarking && lastTravelProgress === rail.progress &&
          lastDraw?.settings === settings && lastDraw.size === size) return;
        fx?.advance(elapsedMs / 1000, reducedMotion);
        if (loading.lighting) {
          loading.lighting.aoStrength.value = settings.bakedLightingTuning.aoStrength;
          loading.lighting.lampGain.value = settings.bakedLightingTuning.lampGain;
          loading.lighting.apply(usingBaked);
        }
        if (!validating) observer?.beforeFrame();
        if (!mobile.matches && rail.kioskCloseup) rail.resetKiosk();
        const worldActive = session.acceptsWorldInput || session.benchmarking;
        if (!validating && worldActive) {
          const { speed, snapMargins } = session.camera;
          if (!rail.stepKiosk(elapsedMs / 1000, reducedMotion)) {
            const speedLimit = session.benchmarkSpeedLimit;
            rail.step(elapsedMs / 1000, speedLimit === undefined ? speed : Math.min(speed, speedLimit),
              snapMargins, philosophySpeedZone(),
              !reducedMotion && !session.benchmarking && loading.status("philosophy") === "ready"
                ? philosophyReadingSnaps : undefined);
          }
        }
        if (!validating && !preparingPhilosophy) {
          const emitting = session.stepPhilosophy(worldActive);
          const philosophyPreset = session.philosophyPresentation[size.height >= size.width ? "Mobile" : "Desktop"];
          leaves?.step(elapsedMs / 1000, emitting, philosophyPreset.sakura);
        }
        const atKiosk = session.atKiosk;
        const leftKiosk = wasAtKiosk && !atKiosk;
        if (leftKiosk) {
          input.resetKiosk();
          rail.resetKiosk();
        }
        wasAtKiosk = atKiosk;
        const { kioskActive, kioskTextOnGlass, kioskScrollLocked, kioskVerticalHold, kioskSolarpunk } = store.getState();
        const textOnGlass = mobile.matches && rail.kioskTextOnGlass;
        if (kioskActive !== atKiosk || kioskTextOnGlass !== textOnGlass ||
          (kioskScrollLocked && (!atKiosk || !mobile.matches))) {
          store.setState({ kioskActive: atKiosk, kioskTextOnGlass: textOnGlass,
            kioskScrollLocked: kioskScrollLocked && atKiosk && mobile.matches });
        }
        const surfaceTransition = store.getState().surfaceTransition;
        const aspect = size.width / size.height;
        const seconds = Math.min(0.05, elapsedMs / 1000);
        surfaceTransition?.advanceCamera(rail, seconds, reducedMotion);
        rail.apply(camera, session.camera.fovKeys, aspect,
          mobile.matches && atKiosk ? session.assets.kiosk.bounds : undefined, loading.selectedWork?.bounds);
        if (!session.atSelectedWork || !session.acceptsWorldInput) closeWorkbenchUi();
        workbenchDisplays?.show(store.getState().selection, !!store.getState().surfaceTransition);
        session.selectedWorkConsole?.step(seconds, reducedMotion);
        const copyMix = mobile.matches ? rail.kioskHandoff : 1;
        if (atKiosk && session.acceptsWorldInput) {
          kiosk?.step(elapsedMs / 1000, reducedMotion, display?.ledPowers());
        }
        const frame: { counters?: RenderCounters } = {};
        let startedBoot = false;
        if (validating) loading.record?.({ type: "renderer-start", group: "world" });
        renderFrame.current = () => {
          frame.counters = pipeline.render(session.assets.scene, camera, settings, observer?.measure, () => {
            if (warm) {
              try {
                warmKiosk(copyMix);
                const error = context.getError();
                if (shaderError || error !== context.NO_ERROR) {
                  throw new Error(`Kiosk pass validation failed (GL 0x${error.toString(16)}).`);
                }
              } catch (error) {
                kioskError = error;
                disposeKiosk();
                shaderError = false;
              }
            }
            if (display) {
              // Warming makes the display ready for the loader; only the completed handoff starts playback.
              if (status === "ready" && loaderCleared && atKiosk && !bootSeen) {
                display.beginBoot(reducedMotion);
                startedBoot = true;
              }
              if (atKiosk && session.acceptsWorldInput && display.introductionVisible) {
                introduction.advance(elapsedMs, reducedMotion);
              }
              if (startedBoot || (!warm && (atKiosk || leftKiosk || display.booting))) {
                display.render(startedBoot ? 0 : elapsedMs / 1000, copyMix, session.kioskEffect,
                  kioskVerticalHold, kioskSolarpunk, kiosk?.disturbanceProgress ?? 1,
                  atKiosk && worldActive && !reducedMotion, reducedMotion);
              }
            }
            fx?.setScreenPower(display?.glow ?? 0.35);
          });
        };
        advance(now / 1000, !!observer);
        const { counters } = frame;
        if (context.isContextLost()) return;
        session.positionWorkbenchDialogue?.();
        lastDraw = { settings, size };
        if (kioskError) {
          console.error("[Portfolio] Could not prepare the kiosk.", kioskError);
          loading.failed("kiosk-portraits");
          if (atKiosk || (!store.getState().loaderCleared && loading.requiresSwipeReady)) {
            store.setState({ status: "failed", message: "The kiosk could not be prepared. Retry to open the portfolio." });
            return;
          }
        }
        if (validating || lightingFirstUse || warm || preparingPhilosophy || preparingWorkbench) {
          const error = context.getError();
          if (shaderError || error !== context.NO_ERROR) {
            const validationError = new Error(
              `Frame validation failed (${shaderError ? "shader error, " : ""}GL 0x${error.toString(16)}).`,
            );
            if (!validating && !lightingFirstUse && !warm && preparingWorkbench && !preparingPhilosophy) {
              workbenchError ??= validationError;
            } else if (!validating && !lightingFirstUse && !warm && preparingPhilosophy && !preparingWorkbench) {
              philosophyError ??= validationError;
            } else throw validationError;
          }
        }
        if (preparingPhilosophy) {
          if (philosophyError) {
            console.error("[Portfolio] Could not prepare Philosophy.", philosophyError);
            disposePhilosophy();
            loading.failed("philosophy");
            if (loading.destination === "philosophy" && !loaderCleared) {
              fail("Philosophy could not be prepared. Retry to open the portfolio.");
              return;
            }
          } else {
            leaves?.clear();
            loading.record?.({ type: "renderer-end", group: "philosophy" });
            loading.ready("philosophy");
            session.releaseHold(rail.progress, "philosophy");
          }
        }
        if (preparingWorkbench) {
          if (workbenchError) {
            console.error("[Portfolio] Could not prepare Selected Work.", workbenchError);
            disposeWorkbench();
            loading.failed("selected-work");
            if (loading.destination === "selected-work" && !loaderCleared) {
              fail("Selected Work could not be prepared. Retry to open the portfolio.");
              return;
            }
          } else {
            loading.record?.({ type: "renderer-end", group: "selected-work" });
            loading.ready("selected-work");
            session.releaseHold(rail.progress, "selected-work");
          }
        }
        if (startedBoot) {
          bootSeen = true;
          markKioskBootSeenInSession();
        }
        if (lightingFirstUse) {
          loading.ready("baked-lighting");
          store.setState({ bakedLighting: "on" });
        }
        if (warm && display && kiosk) {
          loading.ready("kiosk-portraits");
          session.markSwipeReady();
          session.releaseHold(rail.progress, "kiosk-portraits");
        }
        if (validating) {
          if (store.getState().status === "recovering" && atKiosk && !display) return;
          needsValidation = false;
          hasValidatedFrame = true;
          if (diagnostics) console.info(`[Portfolio WebGL #${attempt}] Validated ${
            store.getState().status === "recovering" ? "restored" : "first"
          } frame.`, { buffer: [context.drawingBufferWidth, context.drawingBufferHeight], dpr: settings.dpr });
          loading.record?.({ type: "renderer-end", group: "world" });
          loading.ready("world");
          loading.record?.({ type: "first-view" });
          store.setState({ status: "ready", message: "", section: rail.section });
          loading.record?.({ type: "controls-enabled" });
          if (session.worldSuspended) loop.stop();
        } else if (store.getState().section !== rail.section) {
          store.setState({ section: rail.section });
        }
        const finishingReturn = store.getState().returning;
        if (surfaceTransition) {
          if (surfaceTransition.transfer(camera, size.width, size.height, seconds)) {
            if (finishingReturn) session.finishReturn();
            else session.finishSurfaceView();
          }
        } else if (finishingReturn) session.finishReturn();
        if (session.atSelectedWork && session.acceptsWorldInput && !store.getState().selectedWorkActive) {
          store.setState({ selectedWorkActive: true });
        }
        if (!finishingReturn && session.acceptsWorldInput) {
          travelPending ||= lastTravelProgress !== rail.progress || !rail.settled;
          if (travelPending && rail.settled) {
            session.journey?.settle(rail.section);
            travelPending = false;
          }
        } else {
          travelPending = false;
        }
        lastTravelProgress = rail.progress;
        if (observer && counters && !validating) {
          observer.afterFrame({
            ...counters, now, elapsedMs, cpuMs: performance.now() - start,
            width: size.width, height: size.height, fov: camera.fov, pacing,
          });
        }
        session.loadCapture?.frame();
        return true;
      } catch (error) {
        console.error(`[Portfolio WebGL #${attempt}] ${validating ? "First frame" : "Render"} failed.`, {
          status: store.getState().status,
          viewport: [size.width, size.height], dpr: settings.dpr, cel: settings.cel, bloom: settings.bloom, error,
        });
        fail("The portfolio could not render. Retry to reopen this view.");
      } finally {
        renderFrame.current = undefined;
        gl.debug.onShaderError = original;
      }
    }, "fenceSync" in context ? createGpuBacklogProbe(context) : undefined);

    function syncVisibility() {
      if (document.hidden || (session.worldSuspended && !needsValidation)) {
        loop.stop();
        rail.clearInput();
        input.reset();
        closeWorkbenchUi();
        session.observer?.paused(document.hidden ? "The tab was hidden." : "The world was suspended.");
        session.loadCapture?.interrupt(document.hidden ? "The tab was hidden." : "The world was suspended.");
      } else if (gpu && !failed) {
        loop.start();
      }
    }

    function lost(event?: Event) {
      event?.preventDefault();
      if (!gpu || failed || store.getState().status === "failed") return;
      if (diagnostics) console.warn(`[Portfolio WebGL #${attempt}] Context lost.`, {
        status: store.getState().status, detail: (event as WebGLContextEvent | undefined)?.statusMessage,
      });
      gpu = false;
      loop.stop();
      rail.clearInput();
      input.reset();
      session.observer?.paused("The WebGL context was lost.");
      session.loadCapture?.interrupt("The WebGL context was lost.");
      loading.invalidateRenderer();
      store.setState({ swipeReady: false });
      disconnect?.();
      disconnect = connected = undefined;
      disposeKiosk();
      disposePhilosophy();
      disposeWorkbench();
      pipeline.dispose();
      store.setState(({ contextVersion }) => ({
        status: "recovering", message: "Restoring the portfolio…", contextVersion: contextVersion + 1,
      }));
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        console.error(`[Portfolio WebGL #${attempt}] Context restoration timed out after ${canvasRecoveryTimeoutMs} ms.`);
        fail("The WebGL context did not recover. Retry to reopen this view.");
      }, canvasRecoveryTimeoutMs);
    }

    function restored() {
      if (failed) return;
      if (diagnostics) console.info(`[Portfolio WebGL #${attempt}] Context restored; validating a new frame.`);
      clearTimeout(timeout);
      pipeline = createPipeline(gl, session.assets.aoStrength);
      compilation = undefined;
      needsValidation = true;
      gpu = true;
      syncVisibility();
    }

    session.syncVisibility = syncVisibility;
    session.resetWorldInput = input.reset;
    session.discardRailGesture = input.discardRailGesture;
    session.readHitTarget = () => session.selectedWorkConsole?.cursor() ?? kiosk?.cursor() ?? null;
    session.setKioskVerticalHold = (hold) => kiosk?.setHold(hold);
    session.clearPhilosophyLeaves = () => leaves?.clear();
    session.replayKioskBoot = () => {
      if (!display || !session.atKiosk) return false;
      display.beginBoot(input.reducedMotion(), true);
      return true;
    };
    document.addEventListener("visibilitychange", syncVisibility);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    if (context.isContextLost()) lost();
    syncVisibility();
    return () => {
      loop.stop();
      clearTimeout(timeout);
      disconnect?.();
      input.dispose();
      disposeKiosk();
      disposePhilosophy();
      disposeWorkbench();
      pipeline.dispose();
      fx?.reset();
      session.syncVisibility = undefined;
      session.resetWorldInput = undefined;
      session.discardRailGesture = undefined;
      session.readHitTarget = undefined;
      session.setKioskVerticalHold = undefined;
      session.clearPhilosophyLeaves = undefined;
      session.replayKioskBoot = undefined;
      document.removeEventListener("visibilitychange", syncVisibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [session, world, root, attempt, failStartup, introduction]);
  return null;
}

class CanvasErrorBoundary extends Component<{ fail: () => void; attempt: number; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(`[Portfolio WebGL #${this.props.attempt}] Canvas startup failed.`, error);
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function PortfolioCanvas({
  session, world, failStartup, attempt, introduction,
}: {
  session: PortfolioSession; world: RefObject<HTMLDivElement | null>; attempt: number;
  failStartup: (message?: string) => void;
  introduction: KioskIntroductionPlayback;
}) {
  const stage = useRef("waiting for canvas bounds");
  const { store } = session;

  const createRenderer = useCallback((defaults: Required<Pick<WebGLRendererParameters, "canvas">> & WebGLRendererParameters) => {
    const { canvas } = defaults;
    stage.current = "creating a WebGL2 context";
    const requested = {
      ...canvasRendererOptions, viewport: [world.current?.clientWidth, world.current?.clientHeight], dpr: session.settings.dpr,
    };
    const creationError = (event: Event) => {
      console.error(`[Portfolio WebGL #${attempt}] Browser rejected context creation.`, {
        ...requested, detail: (event as WebGLContextEvent).statusMessage || "(browser supplied no detail)",
      });
    };
    if (diagnostics) console.info(`[Portfolio WebGL #${attempt}] Creating renderer.`, requested);
    canvas.addEventListener("webglcontextcreationerror", creationError);
    try {
      const gl = new WebGLRenderer({ ...defaults, ...canvasRendererOptions });
      stage.current = "configuring the canvas";
      return gl;
    } catch (error) {
      console.error(`[Portfolio WebGL #${attempt}] Renderer initialization failed.`, requested, error);
      throw error;
    } finally {
      canvas.removeEventListener("webglcontextcreationerror", creationError);
    }
  }, [attempt, session, world]);

  const onCreated = useCallback(({ gl, size }: RootState) => {
    stage.current = "awaiting the first WebGL frame";
    if (!diagnostics) return;
    const context = gl.getContext();
    const driver = context.getExtension("WEBGL_debug_renderer_info");
    console.info(`[Portfolio WebGL #${attempt}] Configured.`, {
      viewport: [size.width, size.height], attributes: context.getContextAttributes(),
      version: context.getParameter(context.VERSION),
      renderer: context.getParameter(driver?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER),
    });
  }, [attempt]);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    function monitor() {
      clearTimeout(timeout);
      if (document.hidden || store.getState().status !== "loading") return;
      timeout = setTimeout(() => {
        const bounds = world.current?.getBoundingClientRect();
        console.error(`[Portfolio WebGL #${attempt}] Startup timed out ${stage.current}.`, {
          viewport: bounds ? [bounds.width, bounds.height] : null, dpr: session.settings.dpr,
        });
        failStartup();
      }, canvasStartupTimeoutMs);
    }
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.status !== previous.status) monitor();
    });
    document.addEventListener("visibilitychange", monitor);
    monitor();
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", monitor);
      unsubscribe();
    };
  }, [attempt, failStartup, session, store, world]);

  return (
    <CanvasErrorBoundary fail={failStartup} attempt={attempt}>
      <Canvas
        aria-label="Portfolio"
        frameloop="never"
        dpr={session.settings.dpr}
        flat
        gl={createRenderer}
        onCreated={onCreated}
        scene={session.assets.scene}
        fallback={<p>This browser does not support HTML canvas.</p>}
      >
        <WorldRuntime session={session} world={world} attempt={attempt} failStartup={failStartup} introduction={introduction} />
      </Canvas>
    </CanvasErrorBoundary>
  );
}
