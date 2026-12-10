"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import BaseLoadingStatus from "./BaseLoadingStatus";
import CourtyardCanvas from "./CourtyardCanvas";
import { createCourtyardStore } from "./courtyard-store";
import type { RenderPresets } from "./render-presets";
import { loadCourtyard, type CourtyardAssets } from "./scene/load-scene";
import { CourtyardSession } from "./session";

const Dashboard = process.env.NEXT_PUBLIC_COURTYARD_DEV === "1"
  ? dynamic(() => import("./dev/PerformanceDashboard"), { ssr: false })
  : null;

export default function CourtyardClient({ presets }: { presets: RenderPresets }) {
  const [store] = useState(createCourtyardStore);
  const { status, message } = useStore(store);
  const [session, setSession] = useState<CourtyardSession>();
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<Promise<CourtyardAssets> | null>(null);
  const world = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (session) return;
    let active = true;
    pending.current ??= loadCourtyard();
    const request = pending.current;
    request.then((assets) => {
      if (!active) return;
      const preset = matchMedia("(max-width: 767px) and (pointer: coarse)").matches ? "Mobile" : "Desktop";
      setSession(new CourtyardSession(assets, store, presets, preset));
    }).catch((error: unknown) => {
      if (pending.current === request) pending.current = null;
      if (!active) return;
      console.error(error);
      store.setState({ status: "failed", message: "The Courtyard could not load. Check your connection and retry." });
    });
    return () => { active = false; };
  }, [attempt, presets, session, store]);

  const fail = useCallback(() => {
    store.setState({ status: "failed", message: "WebGL could not start. Retry to open the Courtyard." });
  }, [store]);

  const retry = () => {
    store.setState({ status: "loading", message: "Loading the Courtyard…" });
    setAttempt((value) => value + 1);
  };

  return (
    <main className="courtyard">
      <div className="courtyard-world" ref={world} aria-hidden={status !== "ready"}>
        {session && <CourtyardCanvas key={attempt} attempt={attempt + 1} session={session} world={world} fail={fail} />}
      </div>
      <BaseLoadingStatus status={status} message={message} retry={retry} />
      {Dashboard && session && <Dashboard session={session} />}
    </main>
  );
}
