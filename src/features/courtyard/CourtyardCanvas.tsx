"use client";

import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { PerspectiveCamera, WebGLRenderer, type WebGLRendererParameters } from "three";
import { canvasRecoveryTimeoutMs, canvasRendererOptions, canvasStartupTimeoutMs } from "./canvas-constants";
import { benchmarkMaxSpeed } from "./dev/performance-constants";
import type { CourtyardSession } from "./session";
import { connectRailInput } from "./rail/input";
import { createFrameLoop } from "./rendering/frame-loop";
import { createPipeline, type RenderCounters } from "./rendering/pipeline";
import { createGpuBacklogProbe } from "./rendering/webgl/backlog";

const diagnostics = process.env.NEXT_PUBLIC_COURTYARD_DEV === "1";
const Inspection = diagnostics
  ? dynamic(() => import("./dev/PerformanceInspection"), { ssr: false })
  : null;

function WorldRuntime({ session, world, attempt, failStartup }: {
  session: CourtyardSession; world: RefObject<HTMLDivElement | null>; attempt: number;
  failStartup: (message?: string) => void;
}) {
  // A positive priority hands ownership of rendering to the manual pipeline.
  const renderFrame = useRef<(() => void) | undefined>(undefined);
  useFrame(() => renderFrame.current?.(), 1);
  const root = useThree((state) => state.get);

  useEffect(() => {
    const { gl, advance, camera } = root();
    if (!(camera instanceof PerspectiveCamera) || !world.current) return;
    const canvas = gl.domElement;
    const context = gl.getContext();
    const { rail, store, loading } = session;
    loading.invalidateRenderer();
    let pipeline = createPipeline(gl, session.assets.aoStrength);
    let gpu = true;
    let failed = false;
    let needsValidation = true;
    let hasValidatedFrame = false;
    let lastTravelProgress = rail.progress;
    let travelPending = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let connected = session.observer;
    let disconnect = connected?.connect(gl);

    const input = connectRailInput(
      world.current, rail,
      () => !document.hidden && session.acceptsWorldInput,
      () => session.camera.speed,
    );

    function fail(message: string) {
      failed = true;
      loop.stop();
      rail.clearInput();
      input.reset();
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
      let shaderError = false;
      const original = gl.debug.onShaderError;
      if (validating) {
        gl.debug.onShaderError = (...args) => {
          shaderError = true;
          if (original) original(...args);
          else console.error(`[Courtyard WebGL #${attempt}] Shader compilation failed.`, {
            program: context.getProgramInfoLog(args[1]),
            vertex: context.getShaderInfoLog(args[2]),
            fragment: context.getShaderInfoLog(args[3]),
          });
        };
      }
      try {
        if (viewport.dpr !== pacing.dpr) setDpr(pacing.dpr);
        const usingBaked = settings.bakedLighting && loading.prepareLighting(gl);
        if (validating && settings.bakedLighting && loading.initialBaked && !usingBaked) return;
        if (loading.lighting) {
          loading.lighting.lampGain.value = settings.bakedLightingTuning.lampGain;
          loading.lighting.apply(usingBaked);
        }
        try {
          loading.preparePortraits(gl);
        } catch (error) {
          if (context.isContextLost()) return;
          if (validating && session.atKiosk) {
            store.setState({ status: "failed", message: "The kiosk portraits could not be prepared. Retry to open the Courtyard." });
            return;
          }
          console.error("[Courtyard] Could not prepare kiosk portraits.", error);
        }
        if (validating && session.atKiosk && loading.status("kiosk-portraits") !== "ready") return;
        if (loading.status("kiosk-portraits") === "ready") session.releaseHold();
        if (!validating) observer?.beforeFrame();
        if (!validating && (session.acceptsWorldInput || session.benchmarking)) {
          const { speed, snapMargins } = session.camera;
          rail.step(elapsedMs / 1000, session.benchmarking ? Math.min(speed, benchmarkMaxSpeed) : speed, snapMargins);
        }
        rail.apply(camera, session.camera.fovKeys, size.width / size.height);
        const frame: { counters?: RenderCounters } = {};
        const lightingFirstUse = usingBaked && loading.status("baked-lighting") === "prepared";
        if (validating) loading.record({ type: "renderer-start", group: "world" });
        renderFrame.current = () => {
          frame.counters = pipeline.render(session.assets.scene, camera, settings, observer?.measure);
        };
        advance(now / 1000, !!observer);
        const { counters } = frame;
        if (context.isContextLost()) return;
        if (validating || lightingFirstUse) {
          const error = context.getError();
          if (shaderError || error !== context.NO_ERROR) {
            throw new Error(`Frame validation failed (${shaderError ? "shader error, " : ""}GL 0x${error.toString(16)}).`);
          }
        }
        if (lightingFirstUse) {
          loading.ready("baked-lighting");
          store.setState({ bakedLighting: "on" });
        }
        if (validating) {
          needsValidation = false;
          hasValidatedFrame = true;
          if (diagnostics) console.info(`[Courtyard WebGL #${attempt}] Validated ${
            store.getState().status === "recovering" ? "restored" : "first"
          } frame.`, { buffer: [context.drawingBufferWidth, context.drawingBufferHeight], dpr: pacing.dpr });
          loading.record({ type: "renderer-end", group: "world" });
          loading.ready("world");
          loading.record({ type: "first-view" });
          store.setState({ status: "ready", message: "", section: rail.section });
          loading.record({ type: "controls-enabled" });
          if (session.worldSuspended) loop.stop();
        } else if (store.getState().section !== rail.section) {
          store.setState({ section: rail.section });
        }
        const returning = store.getState().returning;
        if (returning) session.finishReturn();
        if (!returning && session.acceptsWorldInput) {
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
        console.error(`[Courtyard WebGL #${attempt}] ${validating ? "First frame" : "Render"} failed.`, {
          status: store.getState().status,
          viewport: [size.width, size.height], dpr: pacing.dpr, cel: settings.cel, bloom: settings.bloom, error,
        });
        fail("The Courtyard could not render. Retry to reopen this view.");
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
        session.observer?.paused(document.hidden ? "The tab was hidden." : "The world was suspended.");
        session.loadCapture?.interrupt(document.hidden ? "The tab was hidden." : "The world was suspended.");
      } else if (gpu && !failed) {
        loop.start();
      }
    }

    function lost(event?: Event) {
      event?.preventDefault();
      if (!gpu || failed || store.getState().status === "failed") return;
      if (diagnostics) console.warn(`[Courtyard WebGL #${attempt}] Context lost.`, {
        status: store.getState().status, detail: (event as WebGLContextEvent | undefined)?.statusMessage,
      });
      gpu = false;
      loop.stop();
      rail.clearInput();
      input.reset();
      session.observer?.paused("The WebGL context was lost.");
      session.loadCapture?.interrupt("The WebGL context was lost.");
      loading.invalidateRenderer();
      disconnect?.();
      disconnect = connected = undefined;
      pipeline.dispose();
      store.setState(({ contextVersion }) => ({
        status: "recovering", message: "Restoring the Courtyard…", contextVersion: contextVersion + 1,
      }));
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        console.error(`[Courtyard WebGL #${attempt}] Context restoration timed out after ${canvasRecoveryTimeoutMs} ms.`);
        fail("The WebGL context did not recover. Retry to reopen this view.");
      }, canvasRecoveryTimeoutMs);
    }

    function restored() {
      if (failed) return;
      if (diagnostics) console.info(`[Courtyard WebGL #${attempt}] Context restored; validating a new frame.`);
      clearTimeout(timeout);
      pipeline = createPipeline(gl, session.assets.aoStrength);
      needsValidation = true;
      gpu = true;
      syncVisibility();
    }

    session.syncVisibility = syncVisibility;
    session.resetWorldInput = input.reset;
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
      pipeline.dispose();
      session.syncVisibility = undefined;
      session.resetWorldInput = undefined;
      document.removeEventListener("visibilitychange", syncVisibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [session, world, root, attempt, failStartup]);
  return null;
}

class CanvasErrorBoundary extends Component<{ fail: () => void; attempt: number; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(`[Courtyard WebGL #${this.props.attempt}] Canvas startup failed.`, error);
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function CourtyardCanvas({
  session, world, failStartup, attempt,
}: {
  session: CourtyardSession; world: RefObject<HTMLDivElement | null>; attempt: number;
  failStartup: (message?: string) => void;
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
      console.error(`[Courtyard WebGL #${attempt}] Browser rejected context creation.`, {
        ...requested, detail: (event as WebGLContextEvent).statusMessage || "(browser supplied no detail)",
      });
    };
    if (diagnostics) console.info(`[Courtyard WebGL #${attempt}] Creating renderer.`, requested);
    canvas.addEventListener("webglcontextcreationerror", creationError);
    try {
      const gl = new WebGLRenderer({ ...defaults, ...canvasRendererOptions });
      stage.current = "configuring the canvas";
      return gl;
    } catch (error) {
      console.error(`[Courtyard WebGL #${attempt}] Renderer initialization failed.`, requested, error);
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
    console.info(`[Courtyard WebGL #${attempt}] Configured.`, {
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
        console.error(`[Courtyard WebGL #${attempt}] Startup timed out ${stage.current}.`, {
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
        aria-label="The Courtyard"
        frameloop="never"
        dpr={1}
        flat
        gl={createRenderer}
        onCreated={onCreated}
        scene={session.assets.scene}
        fallback={<p>This browser does not support HTML canvas.</p>}
      >
        <WorldRuntime session={session} world={world} attempt={attempt} failStartup={failStartup} />
        {Inspection && <Inspection store={session.store} />}
      </Canvas>
    </CanvasErrorBoundary>
  );
}
