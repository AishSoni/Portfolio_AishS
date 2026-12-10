export const benchmarkWarmupMs = 750;
export const benchmarkMaxSpeed = 4;

export const performanceSampleLimit = 480;
export const performancePublishIntervalMs = 240;
export const recentFpsWindowMs = 1_000;
export const frameSpikeThresholdMs = 50;
export const recentSpikeLimit = 4;

export const liveFrameGraph = { windowSeconds: 3, width: 332, height: 62, minScaleMs: 50 } as const;
export const perfLogsPerSecond = 4;
export const gpuSampleEveryFrames = 12;
export const gpuPendingQueryLimit = 9;
