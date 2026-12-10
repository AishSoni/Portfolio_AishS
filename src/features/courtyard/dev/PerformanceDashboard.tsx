"use client";

import { useEffect, useRef, useState } from "react";
import { usePerf } from "r3f-perf";
import type { WebGLRenderer } from "three";
import { useStore } from "zustand";
import { presetFile, presetSaveEndpoint } from "../courtyard-constants";
import { fpsLocks, presetLimits, presetNames } from "../render-preset-constants";
import {
  loadRenderSettings, toRenderPreset, type FpsLock, type PresetName, type RenderPresets, type RenderSettings,
} from "../render-presets";
import type { CourtyardSession, FrameObserver, ObservedFrame } from "../session";
import { createGpuTiming } from "../rendering/webgl/timing";
import type { PassName } from "../rendering/pipeline";
import BenchmarkResults from "./BenchmarkResults";
import FrameTimeGraph from "./FrameTimeGraph";
import ShaderControls from "./ShaderControls";
import { createBenchmark, type BenchmarkState } from "./benchmark";
import { summarizeFrameIntervals } from "./frame-metrics";
import {
  frameSpikeThresholdMs, performancePublishIntervalMs, performanceSampleLimit, recentFpsWindowMs, recentSpikeLimit,
} from "./performance-constants";
import { connectDevShortcuts } from "./shortcuts";
import "./performance.css";

type Location = { u: number; stop: string };
type Sample = Location & { now: number; ms: number };
type Snapshot = {
  frame: ObservedFrame;
  samples: Sample[];
  peak: Location & { draws: number };
  timing: Partial<Record<PassName, number>> | null;
};

const path = (u: number) => `${(u * 100).toFixed(2)}%`;
const place = ({ u, stop }: Location) => `${path(u)} · ${stop}`;

