import { useEffect, useState, useSyncExternalStore } from "react";
import type { PresetName } from "../render-presets";
import type { PortfolioSession } from "../session";
import { philosophyCueWindows } from "../sections/philosophy/presentation";
import {
  philosophyCueColors, philosophyCueRanges, philosophyMotionRanges, philosophyScrollSpeed, philosophyTypeRanges, sakuraRanges,
  type PhilosophyCue, type PhilosophyPreset,
} from "../sections/philosophy/presets";
import PresetSave from "./PresetSave";
import SettingRow from "./SettingRow";

const settledPhase = 55;
const portraitQuery = "(orientation: portrait)";

export default function PhilosophyControls({ session, canTune }: { session: PortfolioSession; canTune: boolean }) {
  const [name, setName] = useState<PresetName>(() => matchMedia(portraitQuery).matches ? "Mobile" : "Desktop");
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState(settledPhase);
  const [saved, setSaved] = useState(session.philosophyPresets);
  const [drafts, setDrafts] = useState(session.philosophyPresentation);
  const settings = drafts[name];
  const baseline = saved[name];
  const cue = settings.cues[index];
  const savedCue = baseline.cues[index];
  const { loading } = session;
  useSyncExternalStore(loading.subscribe, loading.getVersion, loading.getVersion);
  const ready = loading.status("philosophy") === "ready";
  const dirty = settings.scrollSpeed !== baseline.scrollSpeed ||
    sakuraRanges.some(([key]) => settings.sakura[key] !== baseline.sakura[key]) ||
    settings.cues.some((cue, shot) => [...philosophyCueRanges, ...philosophyCueColors]
      .some(([key]) => cue[key] !== baseline.cues[shot][key]));

  useEffect(() => {
    const portrait = matchMedia(portraitQuery);
    const sync = () => setName(portrait.matches ? "Mobile" : "Desktop");
    portrait.addEventListener("change", sync);
    sync();
    return () => portrait.removeEventListener("change", sync);
  }, []);

  function update(next: PhilosophyPreset) {
    const updated = { ...session.philosophyPresentation, [name]: next };
    session.philosophyPresentation = updated;
    setDrafts(updated);
  }

  function updateCue(change: Partial<PhilosophyCue>, at: number) {
    update({ ...settings, cues: settings.cues.map((value, shot) => shot === index ? { ...value, ...change } : value) });
    preview(index, at);
  }

  function preview(shotIndex: number, at: number) {
    const shot = philosophyCueWindows[shotIndex];
    const start = shot.start ?? session.rail.stopProgress("philosophy");
    setPhase(at);
    session.previewPhilosophy(start + (shot.end - start) * at / 100);
  }

  function cueSliders(ranges: readonly (typeof philosophyCueRanges)[number][], framing: boolean) {
    function adjust(key: (typeof philosophyCueRanges)[number][0], value: number) {
      const entrance = key === "entrance" ? value : cue.entrance;
      const at = framing ? settledPhase : Math.round(key === "exit" ? 100 - value * 50 : entrance * 50);
      updateCue({ [key]: value }, at);
    }

    return ranges.map(([key, label, min, max, step]) => (
      <SettingRow key={key} label={label} resetDisabled={cue[key] === savedCue[key]}
        onReset={() => adjust(key, savedCue[key])}>
        <input type="range" min={min} max={max} step={step} value={cue[key]}
          onChange={(event) => adjust(key, event.currentTarget.valueAsNumber)} />
        <span className="perf-range-value" aria-hidden="true">{cue[key]}</span>
      </SettingRow>
    ));
  }

  return (
    <details className="perf-panel perf-philosophy" data-portfolio-philosophy-controls>
      <summary>Philosophy &amp; sakura</summary>
      <p className="perf-setting">Editing {name} preset. Resize or rotate to switch.</p>
      {!ready && <p className="perf-setting">Controls become available when Philosophy loads.</p>}
      <fieldset disabled={!canTune || !ready}>
        <SettingRow label="Scroll speed (% of camera cap)" resetDisabled={settings.scrollSpeed === baseline.scrollSpeed}
          onReset={() => update({ ...settings, scrollSpeed: baseline.scrollSpeed })}>
          <input type="range" min={philosophyScrollSpeed.min} max={philosophyScrollSpeed.max}
            step={philosophyScrollSpeed.step} value={settings.scrollSpeed} aria-describedby="philosophy-scroll-speed"
            onChange={(event) => update({ ...settings, scrollSpeed: event.currentTarget.valueAsNumber })} />
          <span className="perf-range-value" aria-hidden="true">{settings.scrollSpeed}%</span>
        </SettingRow>
        <p className="perf-setting" id="philosophy-scroll-speed">From the sakura stop to the first-floor landing, in either direction.</p>
        <label className="perf-setting">Preview and edit shot
          <select value={index} onChange={(event) => {
            const next = Number(event.currentTarget.value);
            setIndex(next);
            preview(next, settledPhase);
          }}>
            {philosophyCueWindows.map(({ title }, value) => <option key={title} value={value}>{title}</option>)}
          </select>
        </label>
        <div className="perf-actions">
          <button type="button" onClick={() => preview(index, phase)}>Return to preview</button>
          <button type="button" onClick={() => {
            setIndex(0);
            setPhase(settledPhase);
            session.replayPhilosophy();
          }}>Return to sakura stop</button>
        </div>
        <label className="perf-setting">Scrub shot (%)
          <input type="range" min="0" max="99" step="1" value={phase}
            onChange={(event) => preview(index, event.currentTarget.valueAsNumber)} />
        </label>
        <details>
          <summary>Type and contrast</summary>
          {cueSliders(philosophyTypeRanges, true)}
          {philosophyCueColors.map(([key, label]) => (
            <SettingRow key={key} label={label} resetDisabled={cue[key] === savedCue[key]}
              onReset={() => updateCue({ [key]: savedCue[key] }, settledPhase)}>
              <input type="color" value={cue[key]}
                onChange={(event) => updateCue({ [key]: event.currentTarget.value }, settledPhase)} />
            </SettingRow>
          ))}
        </details>
        <details>
          <summary>Motion along the rail</summary>
          {cueSliders(philosophyMotionRanges, false)}
        </details>
        <details>
          <summary>Sakura fall</summary>
          {sakuraRanges.map(([key, label, min, max, step]) => (
            <SettingRow key={key} label={label} resetDisabled={settings.sakura[key] === baseline.sakura[key]}
              onReset={() => update({ ...settings, sakura: { ...settings.sakura, [key]: baseline.sakura[key] } })}>
              <input type="range" min={min} max={max} step={step} value={settings.sakura[key]}
                onChange={(event) => update({ ...settings, sakura: { ...settings.sakura, [key]: event.currentTarget.valueAsNumber } })} />
              <span className="perf-range-value" aria-hidden="true">{settings.sakura[key]}</span>
            </SettingRow>
          ))}
        </details>
        <button type="button" disabled={!dirty} onClick={() => {
          update(baseline);
          preview(index, settledPhase);
        }}>Reset to saved</button>
        <PresetSave kind="philosophy" name={name} value={() => settings} onSaved={setSaved} />
      </fieldset>
    </details>
  );
}
