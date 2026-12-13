const windowSize = 32;
const slotTolerance = 0.2;
const periodTolerance = 0.01;

function estimatePeriod(intervals: number[]) {
  intervals.sort((a, b) => a - b);
  // Start near the short end: late callbacks often span multiple refresh slots.
  const shortInterval = intervals[Math.floor(windowSize / 5)];
  if (shortInterval < 1 || shortInterval > 100) return undefined;
  const singles = intervals.filter((interval) => interval <= shortInterval * 1.4);
  const base = singles.reduce((sum, interval) => sum + interval, 0) / singles.length;
  let time = 0;
  let slots = 0;
  let matches = 0;
  for (const interval of intervals) {
    const count = Math.max(1, Math.round(interval / base));
    if (interval > base * 4.25 || Math.abs(interval / base - count) > slotTolerance) continue;
    time += interval;
    slots += count;
    matches++;
  }
  return matches >= windowSize * 0.8 ? time / slots : undefined;
}

function samePeriod(a: number | undefined, b: number | undefined) {
  if (a === undefined || b === undefined) return a === b;
  return Math.abs(a / b - 1) <= periodTolerance;
}

export function createRefreshCadence() {
  let previousTick: number | undefined;
  let period: number | undefined;
  let pending: number | undefined;
  let pendingWindows = 0;
  let slot = 0;
  const intervals: number[] = [];

  return {
    get period() { return period; },
    get slot() { return slot; },
    tick(now: number) {
      const interval = now - (previousTick ?? now);
      previousTick = now;
      if (interval <= 0) return;
      // Count elapsed slots with the *previous* estimate, even when a callback was missed.
      slot += period === undefined ? 1 : Math.max(1, Math.round(interval / period));
      intervals.push(interval);
      if (intervals.length < windowSize) return;
      const estimate = estimatePeriod(intervals);
      intervals.length = 0;
      if (samePeriod(estimate, period)) {
        pendingWindows = 0;
        return;
      }
      if (!samePeriod(estimate, pending)) pendingWindows = 0;
      pending = estimate;
      // Require more evidence to give up a known rate than to first acquire one.
      // A slower rate that looks like missed slots may be load rather than a display change.
      const required = period === undefined ? 1 : estimate !== undefined && estimate < period ? 3 : 6;
      if (++pendingWindows >= required) {
        period = estimate;
        pendingWindows = 0;
      }
    },
  };
}
