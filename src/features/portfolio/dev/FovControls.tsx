import { useState } from "react";
import { cameraLimits, type FovKey } from "../camera-presets";
import { sampleFov } from "../rail/fov";
import { sampleRail, type Rail } from "../rail/rail";

const { min, max, step } = cameraLimits.verticalFov;
const editableAngle = (fov: number) => Math.max(min, Math.min(max, Number(fov.toFixed(1))));

function KeyAngle({ fov, onChange }: { fov: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState(String(fov));
  return (
    <label>
      Vertical FoV (°){" "}
      <input type="number" min={min} max={max} step={step} value={draft}
        onChange={({ currentTarget }) => {
          setDraft(currentTarget.value);
          const value = currentTarget.valueAsNumber;
          if (value >= min && value <= max) onChange(value);
        }}
        onBlur={() => setDraft(String(fov))} />
    </label>
  );
}

export default function FovControls({ rail, progress, keys, saved, canPreview, currentPosition, seek, update }: {
  rail: Rail;
  progress: number;
  keys: readonly FovKey[];
  saved: readonly FovKey[];
  canPreview: boolean;
  currentPosition: () => number;
  seek: (u: number) => void;
  update: (keys: readonly FovKey[]) => void;
}) {
  const [selectedU, select] = useState<number>();
  const selected = keys.find(({ u }) => u === selectedU);
  const fov = sampleFov(keys, progress, sampleRail(rail, progress));
  const canAdd = canPreview && keys.length < cameraLimits.maxFovKeys && !keys.some(({ u }) => u === progress);
  const matchesSaved = keys.length === saved.length &&
    keys.every((key, index) => key.u === saved[index].u && key.fov === saved[index].fov);

  function add(useExport: boolean) {
    const u = currentPosition();
    const existing = keys.find((key) => key.u === u);
    if (!existing && keys.length >= cameraLimits.maxFovKeys) return;
    seek(u);
    select(u);
    if (existing) return;
    const lens = sampleFov(keys, u, sampleRail(rail, u));
    const fov = useExport ? null : editableAngle(lens);
    update([...keys, { u, fov }].sort((a, b) => a.u - b.u));
  }

  function changeAngle(fov: number | null) {
    update(keys.map((key) => key.u === selectedU ? { u: key.u, fov } : key));
  }

  return (
    <fieldset className="perf-fov">
      <legend>FoV along the path</legend>
      <p>Preview: {fov.toFixed(1)}°. Scrub or jump to a stop, then add a key. Place exported keys on either side to limit where an override blends in and out.</p>
      <div className="perf-actions">
        <button disabled={!canAdd} onClick={() => add(false)}>Add FoV key here</button>
        <button disabled={!canAdd} onClick={() => add(true)}>Add exported key here</button>
      </div>
      <div className="perf-setting">
        <label>
          FoV key
          <select value={selected?.u ?? ""} disabled={!canPreview || keys.length === 0}
            onChange={({ currentTarget }) => {
              const u = Number(currentTarget.value);
              select(u);
              seek(u);
            }}>
            <option value="" disabled>{keys.length ? "Select a key" : "No keys"}</option>
            {keys.map(({ u, fov }) => (
              <option value={u} key={u}>{(u * 100).toFixed(4)}% · {fov === null ? "Exported" : `${fov}°`}</option>
            ))}
          </select>
        </label>
      </div>
      {selected && (
        <div className="perf-actions">
          {selected.fov === null ? (
            <button onClick={() => changeAngle(editableAngle(sampleRail(rail, selected.u)))}>Set custom FoV</button>
          ) : (
            <>
              <KeyAngle key={selected.u} fov={selected.fov} onChange={changeAngle} />
              <button onClick={() => changeAngle(null)}>Use exported FoV</button>
            </>
          )}
          <button disabled={!canPreview} onClick={() => seek(selected.u)}>Jump to key</button>
          <button onClick={() => {
            update(keys.filter(({ u }) => u !== selected.u));
            select(undefined);
          }}>Remove key</button>
        </div>
      )}
      <div className="perf-actions">
        <button disabled={matchesSaved} onClick={() => {
          select(undefined);
          update(saved);
        }}>Reset FoV keys</button>
      </div>
    </fieldset>
  );
}
