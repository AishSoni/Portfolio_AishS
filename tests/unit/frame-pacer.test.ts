import { describe, expect, it } from "vitest";
import { createFramePacer } from "../../src/features/courtyard/rendering/frame-pacer";

describe("frame pacing", () => {
  it("does not skip early or slightly slow 60 Hz repaints at the 60 fps lock", () => {
    const shouldRender = createFramePacer();
    for (let index = 0; index < 600; index++) {
      expect(shouldRender(index * 1000 / 59.94 + Math.sin(index) * 0.9, 60)).toBe(true);
    }
  });

  it("renders every second repaint at 120 Hz and distributes 144 Hz skips evenly", () => {
    for (const refresh of [120, 144]) {
      const shouldRender = createFramePacer();
      const draws: number[] = [];
      for (let index = 0; index < refresh * 5; index++) {
        if (shouldRender(index * 1000 / refresh, 60)) draws.push(index);
      }
      expect(draws.length).toBeGreaterThanOrEqual(300);
      expect(draws.length).toBeLessThanOrEqual(301);
      const gaps = new Set(draws.slice(1).map((index, offset) => index - draws[offset]));
      expect([...gaps].sort()).toEqual(refresh === 120 ? [2] : [2, 3]);
    }
  });

  it("skips missed slots without issuing catch-up frames and applies cap changes", () => {
    const shouldRender = createFramePacer();
    expect(shouldRender(0, 60)).toBe(true);
    expect(shouldRender(1000, 60)).toBe(true);
    expect(shouldRender(1008, 60)).toBe(false);
    expect(shouldRender(1016, 60)).toBe(true);
    expect(shouldRender(1032, 30)).toBe(false);
    expect(shouldRender(1048, 30)).toBe(true);
  });
});
