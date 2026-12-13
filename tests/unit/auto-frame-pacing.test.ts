import { expect, test } from "vitest";
import type { PresetName } from "../../src/features/courtyard/render-presets";
import { createAutoFramePacing, manualTarget } from "../../src/features/courtyard/rendering/auto-frame-pacing";
import { createFramePacer } from "../../src/features/courtyard/rendering/frame-pacer";
import { createRefreshCadence } from "../../src/features/courtyard/rendering/refresh-cadence";

test.each<[PresetName, number, number, number | undefined]>([
  ["Desktop", 60, 60, 1],
  ["Desktop", 75, 72, undefined],
  ["Desktop", 90, 45, 2],
  ["Desktop", 120, 60, 2],
  ["Desktop", 144, 72, 2],
  ["Desktop", 165, 55, 3],
  ["Mobile", 75, 37.5, 2],
  ["Mobile", 120, 60, 2],
  ["Mobile", 144, 48, 3],
])("Auto %s at %i Hz selects %s FPS", (preset, hz, fps, stride) => {
  const { target } = createAutoFramePacing(preset, hz, 2);
  expect(target.fps).toBe(fps);
  expect(target.stride).toBe(stride);
});

test.each([72, 144])("locks the manual %i FPS cap to refresh slots on a slightly mismatched display clock", (fps) => {
  const refresh = 143.93;
  const cadence = createRefreshCadence();
  const draw = createFramePacer();
  const draws: number[] = [];
  let missedCallback = 0;
  for (let i = 0; i < 10_000; i++) {
    if (i === 1000) {
      missedCallback = i;
      continue;
    }
    const now = i * 1000 / refresh + Math.sin(i) * 0.4;
    cadence.tick(now);
    const target = manualTarget(fps, cadence.period === undefined ? undefined : 1000 / cadence.period);
    if (draw(now, target.fps, { current: cadence.slot, stride: target.stride })) draws.push(i);
  }
  const stride = 144 / fps;
  const settled = draws.filter((index) => index >= 100);
  const gaps = settled.slice(1).map((index, offset) => index - settled[offset]);
  expect(gaps.filter((gap) => gap !== stride)).toEqual([stride + 1]);
  expect(settled).not.toContain(missedCallback);
});

test("holds a stable refresh estimate through isolated gaps and relearns a different display cadence", () => {
  const cadence = createRefreshCadence();
  const simulate = (now: number, count: number, hz: number) => {
    for (let index = 0; index < count; index++) {
      now += 1000 / hz;
      if (index % 21 !== 0) cadence.tick(now);
    }
    return now;
  };
  const now = simulate(0, 200, 144);
  expect(cadence.period).toBeCloseTo(1000 / 144);
  simulate(now, 256, 60);
  expect(cadence.period).toBeCloseTo(1000 / 60);
});

test("Auto waits for sustained misses, lowers cadence first, then lowers DPR and recovers slowly", () => {
  const auto = createAutoFramePacing("Desktop", 144, 2);
  let now = 0;
  function run(duration: number, lateEvery: number) {
    for (let frame = 1, end = now + duration; now < end; frame++) {
      now += 1000 / auto.target.fps;
      auto.report(now, 2, frame % lateEvery === 0, false);
    }
  }
  run(1300, 90);
  expect(auto.target).toMatchObject({ fps: 72, dpr: 2 });
  run(1300, 4);
  expect(auto.target).toMatchObject({ fps: 48, dpr: 2 });
  run(1300, 4);
  expect(auto.target).toMatchObject({ fps: 48, dpr: 1.7 });
  run(4000, Infinity);
  expect(auto.target).toMatchObject({ fps: 48, dpr: 1.7 });
  run(6000, Infinity);
  expect(auto.target).toMatchObject({ fps: 48, dpr: 2 });
  run(10_000, Infinity);
  expect(auto.target).toMatchObject({ fps: 72, dpr: 2 });
});

test("GPU backlog reduces quality when no slower even desktop rate is in range", () => {
  const auto = createAutoFramePacing("Desktop", 120, 2);
  for (let i = 0; i < 80; i++) auto.report(i * 1000 / 60, 2, false, i % 8 === 0);
  expect(auto.target).toMatchObject({ fps: 60, stride: 2, dpr: 1.7 });
});

test("sustained overload at 120 Hz uses the mobile pacing range before reducing DPR", () => {
  const auto = createAutoFramePacing("Mobile", 120, 1.5);
  let now = 0;
  for (const fps of [40, 30, 30]) {
    const start = auto.target;
    while (auto.target === start && now < 5000) {
      now += 1000 / start.fps;
      auto.report(now, 40, true, false);
    }
    expect(auto.target.fps).toBe(fps);
    if (start.fps !== fps) expect(auto.target.dpr).toBe(1.5);
  }
  expect(auto.target.dpr).toBeLessThan(1.5);
});
