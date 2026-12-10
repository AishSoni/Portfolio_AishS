import type { ReactNode } from "react";

export default function SettingRow({ label, children, onReset, resetDisabled }: {
  label: string;
  children: ReactNode;
  onReset: () => void;
  resetDisabled: boolean;
}) {
  return (
    <div className="perf-setting">
      <label>
        <span>{label}</span>
        {children}
      </label>
      <button type="button" aria-label={`Reset ${label}`} disabled={resetDisabled} onClick={onReset}>
        Reset
      </button>
    </div>
  );
}
