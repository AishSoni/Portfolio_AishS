import { useState } from "react";
import { kioskEffectRanges, type KioskEffect, type KioskPresets } from "../kiosk-presets";
import { presetNames } from "../render-preset-constants";
import type { PresetName } from "../render-presets";
import type { PortfolioSession } from "../session";
import PresetSave from "./PresetSave";
import SettingRow from "./SettingRow";

function formatValue(key: keyof KioskEffect, value: number) {
  if (key === "pixelSize") return `${value} px`;
  if (key === "aoeRadius" || key === "persistence") return `${value}×`;
  return `${Math.round(value * 100)}%`;
}

export default function KioskControls({ session, canTune, visible }: {
  session: PortfolioSession; canTune: boolean; visible: boolean;
}) {
  const [name, setName] = useState(session.defaultPreset);
  const [saved, setSaved] = useState(session.kioskPresets);
  const [drafts, setDrafts] = useState<Partial<KioskPresets>>({});
  const settings = drafts[name] ?? saved[name];
  const dirty = kioskEffectRanges.some(([key]) => settings[key] !== saved[name][key]);

  function select(next: PresetName) {
    session.kioskEffect = drafts[next] ?? saved[next];
    setName(next);
  }

  function update(value: KioskEffect) {
    session.kioskEffect = value;
    setDrafts((current) => ({ ...current, [name]: value }));
  }

  return (
    <details className="perf-panel perf-kiosk" data-portfolio-kiosk-controls hidden={!visible}>
      <summary>Kiosk effect</summary>
      <fieldset aria-label="Kiosk effect settings" disabled={!canTune}>
        <SettingRow label="Kiosk preset" resetDisabled={name === session.defaultPreset}
          onReset={() => select(session.defaultPreset)}>
          <select value={name} onChange={(event) => select(event.currentTarget.value as PresetName)}>
            {presetNames.map((preset) => <option key={preset}>{preset}</option>)}
          </select>
        </SettingRow>
        {kioskEffectRanges.map(([key, label, min, max, step]) => (
          <SettingRow key={key} label={label} resetDisabled={settings[key] === saved[name][key]}
            onReset={() => update({ ...settings, [key]: saved[name][key] })}>
            <input type="range" min={min} max={max} step={step} value={settings[key]}
              onChange={(event) => update({ ...settings, [key]: event.currentTarget.valueAsNumber })} />
            <span className="perf-range-value" aria-hidden="true">{formatValue(key, settings[key])}</span>
          </SettingRow>
        ))}
        <button type="button" disabled={!dirty} onClick={() => update(saved[name])}>Reset to saved</button>
        <PresetSave kind="kiosk" name={name} value={() => settings} onSaved={setSaved} />
      </fieldset>
    </details>
  );
}
