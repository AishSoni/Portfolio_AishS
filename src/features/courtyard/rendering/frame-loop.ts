import { Timer } from "three";
import { autoFpsRange } from "../render-preset-constants";
import type { PresetName, RenderSettings } from "../render-presets";
import { createAutoFramePacing, manualTarget, type FramePacing } from "./auto-frame-pacing";
import { createFramePacer } from "./frame-pacer";
import { createRefreshCadence } from "./refresh-cadence";
import type { createGpuBacklogProbe } from "./webgl/backlog";

export function createFrameLoop(
  getSettings: () => RenderSettings,
  getPreset: () => PresetName,
  render: (now: number, elapsedMs: number, pacing: FramePacing) => boolean | void,
  gpuProbe?: ReturnType<typeof createGpuBacklogProbe>,
) {
  // Prefer THREE.Timer over deprecated THREE.Clock: update once per rendered frame
  // and share its delta between the rail and metrics, including FPS-cap skips.
  let timer: Timer;
  let shouldRender: ReturnType<typeof createFramePacer>;
  let cadence: ReturnType<typeof createRefreshCadence>;
  let auto: ReturnType<typeof createAutoFramePacing> | undefined;
  let manual: FramePacing;
  let previousSettings: RenderSettings | undefined;
  let previousPreset: PresetName | undefined;
  let previousTarget: FramePacing | undefined;
  let previousSlot = 0;
  let handle: number | undefined;
  let running = false;
  let firstFrame = true;

  function tick(now: number) {
    handle = undefined;
    if (!running) return;
    const settings = getSettings();
    const preset = getPreset();
    const previousPeriod = cadence.period;
    cadence.tick(now);
    const period = cadence.period;
    const browserHz = period === undefined ? undefined : 1000 / period;
    if (settings !== previousSettings || preset !== previousPreset || period !== previousPeriod) {
      const startDpr = settings === previousSettings && preset === previousPreset ? auto?.target.dpr : undefined;
      if (settings.fps === "auto") {
        auto = createAutoFramePacing(preset, browserHz, settings.dpr, startDpr);
      } else {
        auto = undefined;
        manual = { ...manualTarget(settings.fps, browserHz), browserHz, dpr: settings.dpr };
      }
      previousSettings = settings;
      previousPreset = preset;
      previousTarget = undefined;
      gpuProbe?.reset();
    }
    const pacing = auto?.target ?? manual;
    if (shouldRender(now, pacing.fps, { current: cadence.slot, stride: pacing.stride })) {
      timer.update(now);
      const elapsed = firstFrame ? 0 : timer.getDelta() * 1000;
      firstFrame = false;
      const gpuBehind = auto && gpuProbe?.poll();
      const start = auto ? performance.now() : 0;
      if (render(now, elapsed, pacing) && auto && running) {
        gpuProbe?.mark();
        const slotsElapsed = cadence.slot - previousSlot;
        const missed = previousTarget === pacing && (pacing.stride !== undefined
          ? slotsElapsed > pacing.stride
          : missedAverageCap(pacing, preset, elapsed, slotsElapsed));
        auto.report(now, performance.now() - start, missed, gpuBehind === true);
        previousTarget = pacing;
        previousSlot = cadence.slot;
      }
    }
    if (running && handle === undefined) handle = requestAnimationFrame(tick);
  }

  return {
    start() {
      if (running) return;
      running = true;
      timer = new Timer();
      shouldRender = createFramePacer();
      cadence = createRefreshCadence();
      previousSettings = undefined;
      firstFrame = true;
      handle = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (handle !== undefined) cancelAnimationFrame(handle);
      handle = undefined;
      gpuProbe?.reset();
    },
  };
}

function missedAverageCap(pacing: FramePacing, preset: PresetName, elapsed: number, slotsElapsed: number) {
  const { fps, browserHz } = pacing;
  if (browserHz === undefined) return elapsed > 1500 / fps;
  const floor = autoFpsRange[preset].min * 0.995;
  if (browserHz < floor) return elapsed > 1000 / floor;
  // A non-divisible cap already needs both short and long gaps to achieve its average.
  return slotsElapsed > Math.ceil(browserHz / fps);
}
