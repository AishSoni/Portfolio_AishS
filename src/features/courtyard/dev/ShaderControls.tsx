import {
  bloomRanges, celPreviewModes, celRanges, defaultOrtonTuning, inkRanges, ortonRanges, type TuningRange,
} from "../render-preset-constants";
import type { BloomTuning, CelTuning, OrtonTuning, RenderSettings } from "../render-presets";

type NumericKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T] & string;

function ShaderRanges<T>({
  ranges, values, change,
}: {
  ranges: readonly TuningRange<NumericKey<T>>[];
  values: T;
  change: (change: Partial<T>) => void;
}) {
  return ranges.map(([key, label, min, max, step]) => (
    <label key={String(key)}>
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={Number(values[key])}
        onChange={(event) => change({ [key]: event.currentTarget.valueAsNumber } as Partial<T>)} />
      <span aria-hidden="true">{Number(values[key])}</span>
    </label>
  ));
}

export default function ShaderControls({ settings, saved, update }: {
  settings: RenderSettings;
  saved: RenderSettings;
  update: (change: Partial<RenderSettings>) => void;
}) {
  const { celTuning, bloomTuning, ortonTuning } = settings;
  const changeCel = (change: Partial<CelTuning>) => update({ celTuning: { ...celTuning, ...change } });
  const changeBloom = (change: Partial<BloomTuning>) => update({ bloomTuning: { ...bloomTuning, ...change } });
  const changeOrton = (change: Partial<OrtonTuning>) => update({ ortonTuning: { ...ortonTuning, ...change } });
  const canUseOrton = settings.cel && settings.bloom && celTuning.view === 0;

  return (
    <>
      <details className="perf-panel perf-shaders">
        <summary>Cel shader</summary>
        <label><input type="checkbox" checked={settings.cel}
          onChange={(event) => update({ cel: event.currentTarget.checked })} /> Enable cel shader</label>
        <fieldset disabled={!settings.cel}>
          <label>Preview
            <select value={celTuning.view} onChange={(event) => changeCel({ view: Number(event.currentTarget.value) })}>
              {celPreviewModes.map((view, index) => <option key={view} value={index}>{view}</option>)}
            </select>
          </label>
          <ShaderRanges ranges={celRanges} values={celTuning} change={changeCel} />
          <details>
            <summary>Ink and edge detection</summary>
            <label>Ink tint
              <input type="color" value={celTuning.inkTint} onChange={(event) => changeCel({ inkTint: event.currentTarget.value })} />
            </label>
            <ShaderRanges ranges={inkRanges} values={celTuning} change={changeCel} />
          </details>
        </fieldset>
        <button onClick={() => update({ celTuning: saved.celTuning })}>Reset cel tuning</button>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Bloom</summary>
        <label><input type="checkbox" checked={settings.bloom} disabled={!settings.cel}
          onChange={(event) => update({ bloom: event.currentTarget.checked })} /> Enable bloom</label>
        <fieldset disabled={!settings.cel || !settings.bloom}>
          <label>Tint
            <input type="color" value={bloomTuning.tint} onChange={(event) => changeBloom({ tint: event.currentTarget.value })} />
          </label>
          <ShaderRanges ranges={bloomRanges} values={bloomTuning} change={changeBloom} />
        </fieldset>
        <button onClick={() => update({ bloomTuning: saved.bloomTuning })}>Reset bloom tuning</button>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Orton Effect</summary>
        <label><input type="checkbox" checked={ortonTuning.enabled} disabled={!canUseOrton}
          onChange={(event) => changeOrton({ enabled: event.currentTarget.checked })} /> Enable Orton Effect</label>
        <fieldset disabled={!canUseOrton || !ortonTuning.enabled}>
          <ShaderRanges ranges={ortonRanges} values={ortonTuning} change={changeOrton} />
        </fieldset>
        <small>{canUseOrton
          ? "Blurs the finished cel image, including ink. Session only."
          : "Orton Effect requires Bloom and the Cel shader’s Final preview."}</small>
        <br />
        <button onClick={() => changeOrton({ radius: defaultOrtonTuning.radius, opacity: defaultOrtonTuning.opacity })}>
          Reset Orton Effect tuning
        </button>
      </details>
    </>
  );
}
