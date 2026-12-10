export const stopIds = [
  "kiosk", "philosophy", "selected-work", "more-work", "experience",
  "life-beyond", "crossroads", "contact", "closing",
] as const;

export const stopPositionTolerance = 1e-8;
export const metresPerPixel = 0.012;
export const inputLeadSeconds = 0.075;
export const brakeSeconds = 0.1;
export const pullInMetres = 0.24;

export const wheelLinePixels = 16;
export const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
export const reducedWheelBurstMs = 180;
export const reducedTouchThresholdPixels = 35;
