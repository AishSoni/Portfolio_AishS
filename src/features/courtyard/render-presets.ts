export const fpsLocks = [24, 30, 60, 72, 90, 120, 144] as const;
export type FpsLock = (typeof fpsLocks)[number];

export type RenderSettings = {
  fps: FpsLock;
  dpr: number;
  speed: number;
  verticalFov: number | null;
  cel: boolean;
  bloom: boolean;
};

// Starting values for the Base device comparison.
export const renderPresets = {
  Desktop: { fps: 60, dpr: 1.5, speed: 4, verticalFov: null, cel: true, bloom: true },
  Mobile: { fps: 60, dpr: 1, speed: 3, verticalFov: null, cel: true, bloom: true },
} as const satisfies Record<string, RenderSettings>;

export type PresetName = keyof typeof renderPresets;
