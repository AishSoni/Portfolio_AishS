export const stopIds = [
  "kiosk", "philosophy", "selected-work", "more-work", "experience",
  "life-beyond", "crossroads", "contact", "closing",
] as const;

export const stopPositionTolerance = 1e-8;
export const metresPerPixel = 0.012;
export const inputLeadSeconds = 0.075;
export const brakeSeconds = 0.1;

export const railPathSliderLimits = { min: 0, max: 1, step: 0.0001 } as const;
export const railSnapMarginLimits = { min: 0, max: 0.1, step: 0.0001 } as const;
export const railSnapSpeedRatio = 0.35;
export const railSnapBrakeSeconds = 0.32;

// Distances along the normalized rail (0–1), measured outward from each authored stop.
export const defaultRailSnapMargins = {
  kiosk: { before: 0, after: 0.004 },
  philosophy: { before: 0.004, after: 0.004 },
  "selected-work": { before: 0.004, after: 0.004 },
  "more-work": { before: 0.004, after: 0.004 },
  experience: { before: 0.004, after: 0.004 },
  "life-beyond": { before: 0.004, after: 0.004 },
  crossroads: { before: 0.004, after: 0.004 },
  contact: { before: 0.004, after: 0.004 },
  closing: { before: 0.004, after: 0 },
} as const satisfies RailSnapMargins;

export type RailSnapMargins = Readonly<Record<(typeof stopIds)[number], Readonly<{ before: number; after: number }>>>;

export const wheelLinePixels = 16;
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
export const reducedWheelBurstMs = 180;
export const reducedTouchThresholdPixels = 35;
