import { activePostEffects } from "../render-presets";
import type { BenchmarkState } from "./benchmark";

export default function BenchmarkResults({ state }: { state: BenchmarkState }) {
  if (state.status === "idle") return null;
  if (state.status === "warming") return <p role="status">Warming up at the kiosk…</p>;
  if (state.status === "running") return <p role="status">Benchmarking the kiosk → Contact route…</p>;
  if (state.status === "invalid") return <p role="status">Run invalid: {state.reason}</p>;
  if (state.status !== "complete") return null;

  const { summary, intervals, capture, travelSpeed } = state.result;
  const total = intervals.reduce((sum, ms) => sum + ms, 0);
  const top = Math.ceil(Math.max(...intervals) / 10) * 10;
  let time = 0;
  const points = intervals.map((ms) => {
    time += ms;
    return `${(38 + 250 * time / total).toFixed(2)},${(89 - 76 * ms / top).toFixed(2)}`;
  }).join(" ");
  const { settings } = capture;
  const { bloom, orton, vignette } = activePostEffects(settings);
  return (
    <section aria-label="Benchmark results">
      <h2>Benchmark — kiosk to Contact</h2>
      <p>
        {summary.averageFps.toFixed(1)} avg FPS · p50 {summary.p50.toFixed(1)} ms · p95 {summary.p95.toFixed(1)} ms
        {" · "}{summary.count} intervals
      </p>
      <svg role="img" aria-label="Rendered frame interval in milliseconds by elapsed time in seconds" viewBox="0 0 300 112">
        <path d="M38 12V89H289" stroke="currentColor" fill="none" />
        <text x="2" y="16">{top} ms</text>
        <text x="38" y="105">0 s</text>
        <text x="289" y="105" textAnchor="end">{(total / 1000).toFixed(2)} s</text>
        <polyline points={points} stroke="var(--in-site-indicator-emphasis)" strokeWidth="1.3" fill="none" />
      </svg>
      <p>
        {capture.preset} graphics · {capture.cameraPreset} camera
        {" · "}{Number(capture.pacing.fps.toFixed(1))} FPS cap{settings.fps === "auto" && " (Auto)"}
        {" · "}{capture.width} × {capture.height} CSS px
        {" · "}{capture.bufferWidth} × {capture.bufferHeight} buffer · {capture.effectiveDpr} DPR
      </p>
      <p>
        {settings.cel
          ? `Cel${bloom ? " + Bloom" : ""}${orton ? " + Orton Effect" : ""}${vignette ? " + Vignette" : ""}`
          : "Simple"}
        {" · "}{settings.bakedLighting
          ? `Baked lighting (${settings.bakedLightingTuning.lampGain} lamp spill)`
          : "Live lighting"}
        {" · "}{capture.camera.fovKeys.some((key) => key.fov !== null) ? "Custom FoV track" : "Exported FoV"}
        {" · "}{travelSpeed} m/s ({capture.camera.speed} m/s cap)
      </p>
      {orton && <p>
        Orton Effect: {orton.radius} buffer px · {orton.opacity}% Lighten
      </p>}
      {vignette && <p>
        Vignette: {vignette.strength} strength · {vignette.radius} clear radius · {vignette.softness} softness
      </p>}
    </section>
  );
}
