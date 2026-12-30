import { useEffect, useState, useSyncExternalStore } from "react";
import type { PresetName } from "../render-presets";
import type { PortfolioSession } from "../session";
import { philosophyCueWindows, philosophyShot } from "../sections/philosophy/presentation";
import {
  philosophyBodyColors, philosophyBodyContrast, philosophyBodyLayout, philosophyCueColors, philosophyCueRanges,
  philosophyHeadlineContrast, philosophyHeadlineLayout, philosophyMotionRanges, philosophyScrollSpeed, sakuraRanges,
  type PhilosophyContrast, type PhilosophyCue, type PhilosophyPreset,
} from "../sections/philosophy/presets";
import PresetSave from "./PresetSave";
import SettingRow from "./SettingRow";

const portraitQuery = "(orientation: portrait)";

export default function PhilosophyControls({ session, canTune }: { session: PortfolioSession; canTune: boolean }) {
  const [name, setName] = useState<PresetName>(() => matchMedia(portraitQuery).matches ? "Mobile" : "Desktop");
  const [index, setIndex] = useState(0);
  const [previewAt, setPreviewAt] = useState<number | null>(null);
  const [saved, setSaved] = useState(session.philosophyPresets);
  const [drafts, setDrafts] = useState(session.philosophyPresentation);
  const settings = drafts[name];
  const baseline = saved[name];
  const cue = settings.cues[index];
  const savedCue = baseline.cues[index];
  const stop = session.rail.stopProgress("philosophy");
  const shot = philosophyShot(index, stop, cue);
  const phase = Math.round(100 * ((previewAt ?? shot.readAt) - shot.start) / (shot.end - shot.start));
  const { loading } = session;
  useSyncExternalStore(loading.subscribe, loading.getVersion, loading.getVersion);
  const ready = loading.status("philosophy") === "ready";
  const dirty = settings.scrollSpeed !== baseline.scrollSpeed ||
    sakuraRanges.some(([key]) => settings.sakura[key] !== baseline.sakura[key]) ||
    [...philosophyHeadlineContrast, ...philosophyCueColors].some(([key]) =>
      settings.contrast.headline[key] !== baseline.contrast.headline[key]) ||
    [...philosophyBodyContrast, ...philosophyBodyColors].some(([key]) =>
      settings.contrast.body[key] !== baseline.contrast.body[key]) ||
    settings.cues.some((cue, index) => {
      const saved = baseline.cues[index];
      return philosophyCueRanges.some(([key]) => cue[key] !== saved[key]) ||
        philosophyBodyLayout.some(([key]) => cue.body[key] !== saved.body[key]);
    });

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

  function updateCue(change: Partial<PhilosophyCue>, beat: "entry" | "exit" | "reading" = "reading") {
    const next = { ...cue, ...change };
    update({ ...settings, cues: settings.cues.map((value, shot) => shot === index ? next : value) });
    const frame = philosophyShot(index, stop, next);
    const progress = beat === "entry" ? (frame.start + frame.enterEnd) / 2
      : beat === "exit" ? (frame.exitStart + frame.end) / 2 : null;
    preview(index, progress, next);
  }

  function updateBody(key: keyof PhilosophyCue["body"], value: number) {
    updateCue({ body: { ...cue.body, [key]: value } });
  }

  function updateContrast<S extends keyof PhilosophyContrast, K extends keyof PhilosophyContrast[S]>(
    part: S, key: K, value: PhilosophyContrast[S][K],
  ) {
    const { contrast } = settings;
    update({ ...settings, contrast: { ...contrast, [part]: { ...contrast[part], [key]: value } } });
    preview(index);
  }

  function contrastFields<T, N extends keyof T, C extends keyof T>(
    current: T, saved: T,
    ranges: readonly (readonly [N, string, number, number, number])[],
    colors: readonly (readonly [C, string])[],
    setNumber: (key: N, value: number) => void, setColor: (key: C, value: string) => void,
  ) {
    return <>
      {ranges.map(([key, label, min, max, step]) => (
        <SettingRow key={String(key)} label={label} resetDisabled={current[key] === saved[key]}
          onReset={() => setNumber(key, Number(saved[key]))}>
          <input type="range" min={min} max={max} step={step} value={Number(current[key])}
            onChange={(event) => setNumber(key, event.currentTarget.valueAsNumber)} />
          <span className="perf-range-value" aria-hidden="true">{String(current[key])}</span>
        </SettingRow>
      ))}
      {colors.map(([key, label]) => (
        <SettingRow key={String(key)} label={label} resetDisabled={current[key] === saved[key]}
          onReset={() => setColor(key, String(saved[key]))}>
          <input type="color" value={String(current[key])} onChange={(event) => setColor(key, event.currentTarget.value)} />
        </SettingRow>
      ))}
    </>;
  }

  function preview(shotIndex: number, progress: number | null = null, next = settings.cues[shotIndex]) {
    setPreviewAt(progress);
    session.previewPhilosophy(progress ?? philosophyShot(shotIndex, stop, next).readAt);
  }

  function cueSliders(ranges: readonly (typeof philosophyCueRanges)[number][], framing: boolean) {
    function adjust(key: (typeof philosophyCueRanges)[number][0], value: number) {
      updateCue({ [key]: value }, framing ? "reading" : key === "exit" ? "exit" : "entry");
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
             preview(next);
          }}>
            {philosophyCueWindows.map(({ title }, value) => <option key={title} value={value}>{title}</option>)}
          </select>
        </label>
        <div className="perf-actions">
          <button type="button" onClick={() => preview(index, previewAt)}>Return to preview</button>
          <button type="button" onClick={() => {
            setIndex(0);
            setPreviewAt(null);
            session.replayPhilosophy();
          }}>Return to sakura stop</button>
        </div>
        <label className="perf-setting">Scrub shot (%)
          <input type="range" min="0" max="99" step="1" value={phase}
             onChange={(event) => preview(index, shot.start + (shot.end - shot.start) * event.currentTarget.valueAsNumber / 100)} />
        </label>
        <details>
          <summary>Headline layout</summary>
          {cueSliders(philosophyHeadlineLayout, true)}
        </details>
        <details>
          <summary>Paragraph layout</summary>
          {philosophyBodyLayout.map(([key, label, min, max, step]) => (
            <SettingRow key={key} label={label} resetDisabled={cue.body[key] === savedCue.body[key]}
              onReset={() => updateBody(key, savedCue.body[key])}>
              <input type="range" min={min} max={max} step={step} value={cue.body[key]}
                onChange={(event) => updateBody(key, event.currentTarget.valueAsNumber)} />
              <span className="perf-range-value" aria-hidden="true">{cue.body[key]}</span>
            </SettingRow>
          ))}
        </details>
        <details>
          <summary>Headline contrast · all shots</summary>
          {contrastFields(settings.contrast.headline, baseline.contrast.headline,
            philosophyHeadlineContrast, philosophyCueColors,
            (key, value) => updateContrast("headline", key, value),
            (key, value) => updateContrast("headline", key, value))}
        </details>
        <details>
          <summary>Paragraph contrast · all shots</summary>
          {contrastFields(settings.contrast.body, baseline.contrast.body,
            philosophyBodyContrast, philosophyBodyColors,
            (key, value) => updateContrast("body", key, value),
            (key, value) => updateContrast("body", key, value))}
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
          preview(index);
        }}>Reset to saved</button>
        <PresetSave kind="philosophy" name={name} value={() => settings} onSaved={setSaved} />
      </fieldset>
    </details>
  );
}
