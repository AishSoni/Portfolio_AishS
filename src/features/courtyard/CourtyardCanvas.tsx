"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { PerspectiveCamera } from "three";
import type { CourtyardSession } from "./session";
import { connectRailInput } from "./rail/input";
import { createFrameLoop } from "./rendering/frame-loop";
import { createPipeline, type RenderCounters } from "./rendering/pipeline";

const recoveryLimitMs = 5000;
const glOptions = { antialias: false, alpha: false, powerPreference: "high-performance" } as const;
const Inspection = process.env.NEXT_PUBLIC_COURTYARD_DEV === "1"
  ? dynamic(() => import("./dev/PerformanceInspection"), { ssr: false })
  : null;

function WorldRuntime({ session, world }: { session: CourtyardSession; world: RefObject<HTMLDivElement | null> }) {
  // A positive priority hands ownership of rendering to the manual pipeline.
  const renderFrame = useRef<(() => void) | undefined>(undefined);
  useFrame(() => renderFrame.current?.(), 1);
  const root = useThree((state) => state.get);

  useEffect(() => {
    const { gl, advance, camera } = root();
    if (!(camera instanceof PerspectiveCamera) || !world.current) return;
    const canvas = gl.domElement;
    const context = gl.getContext();
    const { rail, store } = session;
    let pipeline = createPipeline(gl, session.assets.aoStrength);
    let gpu = true;
    let failed = false;
    let needsValidation = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let connected = session.observer;
    let disconnect = connected?.connect(gl);

    const input = connectRailInput(
      world.current, rail,
      () => !document.hidden && !session.worldSuspended && !session.benchmarking && store.getState().status === "ready",
      () => session.settings.speed,
    );

    function fail(message: string) {
      failed = true;
      loop.stop();
      rail.clearInput();
      input.reset();
      session.observer?.paused(message);
      clearTimeout(timeout);
      store.setState({ status: "failed", message });
    }

    const loop = createFrameLoop(() => session.settings.fps, (now, elapsedMs) => {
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
          else console.error("Courtyard shader compilation failed.", ...args.slice(2).map((shader) => context.getShaderInfoLog(shader)));
        };
      }
      try {
        if (viewport.dpr !== settings.dpr) setDpr(settings.dpr);
        if (!validating) {
          observer?.beforeFrame();
          rail.step(elapsedMs / 1000, session.benchmarking ? Math.min(settings.speed, 4) : settings.speed);
        }
        rail.apply(camera, settings.verticalFov, size.width / size.height);
        const frame: { counters?: RenderCounters } = {};
        renderFrame.current = () => {
          frame.counters = pipeline.render(session.assets.scene, camera, settings, observer?.measure);
        };
        advance(now / 1000, !!observer);
        const { counters } = frame;
        if (context.isContextLost()) return;
        if (validating) {
          const error = context.getError();
          if (shaderError || error !== context.NO_ERROR) {
            throw new Error(`The first WebGL frame did not render successfully (GL error ${error}).`);
          }
          needsValidation = false;
          store.setState({ status: "ready", message: "", section: rail.section });
          if (session.worldSuspended) loop.stop();
        } else if (store.getState().section !== rail.section) {
          store.setState({ section: rail.section });
        }
        if (observer && counters && !validating) {
          observer.afterFrame({
            ...counters, now, elapsedMs, cpuMs: performance.now() - start,
            width: size.width, height: size.height, fov: camera.fov,
          });
        }
      } catch (error) {
        console.error(error);
        fail("The Courtyard could not render. Retry to reopen this view.");
      } finally {
        renderFrame.current = undefined;
        gl.debug.onShaderError = original;
      }
    });

    function syncVisibility() {
      if (document.hidden || (session.worldSuspended && !needsValidation)) {
        loop.stop();
        rail.clearInput();
        input.reset();
        session.observer?.paused(document.hidden ? "The tab was hidden." : "The world was suspended.");
      } else if (gpu && !failed) {
        loop.start();
      }
    }

    function lost(event: Event) {
      event.preventDefault();
      if (failed) return;
      gpu = false;
      loop.stop();
      rail.clearInput();
      input.reset();
      session.observer?.paused("The WebGL context was lost.");
      disconnect?.();
      disconnect = connected = undefined;
      pipeline.dispose();
      store.setState(({ contextVersion }) => ({
        status: "recovering", message: "Restoring the Courtyard…", contextVersion: contextVersion + 1,
      }));
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        fail("The WebGL context did not recover. Retry to reopen this view.");
      }, recoveryLimitMs);
    }

    function restored() {
      if (failed) return;
      clearTimeout(timeout);
      pipeline = createPipeline(gl, session.assets.aoStrength);
      needsValidation = true;
      gpu = true;
      syncVisibility();
    }

    session.syncVisibility = syncVisibility;
    document.addEventListener("visibilitychange", syncVisibility);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    syncVisibility();
    return () => {
      loop.stop();
      clearTimeout(timeout);
      disconnect?.();
      input.dispose();
      pipeline.dispose();
      session.syncVisibility = undefined;
      document.removeEventListener("visibilitychange", syncVisibility);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [session, world, root]);
  return null;
}

class CanvasErrorBoundary extends Component<{ fail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error(error);
    this.props.fail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Unavailable({ fail }: { fail: () => void }) {
  useEffect(fail, [fail]);
  return null;
}

export default function CourtyardCanvas({
  session, world, fail,
}: { session: CourtyardSession; world: RefObject<HTMLDivElement | null>; fail: () => void }) {
  return (
    <CanvasErrorBoundary fail={fail}>
      <Canvas
        aria-label="The Courtyard"
        frameloop="never"
        dpr={1}
        flat
        gl={glOptions}
        scene={session.assets.scene}
        fallback={<Unavailable fail={fail} />}
      >
        <WorldRuntime session={session} world={world} />
        {Inspection && <Inspection store={session.store} />}
      </Canvas>
    </CanvasErrorBoundary>
  );
}
