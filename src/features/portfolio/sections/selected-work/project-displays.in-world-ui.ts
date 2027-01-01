import palette from "../../../../palettes/in-world.json";
import { projectSlotNumber, type ProjectPreview, type ProjectSlot } from "./content";

export type DisplayTreatment = "crt" | "retro-print";
export const displayWidth = 768;
export const displayHeight = 432;
const font = '"Atkinson Hyperlegible", sans-serif';

export async function loadProjectDisplayFont() {
  await document.fonts.load(`400 24px ${font}`);
}

export function paintPreview(
  context: CanvasRenderingContext2D, project: ProjectPreview, slot: ProjectSlot,
  selected: boolean, prompt: string, treatment: DisplayTreatment,
) {
  const ink = treatment === "crt" ? palette["display-text"] : palette["poster-surface"];
  const accent = treatment === "crt"
    ? palette[slot === "B" ? "interaction-primary" : "interaction-secondary"]
    : palette["poster-ink"];
  context.fillStyle = treatment === "crt" ? palette["display-surface"] : palette["poster-paper"];
  context.fillRect(0, 0, displayWidth, displayHeight);
  context.strokeStyle = accent;
  context.lineWidth = selected ? 8 : 2;
  context.strokeRect(18, 18, displayWidth - 36, displayHeight - 36);
  context.fillStyle = accent;
  context.font = `30px ${font}`;
  context.fillText(`SELECTED WORK / ${projectSlotNumber[slot]}`, 48, 86, displayWidth - 96);
  context.fillStyle = ink;
  context.font = `96px ${font}`;
  context.fillText(project.title, 43, 225, displayWidth - 86);
  context.font = `42px ${font}`;
  context.fillText(project.preview, 48, 290, displayWidth - 96);
  context.fillStyle = accent;
  context.fillRect(48, 318, displayWidth - 96, 2);
  if (selected) {
    context.font = `48px ${font}`;
    context.fillText(prompt, 48, 379, displayWidth - 96);
  }

  context.fillStyle = palette["poster-surface"];
  context.globalAlpha = treatment === "crt" ? .15 : .12;
  if (treatment === "crt") {
    for (let y = 1; y < displayHeight; y += 5) context.fillRect(0, y, displayWidth, 1);
  } else {
    for (let y = 2; y < displayHeight; y += 5) {
      for (let x = y % 2 ? 2 : 0; x < displayWidth; x += 5) context.fillRect(x, y, 1, 1);
    }
  }
  context.globalAlpha = 1;
}
