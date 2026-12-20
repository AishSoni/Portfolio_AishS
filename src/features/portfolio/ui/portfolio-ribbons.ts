export interface RibbonBand {
  /** Palette slot resolved by the loader stylesheet (--portfolio-ribbon-1 … 7). */
  slot: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  weight: number;
  delay: number;
  travel: number;
  dwell: number;
  closeDelay: number;
  closeHold: number;
  closeTail: number;
}

export interface RibbonBandLayout extends RibbonBand {
  index: number;
  left: number;
  right: number;
}

export interface RibbonSegment {
  id: string;
  band: number;
  /** Upper edge in viewport coordinates: 0 is the top edge, 1 the bottom edge. */
  head: number;
  /** Lower edge in viewport coordinates: 0 is the top edge, 1 the bottom edge. */
  tail: number;
}

interface RibbonWave {
  id: string;
  band: number;
  start: number;
  travel: number;
  tailStart: number;
  tailDuration: number;
}

const OUTER = { delay: 0.22, travel: 1.1, dwell: 1.16, closeDelay: 0.14, closeHold: 0.02, closeTail: 0.46 };
const SECOND = { delay: 0.14, travel: 0.98, dwell: 1.06, closeDelay: 0.09, closeHold: 0.06, closeTail: 0.8 };
const INNER = { delay: 0.07, travel: 0.9, dwell: 0.98, closeDelay: 0.05, closeHold: 0.14, closeTail: 0.98 };
const CENTER = { delay: 0, travel: 0.82, dwell: 0.9, closeDelay: 0.02, closeHold: 0.24, closeTail: 1.12 };

/** All seven ribbons share one thickness; gaps are this fraction of a ribbon's width. */
export const RIBBON_GAP = 0.72;

export const RIBBON_BANDS: readonly RibbonBand[] = [
  { slot: 1, weight: 1, ...OUTER },
  { slot: 2, weight: 1, ...SECOND },
  { slot: 3, weight: 1, ...INNER },
  { slot: 4, weight: 1, ...CENTER },
  { slot: 5, weight: 1, ...INNER },
  { slot: 6, weight: 1, ...SECOND },
  { slot: 7, weight: 1, ...OUTER },
];

export const RIBBON_PERIOD = 1.42;
export const RIBBON_MIN_LEAD = 0.82;
/** The ribbons gather behind the monogram above this height and flare below it. */
export const RIBBON_SHOULDER = 0.65;
/** Width of the gathered bundle as a fraction of the bottom fan. */
export const RIBBON_TOP_SPREAD = 0.14;
/** Tall screens need a fuller bundle so the stems still read behind the monogram. */
export const RIBBON_PORTRAIT_TOP_SPREAD = 0.32;

/** Bottom-edge fan width, as a fraction of the viewport width. */
export function ribbonSpan(width: number, height: number) {
  return width < height ? 0.82 : 0.60;
}

/** Gathered bundle width, as a fraction of the bottom fan, for this viewport. */
export function ribbonTopSpread(width: number, height: number) {
  return width < height ? RIBBON_PORTRAIT_TOP_SPREAD : RIBBON_TOP_SPREAD;
}

/** Band bounds along the bottom edge, in normalized viewport coordinates. */
export function ribbonLayout(width: number, height: number): RibbonBandLayout[] {
  const span = ribbonSpan(width, height);
  const total = RIBBON_BANDS.reduce((sum, band) => sum + band.weight, 0)
    + RIBBON_GAP * (RIBBON_BANDS.length - 1);
  const unit = span / total;
  let cursor = 0.5 - span / 2;
  return RIBBON_BANDS.map((band, index) => {
    const left = cursor;
    const right = left + band.weight * unit;
    cursor = right + RIBBON_GAP * unit;
    return { ...band, index, left, right };
  });
}

