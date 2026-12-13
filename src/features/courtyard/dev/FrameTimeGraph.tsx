import { liveFrameGraph } from "./performance-constants";

export default function FrameTimeGraph({ samples, fps, running }: {
  samples: readonly { now: number; ms: number }[];
  fps: number;
  running: boolean;
}) {
  const { windowSeconds, width, height, minScaleMs } = liveFrameGraph;
  const windowMs = windowSeconds * 1000;
  const budget = 1000 / fps;
  const scale = Math.max(minScaleMs, Math.ceil(budget * 1.5 / 10) * 10);
  const latest = samples.at(-1);
  const cutoff = (latest?.now ?? 0) - windowMs;
  const visible = samples.filter(({ now }) => now >= cutoff);
  const y = (ms: number) => height - 1 - Math.min(ms / scale, 1) * (height - 2);
  const points = visible.map(({ now, ms }) =>
    `${((now - cutoff) / windowMs * width).toFixed(1)},${y(ms).toFixed(1)}`).join(" ");
  const peak = visible.reduce((max, { ms }) => Math.max(max, ms), 0);

  return (
    <figure className="perf-panel perf-frame-time" aria-label="Live frame-time graph">
      <figcaption>
        <strong>Frame time</strong>
        <span>{latest ? `${latest.ms.toFixed(1)} ms${running ? "" : " · Paused"}` : "Waiting for frames"}</span>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Last ${windowSeconds} seconds, 0 to ${scale} milliseconds`}>
        <title>Actual intervals between render callbacks</title>
        <line x1="0" y1={y(budget)} x2={width} y2={y(budget)} className="perf-budget-line" />
        <polyline points={points} className="perf-frame-line" />
        {latest && <circle cx={width - 2} cy={y(latest.ms)} r="2" />}
      </svg>
      <div className="perf-graph-key">
        <span>{budget.toFixed(1)} ms budget · {windowSeconds} s</span>
        <span>{peak ? `Peak ${peak.toFixed(1)} ms` : `0–${scale} ms`}</span>
      </div>
    </figure>
  );
}
