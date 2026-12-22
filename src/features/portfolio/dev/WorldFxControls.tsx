import { useState, type ReactNode } from "react";
import { worldFxRanges, type WorldFxSettings } from "../render-preset-constants";
import SettingRow from "./SettingRow";

export default function WorldFxControls({ settings, saved, update, canTune, save, onPlayBoot }: {
  settings: WorldFxSettings;
  saved: WorldFxSettings;
  update: (change: Partial<WorldFxSettings>) => void;
  canTune: boolean;
  save?: ReactNode;
  onPlayBoot?: () => boolean;
}) {
  const dirty = worldFxRanges.some(([key]) => settings[key] !== saved[key]);
  const [bootStatus, setBootStatus] = useState("");

  return (
    <details className="perf-panel perf-shaders" data-portfolio-world-fx-controls>
      <summary>World effects</summary>
      <fieldset aria-label="World effect settings" disabled={!canTune}>
        {worldFxRanges.map(([key, label, min, max, step]) => (
          <SettingRow key={key} label={label} resetDisabled={settings[key] === saved[key]}
            onReset={() => update({ [key]: saved[key] } as Partial<WorldFxSettings>)}>
            <input type="range" min={min} max={max} step={step} value={settings[key]}
              onChange={(event) => update({ [key]: event.currentTarget.valueAsNumber } as Partial<WorldFxSettings>)} />
            <span className="perf-range-value" aria-hidden="true">{settings[key].toFixed(step < 0.01 ? 3 : 2)}</span>
          </SettingRow>
        ))}
        <div className="perf-actions">
          {onPlayBoot && (
            <button type="button" onClick={() => setBootStatus(onPlayBoot()
              ? "Boot-up playing."
              : "Open the kiosk to play the boot-up.")}>Play boot-up</button>
          )}
          <button type="button" disabled={!dirty} onClick={() => update({ ...saved })}>Reset world effects to saved</button>
        </div>
        {bootStatus && <small role="status">{bootStatus}</small>}
        {save}
      </fieldset>
    </details>
  );
}