export function easeRibbon(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Horizontal spread of the ribbon field at a normalized viewport height.
 * Ribbons run as a tight vertical bundle above the shoulder, bend smoothly
 * outward below it, then continue as almost straight diagonal ribbons.
 */
export function ribbonSpread(y: number, shoulder = RIBBON_SHOULDER, topSpread = RIBBON_TOP_SPREAD) {
  const bend = Math.min(1, Math.max(0, shoulder));
  if (y <= bend) return topSpread;
  const t = Math.min(1, (y - bend) / (1 - bend));
  return topSpread + (1 - topSpread) * t * t * (2 - t);
}

/** Horizontal position of a curved ribbon boundary at a given height (0 top, 1 bottom). */
export function ribbonXAtY(xAtBottom: number, y: number, shoulder = RIBBON_SHOULDER,
  topSpread = RIBBON_TOP_SPREAD) {
  return 0.5 + (xAtBottom - 0.5) * ribbonSpread(y, shoulder, topSpread);
}

function waveStart(band: RibbonBand, wave: number) {
  return wave * RIBBON_PERIOD + band.delay;
}

function waveEnd(band: RibbonBand, start: number) {
  return start + band.dwell + band.travel;
}

function normalWave(band: RibbonBand, bandIndex: number, wave: number): RibbonWave {
  const start = waveStart(band, wave);
  return {
    id: `wave:${bandIndex}:${wave}`,
    band: bandIndex,
    start,
    travel: band.travel,
    tailStart: start + band.dwell,
    tailDuration: band.travel,
  };
}

/**
 * Every band finishes on a fresh closing wave. Its timing is measured from the
 * close moment, so the final stepped exit is independent of where the loop was.
 */
function closingWave(band: RibbonBand, bandIndex: number, closeAt: number): RibbonWave {
  const start = closeAt + band.closeDelay;
  return {
    id: `close:${bandIndex}`,
    band: bandIndex,
    start,
    travel: band.travel,
    tailStart: start + band.travel + band.closeHold,
    tailDuration: band.closeTail,
  };
}

function segmentFor(wave: RibbonWave, time: number): RibbonSegment | null {
  if (time <= wave.start) return null;
  const headProgress = (time - wave.start) / wave.travel;
  const head = headProgress >= 1 ? 0 : 1 - easeRibbon(headProgress);
  let tail: number;
  if (time <= wave.tailStart) {
    tail = 1;
  } else {
    const tailProgress = (time - wave.tailStart) / wave.tailDuration;
    if (tailProgress >= 1) return null;
    tail = 1 - easeRibbon(tailProgress);
  }
  if (tail <= 0 || tail - head <= 1e-5) return null;
  return { id: wave.id, band: wave.band, head, tail };
}

function pushNormalWaves(segments: RibbonSegment[], band: RibbonBand, bandIndex: number, time: number,
  closeAt: number | undefined) {
  const life = band.dwell + band.travel;
  const horizon = closeAt === undefined ? time : Math.min(time, closeAt);
  const last = Math.floor((time - band.delay) / RIBBON_PERIOD);
  const first = Math.max(0, Math.floor((horizon - band.delay - life) / RIBBON_PERIOD) - 1);
  for (let waveIndex = first; waveIndex <= last; waveIndex++) {
    const start = waveStart(band, waveIndex);
    if (closeAt !== undefined && start >= closeAt) continue;
    const wave = normalWave(band, bandIndex, waveIndex);
    // A wave still held at the bottom starts retracting as soon as closing begins.
    if (closeAt !== undefined && closeAt < wave.tailStart) wave.tailStart = closeAt;
    if (time >= waveEnd(band, start)) continue;
    const segment = segmentFor(wave, time);
    if (segment) segments.push(segment);
  }
}

/**
 * Ribbon segments at a time relative to the first wave.
 * With closeAt supplied, no new looping waves start at or after that time.
 */
export function ribbonSegmentsAt(time: number, closeAt?: number): RibbonSegment[] {
  const segments: RibbonSegment[] = [];
  const closed = closeAt !== undefined && time >= closeAt;
  RIBBON_BANDS.forEach((band, bandIndex) => {
    if (!closed) {
      pushNormalWaves(segments, band, bandIndex, time, undefined);
      return;
    }
    pushNormalWaves(segments, band, bandIndex, time, closeAt);
    const segment = segmentFor(closingWave(band, bandIndex, closeAt), time);
    if (segment) segments.push(segment);
  });
  return segments.sort((a, b) => a.band - b.band || a.head - b.head);
}

/** First time at which every ribbon has completely left the viewport after closing. */
export function ribbonFieldEnd(closeAt: number): number {
  let end = 0;
  RIBBON_BANDS.forEach((band, bandIndex) => {
    const closing = closingWave(band, bandIndex, closeAt);
    end = Math.max(end, closing.tailStart + closing.tailDuration);
    const last = Math.floor((closeAt - band.delay - 1e-9) / RIBBON_PERIOD);
    for (let waveIndex = Math.max(0, last - 2); waveIndex <= last; waveIndex++) {
      const start = waveStart(band, waveIndex);
      if (start >= closeAt) continue;
      // A wave attached at closeAt releases its tail immediately.
      const tailStart = closeAt < start + band.dwell ? closeAt : start + band.dwell;
      end = Math.max(end, tailStart + band.travel);
    }
  });
  return end;
}
