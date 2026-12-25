import {
  bakedLightingRanges, bakedLightmapResolution, bloomRanges, celPreviewModes, celRanges, inkRanges, ortonRanges,
  vignetteRanges,
  type TuningRange,
} from "../render-preset-constants";
import type { PortfolioState } from "../portfolio-store";
import type { BakedLightingTuning, BloomTuning, CelTuning, OrtonTuning, RenderSettings, VignetteTuning } from "../render-presets";
import SettingRow from "./SettingRow";

type NumericKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T] & string;

function ShaderRanges<T>({
  ranges, values, saved, change, disabled,
}: {
  ranges: readonly TuningRange<NumericKey<T>>[];
  values: T;
  saved: T;
  change: (change: Partial<T>) => void;
  disabled: boolean;
}) {
  return ranges.map(([key, label, min, max, step]) => (
    <SettingRow key={key} label={label} resetDisabled={values[key] === saved[key]}
      onReset={() => change({ [key]: Number(saved[key]) } as Partial<T>)}>
      <input type="range" min={min} max={max} step={step} value={Number(values[key])}
        disabled={disabled}
        onChange={(event) => change({ [key]: event.currentTarget.valueAsNumber } as Partial<T>)} />
      <span className="perf-range-value" aria-hidden="true">{Number(values[key])}</span>
    </SettingRow>
  ));
}

