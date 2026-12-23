import { CanvasTexture, SRGBColorSpace } from "three";
import palette from "../../../palettes/in-world.json";
import type { KioskCopy } from "../portfolio-copy";
import type { KioskIntroductionFrame } from "../sections/kiosk/kiosk-introduction";
import { kioskDisplayHeight, kioskDisplayWidth } from "./webgl/kiosk-targets";

export const kioskPosterBleed = 96 / kioskDisplayWidth;
export const kioskPosterForeground = 1 - 319 / kioskDisplayHeight;

const cream = palette["poster-paper"];
const mustard = palette["poster-highlight"];
const teal = palette["poster-ink"];
const fontFamily = '"Plus Jakarta Sans"';
const textLeft = 519;
const textWidth = 320;
const bodyRows = 4;
const meters = [
  { midpoint: 266, color: teal },
  { midpoint: 207, color: mustard },
  { midpoint: 123, color: teal },
];
const jumbleGlyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&";

function posterCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = kioskDisplayWidth;
  canvas.height = kioskDisplayHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not compose the kiosk poster.");
  return { canvas, context };
}

export function kioskPosterArtwork() {
  const { canvas, context } = posterCanvas();
  context.translate(kioskPosterBleed * kioskDisplayWidth, 0);

  // Stagger the print dots and fade them toward the portrait.
  context.fillStyle = cream;
  context.beginPath();
  for (let y = 32; y < 296; y += 6) {
    const stagger = ((y - 32) / 6 % 2) * 3;
    for (let x = 22 + stagger; x < 314; x += 6) {
      const discDistance = Math.hypot((x - 167) / 147, (y - 165) / 132);
      if (discDistance > 1) continue;
      const radius = 2.8 * Math.max(0, Math.min(1, (270 - x - 0.17 * (y - 165)) / 170));
      if (radius < 0.4) continue;
      context.moveTo(x + radius, y);
      context.arc(x, y, radius, 0, 2 * Math.PI);
    }
  }
  context.fill();

  // The three bands curl behind the figure and cross back in front at the foot of the glass.
  const ribbons = [
    [teal, `M 230 -15 C 382 4 429 104 348 155 C 269 207 100 219 14 283
      C -79 354 12 414 103 447 L 210 447 C 46 407 -64 350 25 291
      C 122 228 280 215 372 167 C 451 118 429 23 320 -15 Z`],
    [mustard, `M 320 -15 C 429 23 451 118 372 167 C 280 215 122 228 25 291
      C -64 350 46 407 210 447 L 334 447 C 282 417 246 411 222 405
      C 74 373 -51 350 35 297 C 137 236 305 224 391 181 C 505 130 475 25 382 -15 Z`],
    [cream, `M 382 -15 C 475 25 505 130 391 181 C 305 224 137 236 35 297
      C -51 350 74 373 222 405 C 246 411 282 417 334 447 L 449 447
      C 399 422 340 402 263 382 C 111 348 -30 346 45 298
      C 145 236 319 225 409 190 C 538 137 510 36 430 -15 Z`],
  ];
  context.strokeStyle = palette["poster-surface"];
  context.lineWidth = 3.5;
  for (const [color, shape] of ribbons) {
    const ribbon = new Path2D(shape);
    context.fillStyle = color;
    context.fill(ribbon);
    context.stroke(ribbon);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function wrap(context: CanvasRenderingContext2D, text: string) {
  const lineWidth = textWidth - context.measureText("|").width;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && context.measureText(next).width > lineWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  // Keep the last word from sitting alone when the previous line can share two words.
  if (lines.length > 1 && !line.includes(" ")) {
    const previous = lines.length - 2;
    const words = lines[previous].split(" ");
    const lastLine = [...words.slice(-2), line].join(" ");
    if (words.length > 3 && context.measureText(lastLine).width <= lineWidth) {
      lines[previous] = words.slice(0, -2).join(" ");
      lines[previous + 1] = lastLine;
    }
  }
  return lines;
}

function bar(context: CanvasRenderingContext2D, y: number, width: number, color: string) {
  context.beginPath();
  context.roundRect(textLeft, y, width, 14, 7);
  context.fillStyle = color;
  context.fill();
}

function jumble(text: string, frame: number | undefined) {
  if (frame === undefined) return text;
  return text.replace(/[\p{L}\p{N}]/gu, (character, offset: number) => {
    const seed = offset * 13 + character.charCodeAt(0) + frame * 7;
    return seed % 5 < 3 ? jumbleGlyphs[seed % jumbleGlyphs.length] : character;
  });
}

export function kioskPosterCopy(copy: KioskCopy) {
  const { canvas, context } = posterCanvas();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const titleBreak = Math.max(0, copy.greeting.lastIndexOf(" ") + 1);
  const leadFont = `800 68px ${fontFamily}, sans-serif`;
  const nameFont = `800 112px ${fontFamily}, sans-serif`;
  const bodyFont = (size: number) => `650 ${size}px ${fontFamily}, sans-serif`;
  let size = 25;
  let lines: string[][] | undefined;
  let drawn: KioskIntroductionFrame | undefined;
  let drawnHold: number | undefined;
  let drawnJumble: number | undefined;

  return {
    texture,
    async loadFonts() {
      try {
        await Promise.all([
          document.fonts.load(leadFont, copy.greeting),
          document.fonts.load(bodyFont(25), copy.introductions.join(" ")),
        ]);
        drawn = undefined;
        lines = undefined;
      } catch {
        // The initial render already uses the fallback face.
      }
    },
    draw(frame: KioskIntroductionFrame, hold: number, jumbleFrame?: number) {
      // Quantize the meter so tiny changes while settling don't keep uploading the texture.
      const meterHold = Math.round(hold * 200) / 200;
      if (drawn?.greeting === frame.greeting && drawn.introduction === frame.introduction && drawn.cursor === frame.cursor &&
          drawn.activeIndex === frame.activeIndex && drawnHold === meterHold && drawnJumble === jumbleFrame) return false;
      drawn = frame;
      drawnHold = meterHold;
      drawnJumble = jumbleFrame;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.font = leadFont;
      context.fillStyle = cream;
      context.fillText(jumble(frame.greeting.slice(0, titleBreak).trimEnd(), jumbleFrame), textLeft, 87, textWidth);
      context.font = nameFont;
      context.fillStyle = mustard;
      context.fillText(jumble(frame.greeting.slice(titleBreak), jumbleFrame), textLeft - 4, 188, textWidth + 4);

      if (!lines) {
        // Fit against every complete variant once so switching or typing never reflows the layout.
        size = 25;
        do {
          context.font = bodyFont(size);
          lines = copy.introductions.map((text) => wrap(context, text));
          if (lines.every((paragraph) => paragraph.length <= bodyRows) || size === 1) break;
          size--;
        } while (true);
      }
      context.font = bodyFont(size);
      context.fillStyle = cream;
      let remaining = frame.introduction.length;
      let y = 225;
      for (const line of lines[frame.activeIndex]) {
        if (remaining <= 0) break;
        const visibleLine = jumble(line.slice(0, remaining), jumbleFrame);
        const cursor = frame.cursor && remaining <= line.length + 1 ? "|" : "";
        context.fillText(visibleLine + cursor, textLeft, y, textWidth);
        remaining -= line.length + 1;
        y += 27;
      }

      for (const [index, { midpoint, color }] of meters.entries()) {
        const trackY = 322 + 30 * index;
        const fill = meterHold <= 0.5
          ? midpoint * 2 * meterHold
          : midpoint + (textWidth - midpoint) * (2 * meterHold - 1);
        bar(context, trackY, textWidth, cream);
        if (fill > 0) bar(context, trackY, fill, color);
      }
      texture.needsUpdate = true;
      return true;
    },
  };
}
