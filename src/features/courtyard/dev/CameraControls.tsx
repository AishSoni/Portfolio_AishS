import { useRef, useState, type ReactNode } from "react";
import type { RailController } from "../rail/controller";
import { railPathSliderLimits, railSnapMarginLimits } from "../rail/rail-constants";
import type { StopId } from "../rail/rail";
import { presetLimits } from "../render-preset-constants";
import type { PresetName, RenderPreset } from "../render-presets";
import SettingRow from "./SettingRow";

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
  const firstStop = stops[0].id;
  const [stopId, selectStop] = useState<StopId>(firstStop);
  const [slider, setSlider] = useState<number | null>(null);
  const fovInput = useRef<HTMLInputElement>(null);
  const { speed, verticalFov, snapMargins } = camera;
  const center = rail.stopProgress(stopId);
  const current = snapMargins[stopId];
  const start = Math.max(0, center - current.before);
  const end = Math.min(1, center + current.after);
  const position = slider ?? progress;
  const kiosk = rail.stopProgress("kiosk");

  function changeMargin(side: (typeof sides)[number], value: number) {
    update({ snapMargins: { ...snapMargins, [stopId]: { ...current, [side]: value } } });
  }

  return (
    <details className="perf-panel perf-camera" data-courtyard-camera-controls>
      <summary>Camera controls</summary>
      {presetControl}
      <SettingRow label="Speed cap (m/s)" resetDisabled={speed === saved.speed} onReset={() => update({ speed: saved.speed })}>
        <input type="number" {...presetLimits.speed} value={speed}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber;
            if (value >= presetLimits.speed.min && value <= presetLimits.speed.max) update({ speed: value });
          }} />
      </SettingRow>
      <SettingRow label="Vertical FoV (°)" resetDisabled={verticalFov === saved.verticalFov} onReset={() => {
        if (fovInput.current) fovInput.current.value = String(saved.verticalFov ?? "");
        update({ verticalFov: saved.verticalFov });
      }}>
        <input type="number" {...presetLimits.verticalFov} placeholder="Exported"
          ref={fovInput} defaultValue={verticalFov ?? ""} key={preset}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber;
            if (value >= presetLimits.verticalFov.min && value <= presetLimits.verticalFov.max) update({ verticalFov: value });
            else if (!event.currentTarget.value) update({ verticalFov: null });
          }}
          onBlur={(event) => { event.currentTarget.value = String(verticalFov ?? ""); }} />
      </SettingRow>
      <SettingRow label="Path preview" resetDisabled={!canPreview || position === kiosk}
        onReset={() => {
          rail.seek(kiosk);
          setSlider(null);
        }}>
        <input type="range" {...railPathSliderLimits} value={position} disabled={!canPreview}
          onChange={(event) => {
            const u = event.currentTarget.valueAsNumber;
            rail.seek(u);
            setSlider(u);
          }}
          onPointerUp={() => setSlider(null)} onPointerCancel={() => setSlider(null)}
          onKeyUp={() => setSlider(null)} onBlur={() => setSlider(null)} />
        <span className="perf-range-value" aria-hidden="true">{(position * 100).toFixed(2)}%</span>
      </SettingRow>
      <fieldset>
        <legend>Rail snapping</legend>
        <SettingRow label="Stop" resetDisabled={stopId === firstStop} onReset={() => selectStop(firstStop)}>
          <select value={stopId} onChange={(event) => selectStop(event.currentTarget.value as StopId)}>
            {stops.map(({ id }) => <option key={id}>{id}</option>)}
          </select>
        </SettingRow>
        <p>Window {start.toFixed(4)}–{end.toFixed(4)} · stop at {center.toFixed(4)}</p>
        {sides.map((side) => (
          <SettingRow key={side} label={`Margin ${side} (0–1)`}
            resetDisabled={current[side] === saved.snapMargins[stopId][side]}
            onReset={() => changeMargin(side, saved.snapMargins[stopId][side])}>
            <input type="number" {...railSnapMarginLimits} value={current[side]}
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber;
                if (value >= railSnapMarginLimits.min && value <= railSnapMarginLimits.max) {
                  changeMargin(side, value);
                }
              }} />
          </SettingRow>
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
