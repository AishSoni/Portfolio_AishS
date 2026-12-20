import { describe, expect, it } from "vitest";
import {
  RIBBON_BANDS,
  RIBBON_GAP,
  RIBBON_MIN_LEAD,
  RIBBON_PERIOD,
  RIBBON_PORTRAIT_TOP_SPREAD,
  RIBBON_SHOULDER,
  RIBBON_TOP_SPREAD,
  ribbonFieldEnd,
  ribbonLayout,
  ribbonSegmentsAt,
  ribbonSpan,
  ribbonSpread,
  ribbonTopSpread,
  ribbonXAtY,
  type RibbonSegment,
} from "../../src/features/portfolio/ui/portfolio-ribbons";

function waveStartFromId(id: string) {
  const match = /^wave:(\d+):(\d+)$/.exec(id);
  if (!match) return null;
  return Number(match[2]) * RIBBON_PERIOD + RIBBON_BANDS[Number(match[1])].delay;
}

function sampledSegments(from: number, to: number, step: number, closeAt?: number) {
  const frames: { time: number; segments: RibbonSegment[] }[] = [];
  for (let time = from; time <= to + 1e-9; time += step) {
    frames.push({ time, segments: ribbonSegmentsAt(time, closeAt) });
  }
  return frames;
}

describe("ribbon curve layout", () => {
  it("places seven evenly sized ribbons with generous, proportional gaps", () => {
    const layout = ribbonLayout(1440, 900);
    expect(layout).toHaveLength(7);
    expect(ribbonSpan(1440, 900)).toBe(0.60);
    expect(ribbonSpan(390, 844)).toBe(0.82);
    expect(layout.map((band) => band.slot)).toEqual([1, 2, 3, 4, 5, 6, 7]);

    const widths = layout.map((band) => band.right - band.left);
    const gaps = layout.slice(1).map((band, index) => band.left - layout[index].right);
    for (const gap of gaps) expect(gap).toBeGreaterThan(0);
    for (const width of widths) expect(width).toBeCloseTo(widths[0], 12);
    for (const gap of gaps) expect(gap).toBeCloseTo(widths[0] * RIBBON_GAP, 12);
    expect(gaps[0]).toBeGreaterThan(widths[0] * 0.7);
    expect(layout[0].left + layout[6].right).toBeCloseTo(1, 12);
    expect(gaps.reduce((sum, gap) => sum + gap, 0) + widths.reduce((sum, width) => sum + width, 0))
      .toBeCloseTo(0.60, 12);
  });

  it("gathers vertical stems behind the text, then flares them below the monogram baseline", () => {
    const layout = ribbonLayout(1280, 800);
    const shoulder = RIBBON_SHOULDER;
    const widthAt = (band: (typeof layout)[number], y: number) =>
      (ribbonXAtY(band.right, y, shoulder) - ribbonXAtY(band.left, y, shoulder)) * 1280;
    const gapAt = (index: number, y: number) =>
      (ribbonXAtY(layout[index + 1].left, y, shoulder) - ribbonXAtY(layout[index].right, y, shoulder)) * 1280;

    expect(ribbonSpread(shoulder)).toBeCloseTo(RIBBON_TOP_SPREAD, 12);
    expect(ribbonSpread(1)).toBeCloseTo(1, 12);
    for (const y of [0, 0.25, 0.5, shoulder, 0.76, 0.88, 1]) {
      // Every ribbon keeps the same thickness at every height.
      for (const band of layout) expect(widthAt(band, y)).toBeCloseTo(widthAt(layout[0], y), 12);
    }
    for (const band of layout) {
      // Above the shoulder the ribbons are a parallel vertical bundle.
      for (const y of [0, 0.25, 0.5, shoulder]) {
        expect(widthAt(band, y)).toBeCloseTo(widthAt(band, shoulder), 12);
      }
      // Below it they sweep smoothly outward toward the bottom edge.
      expect(widthAt(band, 0.76)).toBeGreaterThan(widthAt(band, shoulder));
      expect(widthAt(band, 0.88)).toBeGreaterThan(widthAt(band, 0.76));
      expect(widthAt(band, 1)).toBeGreaterThan(widthAt(band, 0.88));
    }
    for (let index = 0; index < 6; index++) {
      expect(gapAt(index, 0.76)).toBeGreaterThan(gapAt(index, shoulder));
      expect(gapAt(index, 0.9)).toBeGreaterThan(gapAt(index, 0.76));
      expect(gapAt(index, 1)).toBeGreaterThan(gapAt(index, 0.9));
    }

    const bundleWidth = (ribbonXAtY(layout[6].right, shoulder, shoulder)
      - ribbonXAtY(layout[0].left, shoulder, shoulder)) * 1280;
    expect(bundleWidth).toBeCloseTo(0.60 * RIBBON_TOP_SPREAD * 1280, 9);
    expect(ribbonXAtY(0.5, 0.2, shoulder)).toBeCloseTo(0.5, 12);
    expect(ribbonXAtY(0.5, 0.9, shoulder)).toBeCloseTo(0.5, 12);

    for (const y of [0, shoulder, 0.76, 0.9, 1]) {
      for (let index = 0; index < 6; index++) {
        expect(ribbonXAtY(layout[index].right, y, shoulder))
          .toBeLessThan(ribbonXAtY(layout[index + 1].left, y, shoulder));
      }
    }
  });

  it("keeps portrait stems substantial behind the monogram before flaring to the bottom", () => {
    const width = 390;
    const height = 844;
    const layout = ribbonLayout(width, height);
    const topSpread = ribbonTopSpread(width, height);
    const shoulder = 0.59;
    expect(ribbonTopSpread(1440, 900)).toBe(RIBBON_TOP_SPREAD);
    expect(topSpread).toBe(RIBBON_PORTRAIT_TOP_SPREAD);
    expect(topSpread).toBeGreaterThan(RIBBON_TOP_SPREAD);

    const bundleAt = (y: number) => (ribbonXAtY(layout[6].right, y, shoulder, topSpread)
      - ribbonXAtY(layout[0].left, y, shoulder, topSpread)) * width;
    const stemWidth = bundleAt(shoulder);
    expect(bundleAt(0)).toBeCloseTo(stemWidth, 9);
    expect(stemWidth).toBeCloseTo(0.82 * topSpread * width, 9);
    expect(stemWidth).toBeGreaterThan(width * 0.25);
    expect(bundleAt(0.78)).toBeGreaterThan(stemWidth);
    expect(bundleAt(0.9)).toBeGreaterThan(bundleAt(0.78));
    expect(bundleAt(1)).toBeCloseTo(0.82 * width, 9);
    expect(ribbonSpread(shoulder, shoulder, topSpread)).toBeCloseTo(RIBBON_PORTRAIT_TOP_SPREAD, 12);
    expect(ribbonSpread(1, shoulder, topSpread)).toBeCloseTo(1, 12);

    for (const y of [0, shoulder, 0.78, 0.9, 1]) {
      for (let index = 0; index < 6; index++) {
        expect(ribbonXAtY(layout[index].right, y, shoulder, topSpread))
          .toBeLessThan(ribbonXAtY(layout[index + 1].left, y, shoulder, topSpread));
      }
    }
  });
});

