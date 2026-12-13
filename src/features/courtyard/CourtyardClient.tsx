"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import BaseLoadingStatus from "./BaseLoadingStatus";
import type { CameraPresets } from "./camera-presets";
import CourtyardCanvas from "./CourtyardCanvas";
import { canvasRetryDelayMs, canvasRetryLimit } from "./canvas-constants";
import { mobilePresetQuery } from "./courtyard-constants";
import { createCourtyardStore } from "./courtyard-store";
import type { RenderPresets } from "./render-presets";
import { loadCourtyard, type CourtyardAssets } from "./scene/load-scene";
import { CourtyardSession } from "./session";

const Dashboard = process.env.NEXT_PUBLIC_COURTYARD_DEV === "1"
  ? dynamic(() => import("./dev/PerformanceDashboard"), { ssr: false })
  : null;

export default function CourtyardClient({ presets, cameraPresets }: {
  presets: RenderPresets;
  cameraPresets: CameraPresets;
}) {
  const [store] = useState(createCourtyardStore);
  const { status, message } = useStore(store);
  const [session, setSession] = useState<CourtyardSession>();
  const [attempt, setAttempt] = useState(0);
  const [waitingForCanvasRetry, setWaitingForCanvasRetry] = useState(false);
  const canvasRetries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pending = useRef<Promise<CourtyardAssets> | null>(null);
  const world = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session) return;
    let active = true;
    pending.current ??= loadCourtyard();
    const request = pending.current;
    request.then((assets) => {
      if (!active) return;
      const preset = matchMedia(mobilePresetQuery).matches ? "Mobile" : "Desktop";
      setSession(new CourtyardSession(assets, store, presets, cameraPresets, preset));
    }).catch((error: unknown) => {
      if (pending.current === request) pending.current = null;
      if (!active) return;
      console.error(error);
      store.setState({ status: "failed", message: "The Courtyard could not load. Check your connection and retry." });
    });
    return () => { active = false; };
  }, [attempt, presets, cameraPresets, session, store]);

  useEffect(() => session?.connectLighting(), [session]);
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
      {Dashboard && session && <Dashboard session={session} />}
    </main>
  );
}