export default function ShaderControls({ settings, saved, lighting, update }: {
  settings: RenderSettings;
  saved: RenderSettings;
  lighting: PortfolioState["bakedLighting"];
  update: (change: Partial<RenderSettings>) => void;
}) {
  const { celTuning, bloomTuning, ortonTuning, vignetteTuning, bakedLightingTuning } = settings;
  const changeLighting = (change: Partial<BakedLightingTuning>) =>
    update({ bakedLightingTuning: { ...bakedLightingTuning, ...change } });
  const changeCel = (change: Partial<CelTuning>) => update({ celTuning: { ...celTuning, ...change } });
  const changeBloom = (change: Partial<BloomTuning>) => update({ bloomTuning: { ...bloomTuning, ...change } });
  const changeOrton = (change: Partial<OrtonTuning>) => update({ ortonTuning: { ...ortonTuning, ...change } });
  const changeVignette = (change: Partial<VignetteTuning>) =>
    update({ vignetteTuning: { ...vignetteTuning, ...change } });
  const canUseOrton = settings.cel && settings.bloom && celTuning.view === 0;
  const canUseVignette = settings.cel && celTuning.view === 0;
  const bloomInactive = !settings.cel || !settings.bloom;
  const ortonInactive = !canUseOrton || !ortonTuning.enabled;
  const vignetteInactive = !canUseVignette || !vignetteTuning.enabled;

  return (
    <>
      <details className="perf-panel perf-shaders">
        <summary>Baked lighting</summary>
        <SettingRow label="Enable baked lighting" resetDisabled={settings.bakedLighting === saved.bakedLighting}
          onReset={() => update({ bakedLighting: saved.bakedLighting })}>
          <input type="checkbox" checked={settings.bakedLighting}
            onChange={(event) => update({ bakedLighting: event.currentTarget.checked })} />
        </SettingRow>
        <fieldset>
          <legend>{bakedLightmapResolution} px lightmaps</legend>
          <ShaderRanges ranges={bakedLightingRanges} values={bakedLightingTuning} saved={saved.bakedLightingTuning}
            change={changeLighting} disabled={lighting !== "on"} />
        </fieldset>
        <small role="status">
          {lighting === "loading" && "Loading the sun and lamp maps…"}
          {lighting === "failed" && "Could not load the maps. Live lighting is active; toggle off and on to retry."}
          {lighting === "on" && "Baked sun, lamp spill, and cast shadows are active."}
          {lighting === "off" && "Live lighting is active."}
        </small>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Cel shader</summary>
        <SettingRow label="Enable cel shader" resetDisabled={settings.cel === saved.cel}
          onReset={() => update({ cel: saved.cel })}>
          <input type="checkbox" checked={settings.cel}
            onChange={(event) => update({ cel: event.currentTarget.checked })} />
        </SettingRow>
        <fieldset>
          <SettingRow label="Preview" resetDisabled={celTuning.view === saved.celTuning.view}
            onReset={() => changeCel({ view: saved.celTuning.view })}>
            <select value={celTuning.view} disabled={!settings.cel}
              onChange={(event) => changeCel({ view: Number(event.currentTarget.value) })}>
              {celPreviewModes.map((view, index) => <option key={view} value={index}>{view}</option>)}
            </select>
          </SettingRow>
          <ShaderRanges ranges={celRanges} values={celTuning} saved={saved.celTuning}
            change={changeCel} disabled={!settings.cel} />
          <details>
            <summary>Ink and edge detection</summary>
            <SettingRow label="Ink tint" resetDisabled={celTuning.inkTint === saved.celTuning.inkTint}
              onReset={() => changeCel({ inkTint: saved.celTuning.inkTint })}>
              <input type="color" value={celTuning.inkTint} disabled={!settings.cel}
                onChange={(event) => changeCel({ inkTint: event.currentTarget.value })} />
            </SettingRow>
            <ShaderRanges ranges={inkRanges} values={celTuning} saved={saved.celTuning}
              change={changeCel} disabled={!settings.cel} />
          </details>
        </fieldset>
        <button onClick={() => update({ celTuning: saved.celTuning })}>Reset cel tuning</button>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Bloom</summary>
        <SettingRow label="Enable bloom" resetDisabled={settings.bloom === saved.bloom}
          onReset={() => update({ bloom: saved.bloom })}>
          <input type="checkbox" checked={settings.bloom} disabled={!settings.cel}
            onChange={(event) => update({ bloom: event.currentTarget.checked })} />
        </SettingRow>
        <fieldset>
          <SettingRow label="Tint" resetDisabled={bloomTuning.tint === saved.bloomTuning.tint}
            onReset={() => changeBloom({ tint: saved.bloomTuning.tint })}>
            <input type="color" value={bloomTuning.tint} disabled={bloomInactive}
              onChange={(event) => changeBloom({ tint: event.currentTarget.value })} />
          </SettingRow>
          <ShaderRanges ranges={bloomRanges} values={bloomTuning} saved={saved.bloomTuning}
            change={changeBloom} disabled={bloomInactive} />
        </fieldset>
        <button onClick={() => update({ bloomTuning: saved.bloomTuning })}>Reset bloom tuning</button>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Orton Effect</summary>
        <SettingRow label="Enable Orton Effect" resetDisabled={ortonTuning.enabled === saved.ortonTuning.enabled}
          onReset={() => changeOrton({ enabled: saved.ortonTuning.enabled })}>
          <input type="checkbox" checked={ortonTuning.enabled} disabled={!canUseOrton}
            onChange={(event) => changeOrton({ enabled: event.currentTarget.checked })} />
        </SettingRow>
        <fieldset>
          <ShaderRanges ranges={ortonRanges} values={ortonTuning} saved={saved.ortonTuning}
            change={changeOrton} disabled={ortonInactive} />
        </fieldset>
        <small>{canUseOrton
          ? "Blurs the finished cel image, including ink. Saved with graphics presets."
          : "Orton Effect requires Bloom and the Cel shader’s Final preview."}</small>
        <br />
        <button onClick={() => changeOrton({ radius: saved.ortonTuning.radius, opacity: saved.ortonTuning.opacity })}>
          Reset Orton Effect tuning
        </button>
      </details>
      <details className="perf-panel perf-shaders">
        <summary>Vignette</summary>
        <SettingRow label="Enable vignette" resetDisabled={vignetteTuning.enabled === saved.vignetteTuning.enabled}
          onReset={() => changeVignette({ enabled: saved.vignetteTuning.enabled })}>
          <input type="checkbox" checked={vignetteTuning.enabled} disabled={!canUseVignette}
            onChange={(event) => changeVignette({ enabled: event.currentTarget.checked })} />
        </SettingRow>
        <fieldset>
          <ShaderRanges ranges={vignetteRanges} values={vignetteTuning} saved={saved.vignetteTuning}
            change={changeVignette} disabled={vignetteInactive} />
        </fieldset>
        <small>{canUseVignette
          ? "Darkens the finished image at the end of the pipeline. Saved with graphics presets."
          : "Vignette requires the Cel shader’s Final preview."}</small>
        <br />
        <button onClick={() => changeVignette({
          strength: saved.vignetteTuning.strength,
          radius: saved.vignetteTuning.radius,
          softness: saved.vignetteTuning.softness,
        })}>
          Reset vignette tuning
        </button>
      </details>
    </>
  );
}