describe("ribbon waves", () => {
  it("starts at the centre and leads with the inner bands", () => {
    expect(ribbonSegmentsAt(0)).toEqual([]);
    expect(ribbonSegmentsAt(0.04).map((segment) => segment.band)).toEqual([3]);
    expect(ribbonSegmentsAt(0.1).some((segment) => segment.band === 0)).toBe(false);

    const segments = ribbonSegmentsAt(0.6);
    const headFor = (band: number) => segments.find((segment) => segment.band === band)!.head;
    expect(headFor(3)).toBeLessThan(headFor(2));
    expect(headFor(2)).toBeLessThan(headFor(1));
    expect(headFor(1)).toBeLessThan(headFor(0));
    expect(headFor(3)).toBeLessThan(headFor(4));
    expect(headFor(4)).toBeLessThan(headFor(5));
    expect(headFor(5)).toBeLessThan(headFor(0));
    expect(segments.every((segment) => segment.tail === 1)).toBe(true);
  });

  it("keeps each band attached to the bottom until its head has left the top", () => {
    const segments = ribbonSegmentsAt(0.84);
    const centre = segments.find((segment) => segment.band === 3)!;
    expect(centre.head).toBeLessThan(0.02);
    expect(centre.tail).toBe(1);
  });

  it("overlaps exiting and entering waves without letting segments touch or cross", () => {
    let relayFrames = 0;
    const frames = sampledSegments(0, 8, 1 / 60);
    for (const { segments } of frames) {
      const byBand = new Map<number, RibbonSegment[]>();
      for (const segment of segments) {
        expect(segment.head).toBeGreaterThanOrEqual(0);
        expect(segment.tail).toBeLessThanOrEqual(1);
        expect(segment.tail).toBeGreaterThan(segment.head);
        byBand.set(segment.band, [...(byBand.get(segment.band) ?? []), segment]);
      }
      for (const bandSegments of byBand.values()) {
        bandSegments.sort((a, b) => a.head - b.head);
        if (bandSegments.length > 1) {
          relayFrames++;
          for (let index = 1; index < bandSegments.length; index++) {
            // The older, higher segment must clear the newer one's top edge.
            expect(bandSegments[index - 1].tail).toBeLessThanOrEqual(bandSegments[index].head + 1e-9);
          }
          expect(bandSegments[bandSegments.length - 1].tail).toBeGreaterThan(0.99);
          expect(bandSegments[0].tail).toBeLessThan(0.99);
        }
      }
    }
    expect(relayFrames).toBeGreaterThan(0);
  });

  it("has every band attached to the bottom at the earliest allowed close", () => {
    expect(RIBBON_MIN_LEAD).toBeGreaterThan(Math.max(...RIBBON_BANDS.map((band) => band.delay)));
    const segments = ribbonSegmentsAt(RIBBON_MIN_LEAD);
    for (let band = 0; band < 7; band++) {
      const match = segments.filter((segment) => segment.band === band);
      expect(match).toHaveLength(1);
      expect(match[0].tail).toBe(1);
    }
  });
});

