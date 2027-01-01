import palette from "../../../../palettes/in-site.json";
import { projectSlotNumber, type ProjectPreview, type ProjectSlot } from "./content";

export const coverWidth = 1536;
export const coverHeight = 864;
export const coverAspect = coverWidth / coverHeight;
export type ProjectCover = { image: string; readableAspect: number };
const sans = '"Plus Jakarta Sans", sans-serif';
const numerals = '"Atkinson Hyperlegible", sans-serif';

export async function loadProjectCoverFonts() {
  await Promise.all([
    document.fonts.load("550 128px Fraunces"),
    document.fonts.load(`400 30px ${sans}`),
    document.fonts.load(`400 20px ${numerals}`),
  ]);
}

/** The physical display, transfer and reading cover share this single piece of artwork. */
export function createProjectCover(project: ProjectPreview, slot: ProjectSlot, readableAspect: number) {
  const canvas = document.createElement("canvas");
  canvas.width = coverWidth;
  canvas.height = coverHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw the project cover.");
  const x = coverWidth / 2;
  const fabriik = project.id === "fabriik";
  const textWidth = Math.min(1060, coverHeight * readableAspect * .84);
  const fitText = (text: string, y: number, size: number, face: string, weight: string) => {
    context.font = `${weight} ${size}px ${face}`;
    const width = context.measureText(text).width;
    if (width > textWidth) context.font = `${weight} ${Math.floor(size * textWidth / width)}px ${face}`;
    context.fillText(text, x, y, textWidth);
  };
  context.fillStyle = palette["surface-default"];
  context.fillRect(0, 0, coverWidth, coverHeight);

  context.fillStyle = palette["text-primary"];
  context.globalAlpha = .24;
  context.fillRect(94, 124, coverWidth - 188, 2);
  context.fillRect(94, 738, coverWidth - 188, 2);
  context.globalAlpha = 1;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.letterSpacing = "4px";
  fitText(`SELECTED WORK / ${projectSlotNumber[slot]}`, 268, 23, numerals, "400");
  context.letterSpacing = "-5px";
  fitText(project.title, 430, 150, "Fraunces, Georgia, serif", fabriik ? "italic 550" : "550");
  context.letterSpacing = "0px";
  fitText(project.preview, 564, 34, sans, "400");
  return canvas;
}
