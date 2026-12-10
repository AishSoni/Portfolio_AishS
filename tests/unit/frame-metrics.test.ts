import { expect, test } from "vitest";
import { summarizeFrameIntervals } from "../../src/features/courtyard/dev/frame-metrics";

test("summarizes the duration of the rendered intervals", () => {
  const metrics = summarizeFrameIntervals([10, 20, 30])!;
  expect(metrics.averageFps).toBe(50);
  expect(metrics.p50).toBeGreaterThanOrEqual(10);
  expect(metrics.p95).toBeGreaterThanOrEqual(metrics.p50);
  expect(metrics.p95).toBeLessThanOrEqual(30);
});