export default function PerformanceDashboard({ session }: { session: CourtyardSession }) {
  const [preset, selectPreset] = useState(session.defaultPreset);
  const [savedPresets, setSavedPresets] = useState(session.presets);
  const [settings, setSettings] = useState(session.settings);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [slider, setSlider] = useState<number | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkState>({ status: "idle" });
  const [captureMessage, setCaptureMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const status = useStore(session.store, (state) => state.status);
  const perf = usePerf((state) => state.log);
  const renderer = useRef<WebGLRenderer>(null);
  const spector = useRef<InstanceType<typeof import("spectorjs").Spector>>(null);
  const runner = useRef<ReturnType<typeof createBenchmark>>(null);
  const latest = useRef<ObservedFrame | null>(null);

  useEffect(() => {
    const capture = createBenchmark(session, setBenchmark);
    runner.current = capture;
    let timing: ReturnType<typeof createGpuTiming> | undefined;
    let lastPublish = 0;
    let samples: Sample[] = [];
    let activeSettings: RenderSettings | undefined;
    let peak: Snapshot["peak"] | undefined;
    const observer: FrameObserver = {
      connect(gl) {
        renderer.current = gl;
        const context = gl.getContext();
        if ("beginQuery" in context) timing = createGpuTiming(context);
        return () => {
          renderer.current = null;
          timing?.dispose();
          timing = undefined;
          latest.current = null;
        };
      },
      beforeFrame() {
        timing?.nextFrame();
      },
      measure(name, scene, draw) {
        if (timing) timing.measure(name, scene, draw);
        else draw();
      },
      afterFrame(frame) {
        latest.current = frame;
        capture.frame(frame);
        if (activeSettings !== session.settings) {
          activeSettings = session.settings;
          samples = [];
          peak = undefined;
        }
        const { progress: u, section: stop } = session.rail;
        if (frame.elapsedMs > 0) {
          samples.push({ u, stop, now: frame.now, ms: frame.elapsedMs });
          if (samples.length > performanceSampleLimit) samples.shift();
        }
        if (!peak || frame.totalDraws > peak.draws) peak = { u, stop, draws: frame.totalDraws };
        if (frame.now - lastPublish < performancePublishIntervalMs) return;
        lastPublish = frame.now;
        setSnapshot({ frame, samples: [...samples], peak, timing: timing?.available ? { ...timing.values } : null });
      },
      paused(reason) {
        capture.invalidate(reason);
      },
    };
    session.observer = observer;
    const disconnect = connectDevShortcuts(session);
    return () => {
      capture.invalidate("The dashboard closed.");
      disconnect();
      session.observer = undefined;
    };
  }, [session]);

  function update(next: Partial<RenderSettings>) {
    runner.current?.invalidate("Render settings changed.");
    const value = { ...session.settings, ...next };
    session.settings = value;
    setSettings(value);
  }

  async function savePreset() {
    setSaving(true);
    setSaveMessage("");
    try {
      const response = await fetch(presetSaveEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: preset, preset: toRenderPreset(session.settings) }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Could not save ${preset} (HTTP ${response.status}).`);
      }
      setSavedPresets(await response.json() as RenderPresets);
      setSaveMessage(`Saved ${preset} to ${presetFile}.`);
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : `Could not save ${preset}.`);
    } finally {
      setSaving(false);
    }
  }

  async function captureFrame() {
    const gl = renderer.current;
    if (!gl || status !== "ready") return;
    try {
      if (!spector.current) {
        const { Spector } = await import("spectorjs");
        spector.current = new Spector();
        spector.current.displayUI();
      }
      if (renderer.current === gl && session.store.getState().status === "ready" && !document.hidden) {
        spector.current.captureNextFrame(gl.domElement);
        setCaptureMessage("Capturing the next frame in Spector.js.");
      }
    } catch (error) {
      console.error(error);
      setCaptureMessage("Spector.js could not capture this frame.");
    }
  }

  const inRun = benchmark.status === "warming" || benchmark.status === "running";
  const canUse = status === "ready" && !inRun;
  const samples = snapshot?.samples ?? [];
  const stats = summarizeFrameIntervals(samples.map((sample) => sample.ms));
  const recentSpikes = samples.filter((sample) => sample.ms > frameSpikeThresholdMs).slice(-recentSpikeLimit);
  const last = samples.at(-1);
  const recent = last ? samples.filter(({ now }) => now > last.now - recentFpsWindowMs) : [];
  const recentTime = recent.reduce((sum, sample) => sum + sample.ms, 0);
  const recentFps = recentTime > 0 ? 1000 * recent.length / recentTime : null;
  const frame = snapshot?.frame;
  const passes: PassName[] = ["World"];
  if (settings.cel && settings.bloom) passes.push("Bloom");
  if (settings.cel) passes.push("Cel composite");

  const dashboard = (
    <details className="perf-panel perf-dashboard" data-courtyard-dashboard open>
      <summary>Courtyard performance</summary>
      <div className="perf-controls">
        <label>Preset
          <select value={preset} onChange={(event) => {
            const name = event.currentTarget.value as PresetName;
            selectPreset(name);
            update(loadRenderSettings(savedPresets[name]));
            setSaveMessage("");
          }}>
            {presetNames.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>FPS lock
          <select value={settings.fps} onChange={(event) => update({ fps: Number(event.currentTarget.value) as FpsLock })}>
            {fpsLocks.map((fps) => <option key={fps}>{fps}</option>)}
          </select>
        </label>
        <label>DPR
          <input type="number" {...presetLimits.dpr} value={settings.dpr}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber;
              if (value >= presetLimits.dpr.min && value <= presetLimits.dpr.max) update({ dpr: value });
            }} />
        </label>
        <label>Cap (m/s)
          <input type="number" {...presetLimits.speed} value={settings.speed}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber;
              if (value >= presetLimits.speed.min && value <= presetLimits.speed.max) update({ speed: value });
            }} />
        </label>
        <label>Vertical FoV
          <input type="number" {...presetLimits.verticalFov} placeholder="Exported"
            defaultValue={settings.verticalFov ?? ""}
            key={preset}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber;
              if (value >= presetLimits.verticalFov.min && value <= presetLimits.verticalFov.max) update({ verticalFov: value });
              else if (!event.currentTarget.value) update({ verticalFov: null });
            }}
            onBlur={(event) => { event.currentTarget.value = String(session.settings.verticalFov ?? ""); }} />
        </label>
      </div>
      {process.env.NODE_ENV === "development" && (
        <div className="perf-preset-save">
          <button disabled={saving} onClick={savePreset}>{saving ? "Saving…" : `Save ${preset} preset`}</button>
          {saveMessage && <p role="status">{saveMessage}</p>}
        </div>
      )}
      <label className="perf-path">Path {path(slider ?? last?.u ?? 0)}
        <input type="range" min="0" max="1" step="0.0001" value={slider ?? last?.u ?? 0} disabled={!canUse}
          onChange={(event) => {
            const u = event.currentTarget.valueAsNumber;
            session.rail.seek(u);
            setSlider(u);
          }}
          onPointerUp={() => setSlider(null)} onPointerCancel={() => setSlider(null)}
          onKeyUp={() => setSlider(null)} onBlur={() => setSlider(null)} />
      </label>
      <dl>
        <dt>Render path</dt><dd>{settings.cel ? "Cel" : "Simple"} · {passes.join(", ")}</dd>
        <dt>Viewport / buffer</dt><dd>{frame ? `${frame.width} × ${frame.height} / ${frame.bufferWidth} × ${frame.bufferHeight}` : "—"}</dd>
        <dt>Effective DPR / FoV</dt><dd>{frame ? `${frame.effectiveDpr.toFixed(2)} / ${frame.fov.toFixed(1)}°` : "—"}</dd>
        <dt>Stop / position</dt><dd>{last ? place(last) : "—"}</dd>
        <dt>FPS: last {recentFpsWindowMs / 1000} s / avg</dt><dd>{stats && recentFps !== null ? `${recentFps.toFixed(1)} / ${stats.averageFps.toFixed(1)}` : "—"}</dd>
        <dt>p50 / p95 / p99</dt><dd>{stats ? `${stats.p50.toFixed(1)} / ${stats.p95.toFixed(1)} / ${stats.p99.toFixed(1)} ms` : "—"}</dd>
        <dt>Samples / &gt;{frameSpikeThresholdMs} ms</dt><dd>{stats ? `${stats.count} / ${stats.over50}` : "—"}</dd>
        <dt>CPU frame work</dt><dd>{frame ? `${frame.cpuMs.toFixed(2)} ms` : "—"}</dd>
        <dt>GPU per pass</dt><dd>{snapshot?.timing ? passes.map((pass) => {
          const ms = snapshot.timing?.[pass];
          return `${pass}: ${ms === undefined ? "pending" : `${ms.toFixed(2)} ms`}`;
        }).join(" · ") : "Unavailable"}</dd>
        <dt>Draws: world / total</dt><dd>{frame ? `${frame.worldDraws} / ${frame.totalDraws}` : "—"}</dd>
        <dt>Triangles: world / total</dt><dd>{frame ? `${frame.worldTriangles.toLocaleString()} / ${frame.totalTriangles.toLocaleString()}` : "—"}</dd>
        <dt>Peak total draws</dt><dd>{snapshot ? `${snapshot.peak.draws} at ${place(snapshot.peak)}` : "—"}</dd>
        <dt>Geometries / textures</dt><dd>{frame ? `${frame.geometries} / ${frame.textures}` : "—"}</dd>
        <dt>r3f-perf live FPS</dt><dd>{perf?.fps ? perf.fps.toFixed(1) : "—"}</dd>
      </dl>
      {!!recentSpikes.length && <p>Recent spikes: {recentSpikes.map((sample) =>
        `${sample.ms.toFixed(1)} ms at ${place(sample)}`).join("; ")}</p>}
      <div className="perf-actions">
        <button disabled={!canUse || !frame} onClick={() => {
          const current = latest.current;
          if (current) runner.current?.start({
            preset, settings: session.settings,
            width: current.width, height: current.height, bufferWidth: current.bufferWidth,
            bufferHeight: current.bufferHeight, effectiveDpr: current.effectiveDpr,
          });
        }}>Run benchmark</button>
        <button disabled={!canUse} onClick={captureFrame}>Capture frame</button>
      </div>
      {captureMessage && <p role="status">{captureMessage}</p>}
      <BenchmarkResults state={benchmark} />
    </details>
  );
  return (
    <>
      <ShaderControls settings={settings} saved={loadRenderSettings(savedPresets[preset])} update={update} />
      <aside className="perf-right" aria-label="Courtyard performance tools">
        <FrameTimeGraph samples={samples} fps={settings.fps} running={status === "ready"} />
        {dashboard}
      </aside>
    </>
  );
}
