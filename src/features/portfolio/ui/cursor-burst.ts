export type CursorBurstRandom = () => number;

export interface CursorBurstStroke {
  angle: number;
  startX: number;
  startY: number;
  length: number;
  offset: number;
  travel: number;
  travelX: number;
  travelY: number;
  duration: number;
}

export interface CursorBurstHandle {
  readonly element: SVGSVGElement;
  remove(): void;
}

export const cursorBurstLimits = {
  minStrokes: 7,
  maxStrokes: 8,
  minLength: 8,
  maxLength: 22,
  minOffset: 6,
  maxOffset: 13,
  minTravel: 9,
  maxTravel: 18,
  minDuration: 240,
  maxDuration: 340,
  coreWidth: 1.6,
  outlineEachSide: 1.2,
  outlineWidth: 4,
  cleanupGraceMs: 80,
} as const;

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const TAU = Math.PI * 2;

function unit(random: CursorBurstRandom) {
  return Math.min(1, Math.max(0, random()));
}

function between(min: number, max: number, random: CursorBurstRandom) {
  return min + (max - min) * unit(random);
}

function round(value: number, places = 3) {
  return Number(value.toFixed(places));
}

function svgElement<K extends keyof SVGElementTagNameMap>(doc: Document, tag: K): SVGElementTagNameMap[K] {
  return doc.createElementNS(SVG_NAMESPACE, tag) as SVGElementTagNameMap[K];
}

export function createCursorBurst(random: CursorBurstRandom = Math.random): CursorBurstStroke[] {
  const { minStrokes, maxStrokes, minLength, maxLength, minOffset, maxOffset, minTravel, maxTravel,
    minDuration, maxDuration } = cursorBurstLimits;
  const count = random() < 0.5 ? minStrokes : maxStrokes;
  const weights = Array.from({ length: count }, () => between(0.68, 1.32, random));
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = unit(random) * TAU;

  return weights.map((weight) => {
    const angle = cursor;
    cursor += (weight / totalWeight) * TAU;
    const length = round(between(minLength, maxLength, random));
    const offset = round(between(minOffset, maxOffset, random));
    const travel = round(between(minTravel, maxTravel, random));
    const duration = Math.round(between(minDuration, maxDuration, random));
    const directionX = Math.cos(angle);
    const directionY = Math.sin(angle);

    return {
      angle,
      startX: round(directionX * offset),
      startY: round(directionY * offset),
      length,
      offset,
      travel,
      travelX: round(directionX * travel),
      travelY: round(directionY * travel),
      duration,
    };
  });
}

export function spawnCursorBurst(
  x: number,
  y: number,
  random: CursorBurstRandom = Math.random,
  doc: Document = document,
): CursorBurstHandle {
  const strokes = createCursorBurst(random);
  const svg = svgElement(doc, "svg");
  svg.setAttribute("class", "portfolio-cursor-burst");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.style.pointerEvents = "none";

  const origin = svgElement(doc, "g");
  origin.setAttribute("transform", `translate(${round(x, 2)} ${round(y, 2)})`);

  for (const stroke of strokes) {
    const group = svgElement(doc, "g");
    group.setAttribute("class", "portfolio-cursor-burst-stroke");
    group.style.setProperty("--burst-travel-x", `${stroke.travelX}px`);
    group.style.setProperty("--burst-travel-y", `${stroke.travelY}px`);
    group.style.setProperty("--burst-duration", `${stroke.duration}ms`);

    const placement = svgElement(doc, "g");
    const degrees = round((stroke.angle * 180) / Math.PI, 2);
    placement.setAttribute("transform", `translate(${stroke.startX} ${stroke.startY}) rotate(${degrees})`);

    const expand = svgElement(doc, "g");
    expand.setAttribute("class", "portfolio-cursor-burst-expand");

    for (const [className, width] of [
      ["portfolio-cursor-burst-outline", cursorBurstLimits.outlineWidth],
      ["portfolio-cursor-burst-core", cursorBurstLimits.coreWidth],
    ] as const) {
      const line = svgElement(doc, "line");
      line.setAttribute("class", className);
      line.setAttribute("x1", "0");
      line.setAttribute("y1", "0");
      line.setAttribute("x2", String(stroke.length));
      line.setAttribute("y2", "0");
      line.setAttribute("stroke-width", String(width));
      line.setAttribute("stroke-linecap", "round");
      line.setAttribute("vector-effect", "non-scaling-stroke");
      expand.append(line);
    }

    placement.append(expand);
    group.append(placement);
    origin.append(group);
  }

  svg.append(origin);
  doc.body.append(svg);

  let remaining = strokes.length;
  let removed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function remove() {
    if (removed) return;
    removed = true;
    if (timer !== undefined) clearTimeout(timer);
    svg.remove();
  }

  svg.addEventListener("animationend", (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.classList.contains("portfolio-cursor-burst-stroke")) return;
    remaining -= 1;
    if (remaining <= 0) remove();
  });

  const longest = Math.max(...strokes.map(({ duration }) => duration));
  timer = setTimeout(remove, longest + cursorBurstLimits.cleanupGraceMs);

  return { element: svg, remove };
}
