import { useState, type ReactNode } from "react";
import type { RailController } from "../rail/controller";
import { railPathSliderLimits, railSnapMarginLimits } from "../rail/rail-constants";
import type { StopId } from "../rail/rail";
import { presetLimits } from "../render-preset-constants";
import type { PresetName, RenderPreset } from "../render-presets";

const sides = ["before", "after"] as const;
type CameraSettings = RenderPreset["camera"];

export default function CameraControls({
  rail, progress, camera, saved, preset, presetControl, update, canPreview, save,
}: {
  rail: RailController;
  progress: number;
  camera: CameraSettings;
  saved: CameraSettings;
  preset: PresetName;
  presetControl: ReactNode;
  update: (camera: Partial<CameraSettings>) => void;
  canPreview: boolean;
  save: ReactNode;
}) {
  const stops = rail.rail.stops;
  const [stopId, selectStop] = useState<StopId>(stops[0].id);
  const [slider, setSlider] = useState<number | null>(null);
  const { speed, verticalFov, snapMargins } = camera;
  const center = rail.stopProgress(stopId);
  const current = snapMargins[stopId];
  const start = Math.max(0, center - current.before);
  const end = Math.min(1, center + current.after);
  const position = slider ?? progress;

  return (
    <details className="perf-panel perf-camera" data-courtyard-camera-controls>
      <summary>Camera controls</summary>
      {presetControl}
      <label>Speed cap (m/s)
        <input type="number" {...presetLimits.speed} value={speed}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber;
            if (value >= presetLimits.speed.min && value <= presetLimits.speed.max) update({ speed: value });
          }} />
      </label>
      <label>Vertical FoV (°)
        <input type="number" {...presetLimits.verticalFov} placeholder="Exported"
          defaultValue={verticalFov ?? ""} key={preset}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber;
            if (value >= presetLimits.verticalFov.min && value <= presetLimits.verticalFov.max) update({ verticalFov: value });
            else if (!event.currentTarget.value) update({ verticalFov: null });
          }}
          onBlur={(event) => { event.currentTarget.value = String(verticalFov ?? ""); }} />
      </label>
      <label className="perf-path">Path preview ({(position * 100).toFixed(2)}%)
        <input type="range" {...railPathSliderLimits} value={position} disabled={!canPreview}
          onChange={(event) => {
            const u = event.currentTarget.valueAsNumber;
            rail.seek(u);
            setSlider(u);
          }}
          onPointerUp={() => setSlider(null)} onPointerCancel={() => setSlider(null)}
          onKeyUp={() => setSlider(null)} onBlur={() => setSlider(null)} />
      </label>
      <fieldset>
        <legend>Rail snapping</legend>
        <label>Stop
          <select value={stopId} onChange={(event) => selectStop(event.currentTarget.value as StopId)}>
            {stops.map(({ id }) => <option key={id}>{id}</option>)}
          </select>
        </label>
        <p>Window {start.toFixed(4)}–{end.toFixed(4)} · stop at {center.toFixed(4)}</p>
        {sides.map((side) => (
          <label key={side}>Margin {side} (0–1)
            <input type="number" {...railSnapMarginLimits} value={current[side]}
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;
                if (value >= railSnapMarginLimits.min && value <= railSnapMarginLimits.max) {
                  update({ snapMargins: { ...snapMargins, [stopId]: { ...current, [side]: value } } });
                }
              }} />
          </label>
        ))}
        <div className="perf-actions">
          <button disabled={!canPreview || start === center} onClick={() => rail.previewSnap(start)}>Preview before</button>
          <button disabled={!canPreview || end === center} onClick={() => rail.previewSnap(end)}>Preview after</button>
          <button onClick={() => update({ snapMargins: { ...snapMargins, [stopId]: saved.snapMargins[stopId] } })}>
            Reset this stop
          </button>
        </div>
      </fieldset>
      {save}
    </details>
  );
}
