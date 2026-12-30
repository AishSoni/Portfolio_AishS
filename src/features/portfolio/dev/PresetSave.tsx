import { useState } from "react";
import { cameraPresetFile, graphicsPresetFile, kioskPresetFile, philosophyPresetFile, presetSaveEndpoint } from "../portfolio-constants";
import type { PresetName } from "../render-presets";

const presetFiles = { graphics: graphicsPresetFile, camera: cameraPresetFile, kiosk: kioskPresetFile, philosophy: philosophyPresetFile };

export default function PresetSave<T>({ kind, name, value, onSaved }: {
  kind: keyof typeof presetFiles;
  name: PresetName;
  value: () => T;
  onSaved: (presets: Record<PresetName, T>) => void;
}) {
  const [message, setMessage] = useState<{ name: PresetName; text: string }>();
  const [saving, setSaving] = useState(false);
  if (process.env.NODE_ENV !== "development") return null;

  async function save() {
    setSaving(true);
    setMessage(undefined);
    try {
      const response = await fetch(presetSaveEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, name, preset: value() }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Could not save ${name} ${kind} preset (HTTP ${response.status}).`);
      }
      onSaved(await response.json() as Record<PresetName, T>);
      setMessage({ name, text: `Saved ${name} to ${presetFiles[kind]}.` });
    } catch (error) {
      setMessage({ name, text: error instanceof Error ? error.message : `Could not save ${name} ${kind} preset.` });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="perf-preset-save" aria-live="polite">
      <button disabled={saving} onClick={save}>{saving ? "Saving…" : `Save ${name} ${kind} preset`}</button>
      {message?.name === name && <p>{message.text}</p>}
    </div>
  );
}
