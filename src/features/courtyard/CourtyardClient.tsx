"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useStore } from "zustand";
import BaseLoadingStatus from "./BaseLoadingStatus";
import type { CameraPresets } from "./camera-presets";
import CourtyardCanvas from "./CourtyardCanvas";
import { canvasRetryDelayMs, canvasRetryLimit } from "./canvas-constants";
import { mobilePresetQuery } from "./courtyard-constants";
import { createCourtyardStore } from "./courtyard-store";
import { loadRenderSettings, type RenderPresets } from "./render-presets";
import { CourtyardLoading } from "./loading/courtyard-loading";
import { resolveSectionEntry } from "./navigation/section-entry";
import { CourtyardSession } from "./session";
import { createLoadCapture, selectedLoadingStrategy, takeLoadBenchmark, type LoadCapture } from "./dev/load-benchmark";

const dev = process.env.NEXT_PUBLIC_COURTYARD_DEV === "1";
const Dashboard = dev
  ? dynamic(() => import("./dev/PerformanceDashboard"), { ssr: false })
  : null;
const LoadDashboard = dev
  ? dynamic(() => import("./dev/LoadTimeDashboard"), { ssr: false })
  : null;

type Boot = { capture?: LoadCapture; startSession: () => Promise<CourtyardSession> };

function TravelLoadStatus({ loading }: { loading: CourtyardLoading }) {
  useSyncExternalStore(loading.subscribe, loading.getVersion, loading.getVersion);
  if (!loading.groups.background.some((group) => loading.status(group) === "failed")) return null;
  return (
    <div className="courtyard-travel-status" role="alert">
      A Courtyard stretch could not load. <button onClick={() => loading.retryBackground()}>Retry</button>
    </div>
  );
}

export default function CourtyardClient({ presets, cameraPresets }: {
  presets: RenderPresets;
  cameraPresets: CameraPresets;
}) {
  const [store] = useState(createCourtyardStore);
  const { status, message } = useStore(store);
  const [session, setSession] = useState<CourtyardSession>();
  const [capture, setCapture] = useState<LoadCapture>();
  const [attempt, setAttempt] = useState(0);
  const [waitingForCanvasRetry, setWaitingForCanvasRetry] = useState(false);
  const canvasRetries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boot = useRef<Boot | null>(null);
  const world = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session) return;
    let active = true;
    if (!boot.current) {
      const start = dev ? performance.now() : 0;
      const destination = resolveSectionEntry(location.hash);
      const defaultPreset = matchMedia(mobilePresetQuery).matches ? "Mobile" : "Desktop";
      const run = dev ? takeLoadBenchmark(destination) : undefined;
      const preset = run?.preset ?? defaultPreset;
      const settings = run?.settings ?? loadRenderSettings(presets[preset]);
      const cameraPreset = run?.cameraPreset ?? defaultPreset;
      const camera = run?.camera ?? cameraPresets[cameraPreset];
      const fixtures = dev && process.env.NEXT_PUBLIC_COURTYARD_PORTRAIT_FIXTURES === "1";
      const strategy = dev ? (run?.strategy ?? selectedLoadingStrategy()) : undefined;
      const loading = new CourtyardLoading(destination, settings.bakedLighting, strategy, fixtures);
      const capture = dev ? createLoadCapture(loading, store, { start, preset, settings, cameraPreset, camera, fixtures, run }) : undefined;
      boot.current = {
        capture,
        async startSession() {
          const assets = await loading.loadEntry();
          return new CourtyardSession(assets, store, presets, cameraPresets, defaultPreset, loading, preset, settings, camera);
        },
      };
    }
    const { startSession, capture } = boot.current;
    if (capture) setCapture(capture);
    startSession().then((started) => {
      if (!active) return;
      capture?.attach(started);
      setSession(started);
    }).catch((error: unknown) => {
      if (!active) return;
      console.error(error);
      store.setState({ status: "failed", message: "The Courtyard could not load. Check your connection and retry." });
    });
    return () => { active = false; };
  }, [attempt, presets, cameraPresets, session, store]);
  useEffect(() => () => capture?.dispose(), [capture]);

  useEffect(() => {
    if (status !== "ready" || !session) return;
    session.loading.record({ type: "revealed" });
    session.loading.loadBackground();
  }, [status, session]);
  useEffect(() => () => clearTimeout(retryTimer.current), []);

  const failCanvasStartup = useCallback((message = "WebGL could not start. Retry to open the Courtyard.") => {
    const { status } = store.getState();
    if (retryTimer.current !== undefined || status === "failed") return;
    if (status === "ready" || canvasRetries.current >= canvasRetryLimit) {
      store.setState({ status: "failed", message });
      return;
    }

    canvasRetries.current++;
    retryTimer.current = setTimeout(() => {
      retryTimer.current = undefined;
      setAttempt((value) => value + 1);
      setWaitingForCanvasRetry(false);
    }, canvasRetryDelayMs);
    setWaitingForCanvasRetry(true);
    store.setState({ status: "loading", message: "Loading the Courtyard…" });
  }, [store]);

  const retry = () => {
    canvasRetries.current = 0;
    store.setState({ status: "loading", message: "Loading the Courtyard…" });
    if (session?.atKiosk && session.loading.status("kiosk-portraits") === "failed") {
      void session.loading.requestPortraits().then(() => {
        setAttempt((value) => value + 1);
      }).catch((error: unknown) => {
        console.error(error);
        store.setState({ status: "failed", message: "The kiosk portraits could not load. Retry to open the Courtyard." });
      });
      return;
    }
    setAttempt((value) => value + 1);
  };

  return (
    <main className="courtyard">
      <div className="courtyard-world" ref={world} aria-hidden={status !== "ready"}>
        {session && !waitingForCanvasRetry && (
          <CourtyardCanvas key={attempt} attempt={attempt + 1} session={session} world={world}
            failStartup={failCanvasStartup} />
        )}
      </div>
      <BaseLoadingStatus status={status} message={message} retry={retry} />
      {status === "ready" && session && <TravelLoadStatus loading={session.loading} />}
      {Dashboard && session && <Dashboard session={session} loadCapture={capture} />}
      {LoadDashboard && capture && <LoadDashboard capture={capture} />}
    </main>
  );
}
