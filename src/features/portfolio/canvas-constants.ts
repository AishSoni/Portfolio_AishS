export const canvasStartupTimeoutMs = 10_000;
export const canvasRecoveryTimeoutMs = 5_000;
export const canvasRetryLimit = 3;
export const canvasRetryDelayMs = 500;

export const canvasRendererOptions = {
  antialias: false,
  alpha: false,
  powerPreference: "high-performance",
} as const;
