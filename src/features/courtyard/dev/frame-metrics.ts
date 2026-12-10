import { frameSpikeThresholdMs } from "./performance-constants";

export function summarizeFrameIntervals(intervals: readonly number[]) {
  if (!intervals.length) return null;
  const sorted = [...intervals].sort((a, b) => a - b);
  const total = intervals.reduce((sum, ms) => sum + ms, 0);
  const percentile = (p: number) => {
    const index = p * (sorted.length - 1);
    const low = Math.floor(index);
    return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low);
  };
  return {
    count: intervals.length,
    averageFps: total > 0 ? 1000 * intervals.length / total : 0,
    p50: percentile(0.50),
    p95: percentile(0.95),
    p99: percentile(0.99),
    over50: intervals.filter((ms) => ms > frameSpikeThresholdMs).length,
  };
}