describe("closing retraction", () => {
  const closeTimes = [0.12, 0.4, 0.72, RIBBON_MIN_LEAD, 0.95, 1.3, 1.6, RIBBON_PERIOD, 2.84, 4.31, 7.77];

  it("blocks later loops, stays continuous, and finishes in bounded time", () => {
    for (const closeAt of closeTimes) {
      const end = ribbonFieldEnd(closeAt);
      expect(end).toBeGreaterThan(closeAt);
      expect(end - closeAt).toBeLessThanOrEqual(2.22);
      expect(ribbonSegmentsAt(end, closeAt)).toEqual([]);
      expect(ribbonSegmentsAt(end + 0.5, closeAt)).toEqual([]);
      expect(ribbonSegmentsAt(end - 0.03, closeAt).length).toBeGreaterThan(0);

      const frames = sampledSegments(0, end + 0.02, 0.01, closeAt);
      let previous = new Map<string, RibbonSegment>();
      for (const { time, segments } of frames) {
        const current = new Map(segments.map((segment) => [segment.id, segment]));
        for (const segment of segments) {
          if (time >= closeAt) {
            const start = waveStartFromId(segment.id);
            if (start !== null) expect(start).toBeLessThan(closeAt);
          }
          const before = previous.get(segment.id);
          if (before) {
            expect(Math.abs(segment.head - before.head)).toBeLessThanOrEqual(0.07);
            expect(Math.abs(segment.tail - before.tail)).toBeLessThanOrEqual(0.07);
          } else {
            // A wave may only appear from zero height at the bottom edge.
            expect(segment.tail - segment.head).toBeLessThanOrEqual(0.05);
            expect(segment.tail).toBeGreaterThan(0.95);
          }
        }
        previous = current;
      }
    }
  });

  it("clears the outer bands first and lets the centre stub linger last", () => {
    for (const closeAt of closeTimes) {
      const end = ribbonFieldEnd(closeAt);
      const lastSeen = Array.from({ length: 7 }, () => 0);
      for (const { time, segments } of sampledSegments(closeAt, end, 0.005, closeAt)) {
        for (const segment of segments) lastSeen[segment.band] = time;
      }
      expect(lastSeen.every((time) => time > 0)).toBe(true);
      // Outer pairs, second pairs, inner pairs, then the centre ribbon.
      expect(lastSeen[0]).toBeLessThan(lastSeen[1]);
      expect(lastSeen[1]).toBeLessThan(lastSeen[2]);
      expect(lastSeen[2]).toBeLessThan(lastSeen[3]);
      expect(lastSeen[3]).toBeGreaterThan(lastSeen[4]);
      expect(lastSeen[4]).toBeGreaterThan(lastSeen[5]);
      expect(lastSeen[5]).toBeGreaterThan(lastSeen[6]);
    }
  });

  it("does not jump at the moment closing begins", () => {
    for (const closeAt of closeTimes) {
      const after = sampledSegments(closeAt, closeAt + 0.06, 0.01, closeAt);
      expect(after[0].segments.length).toBeGreaterThan(0);
      let previous = new Map(ribbonSegmentsAt(closeAt - 0.001, closeAt)
        .map((segment) => [segment.id, segment]));
      for (const { segments } of after) {
        for (const segment of segments) {
          const beforeSegment = previous.get(segment.id);
          if (beforeSegment) {
            expect(Math.abs(segment.head - beforeSegment.head)).toBeLessThanOrEqual(0.07);
            expect(Math.abs(segment.tail - beforeSegment.tail)).toBeLessThanOrEqual(0.07);
          } else {
            expect(segment.tail - segment.head).toBeLessThanOrEqual(0.07);
          }
        }
        previous = new Map(segments.map((segment) => [segment.id, segment]));
      }
    }
  });
});
