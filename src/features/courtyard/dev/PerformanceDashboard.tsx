"use client";

import { useEffect, useRef, useState } from "react";
import { usePerf } from "r3f-perf";
import type { WebGLRenderer } from "three";
import { useStore } from "zustand";
import type { CameraPreset } from "../camera-presets";
import { autoFpsRange, fpsLocks, presetLimits, presetNames } from "../render-preset-constants";
import {
  activePostEffects, loadRenderSettings, toRenderPreset, type PresetName, type RenderSettings,
} from "../render-presets";
import type { CourtyardSession, FrameObserver, ObservedFrame } from "../session";
import { createGpuTiming } from "../rendering/webgl/timing";
import type { PassName } from "../rendering/pipeline";
import BenchmarkResults from "./BenchmarkResults";
import CameraControls from "./CameraControls";
import FrameTimeGraph from "./FrameTimeGraph";
import PresetSave from "./PresetSave";
import SettingRow from "./SettingRow";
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
  const [cameraPreset, selectCameraPreset] = useState(session.defaultPreset);
  const [savedCameraPresets, setSavedCameraPresets] = useState(session.cameraPresets);
  const [camera, setCamera] = useState(session.camera);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [benchmark, setBenchmark] = useState<BenchmarkState>({ status: "idle" });
  const [captureMessage, setCaptureMessage] = useState("");
  const status = useStore(session.store, (state) => state.status);
  const lighting = useStore(session.store, (state) => state.bakedLighting);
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
    let activeCamera: CameraPreset | undefined;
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
        if (activeSettings !== session.settings || activeCamera !== session.camera) {
          activeSettings = session.settings;
          activeCamera = session.camera;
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

  function update(next: Partial<RenderSettings>, profile = preset) {
    runner.current?.invalidate("Graphics settings changed.");
    const value = { ...session.settings, ...next };
    session.setSettings(value, profile);
    latest.current = null;
    setSnapshot(undefined);
    setSettings(value);
  }

  function loadPreset(name: PresetName) {
    selectPreset(name);
    update(loadRenderSettings(savedPresets[name]), name);
  }

  function updateCamera(next: Partial<CameraPreset>) {
    runner.current?.invalidate("Camera settings changed.");
    session.camera = { ...session.camera, ...next };
    latest.current = null;
    setSnapshot(undefined);
    setCamera(session.camera);
  }

  function loadCameraPreset(name: PresetName) {
    selectCameraPreset(name);
    updateCamera(savedCameraPresets[name]);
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
  const pacing = frame?.pacing;
  const targetFps = settings.fps === "auto" ? pacing?.fps ?? autoFpsRange[preset].max : settings.fps;
  const effects = activePostEffects(settings);
  const savedPreset = savedPresets[preset];
  const savedSettings = loadRenderSettings(savedPreset);
  const passes: PassName[] = ["World"];
  if (effects.bloom) passes.push("Bloom");
  if (settings.cel) passes.push("Cel composite");
  if (effects.orton) passes.push("Orton Effect");

  const presetControl = (
    <SettingRow label="Graphics preset" resetDisabled={preset === session.defaultPreset} onReset={() => loadPreset(session.defaultPreset)}>
      <select value={preset} onChange={(event) => loadPreset(event.currentTarget.value as PresetName)}>
        {presetNames.map((name) => <option key={name}>{name}</option>)}
      </select>
    </SettingRow>
  );
  const dashboard = (
    <details className="perf-panel perf-dashboard" data-courtyard-dashboard open>
      <summary>Courtyard performance</summary>
      <div className="perf-controls">
        {presetControl}
        <SettingRow label="FPS lock" resetDisabled={settings.fps === savedSettings.fps}
          onReset={() => update({ fps: savedSettings.fps })}>
          <select value={settings.fps} onChange={(event) => {
            const fps = fpsLocks.find((lock) => String(lock) === event.currentTarget.value);
            if (fps !== undefined) update({ fps });
          }}>
            {fpsLocks.map((fps) => <option key={fps} value={fps}>{fps === "auto" ? "Auto" : fps}</option>)}
          </select>
        </SettingRow>
        <SettingRow label="DPR" resetDisabled={settings.dpr === savedSettings.dpr}
          onReset={() => update({ dpr: savedSettings.dpr })}>
          <input type="number" {...presetLimits.dpr} value={settings.dpr}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber;
              if (value >= presetLimits.dpr.min && value <= presetLimits.dpr.max) update({ dpr: value });
            }} />
        </SettingRow>
      </div>
      <PresetSave kind="graphics" name={preset} value={() => toRenderPreset(session.settings)} onSaved={setSavedPresets} />
      <dl>
        <dt>Render path</dt><dd>{settings.cel ? "Cel" : "Simple"} · {passes.join(", ")}</dd>
        <dt>Viewport / buffer</dt><dd>{frame ? `${frame.width} × ${frame.height} / ${frame.bufferWidth} × ${frame.bufferHeight}` : "—"}</dd>
        <dt>Effective DPR / FoV</dt><dd>{frame ? `${frame.effectiveDpr.toFixed(2)} / ${frame.fov.toFixed(1)}°` : "—"}</dd>
        <dt>Browser cadence</dt><dd>{pacing?.browserHz === undefined ? "Measuring…" : `${pacing.browserHz.toFixed(1)} Hz`}</dd>
        <dt>FPS target</dt><dd>{Number(targetFps.toFixed(1))} · {
          pacing?.stride ? `Every ${pacing.stride === 1 ? "refresh" : `${pacing.stride} refreshes`}` : "Average cap"
        }</dd>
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
        <button disabled={!canUse || !frame || (settings.bakedLighting && lighting !== "on")} onClick={() => {
          const current = latest.current;
          if (current) runner.current?.start({
            preset, settings: session.settings, cameraPreset, camera: session.camera,
            width: current.width, height: current.height, bufferWidth: current.bufferWidth,
            bufferHeight: current.bufferHeight, effectiveDpr: current.effectiveDpr, pacing: current.pacing,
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
      <aside className="perf-left" aria-label="Shader and camera controls">
        <ShaderControls settings={settings} saved={savedSettings} lighting={lighting} update={update} />
        <CameraControls rail={session.rail} progress={last?.u ?? session.rail.progress} camera={camera}
          saved={savedCameraPresets[cameraPreset]} preset={cameraPreset} update={updateCamera} canPreview={canUse}
          presetControl={(
            <SettingRow label="Camera preset" resetDisabled={cameraPreset === session.defaultPreset}
              onReset={() => loadCameraPreset(session.defaultPreset)}>
              <select value={cameraPreset} onChange={(event) => loadCameraPreset(event.currentTarget.value as PresetName)}>
                {presetNames.map((name) => <option key={name}>{name}</option>)}
              </select>
            </SettingRow>
          )}
          save={<PresetSave kind="camera" name={cameraPreset} value={() => session.camera} onSaved={setSavedCameraPresets} />} />
      </aside>
      <aside className="perf-right" aria-label="Courtyard performance tools">
        <FrameTimeGraph samples={samples} fps={targetFps} running={status === "ready"} />
        {dashboard}
      </aside>
    </>
  );
}
