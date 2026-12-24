import type { CameraPreset } from "../camera-presets";
import type { PortfolioSession, ObservedFrame } from "../session";
import type { PresetName, RenderSettings } from "../render-presets";
import { summarizeFrameIntervals } from "./frame-metrics";
import { benchmarkMaxSpeed, benchmarkWarmupMs } from "./performance-constants";

export type CaptureSettings = {
  preset: PresetName;
  settings: RenderSettings;
  cameraPreset: PresetName;
  camera: CameraPreset;
  width: number;
  height: number;
  bufferWidth: number;
  bufferHeight: number;
  effectiveDpr: number;
  pacing: ObservedFrame["pacing"];
};

export interface BenchmarkResult {
  intervals: number[];
  summary: NonNullable<ReturnType<typeof summarizeFrameIntervals>>;
  capture: CaptureSettings;
  travelSpeed: number;
}

export type BenchmarkState =
  | { status: "idle" | "warming" | "running" }
  | { status: "invalid"; reason: string }
  | { status: "complete"; result: BenchmarkResult };

export function createBenchmark(session: PortfolioSession, publish: (value: BenchmarkState) => void) {
  let run: { capture: CaptureSettings; warmStart?: number; intervals?: number[] } | undefined;
  const contact = session.rail.stopProgress("contact");
  return {
    start(capture: CaptureSettings) {
      if (run || session.store.getState().status !== "ready" || document.hidden || session.worldSuspended) return;
      run = { capture };
      session.benchmarkSpeedLimit = benchmarkMaxSpeed;
      session.rail.seek(session.rail.stopProgress("kiosk"));
      publish({ status: "warming" });
    },
    invalidate(reason: string) {
      if (!run) return;
      run = undefined;
      session.benchmarkSpeedLimit = undefined;
      session.rail.clearInput();
      publish({ status: "invalid", reason });
    },
    frame(frame: ObservedFrame) {
      if (!run) return;
      if (session.loading.groups.required.some((group) => session.loading.status(group) === "failed")) {
        this.invalidate("A required world group failed.");
        return;
      }
      const { capture } = run;
      if (capture.settings !== session.settings || capture.camera !== session.camera ||
          frame.width !== capture.width || frame.height !== capture.height ||
          frame.bufferWidth !== capture.bufferWidth || frame.bufferHeight !== capture.bufferHeight ||
          frame.pacing.fps !== capture.pacing.fps || frame.pacing.stride !== capture.pacing.stride) {
        this.invalidate("Graphics, camera, viewport, or frame pacing changed.");
        return;
      }
      if (!run.intervals) {
        if (session.rail.progress !== session.rail.stopProgress("kiosk") ||
          session.loading.groups.required.some((group) => session.loading.status(group) !== "ready")) return;
        run.warmStart ??= frame.now;
        if (frame.now - run.warmStart >= benchmarkWarmupMs) {
          run.intervals = [];
          session.rail.driveTo(contact);
          publish({ status: "running" });
        }
        return;
      }
      run.intervals.push(frame.elapsedMs);
      if (session.rail.progress < contact - Number.EPSILON) return;
      const { intervals } = run;
      const summary = summarizeFrameIntervals(intervals)!;
      run = undefined;
      session.benchmarkSpeedLimit = undefined;
      session.rail.seek(contact);
      publish({
        status: "complete",
        result: { intervals, summary, capture, travelSpeed: Math.min(capture.camera.speed, benchmarkMaxSpeed) },
      });
    },
  };
}
