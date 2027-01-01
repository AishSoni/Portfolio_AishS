import palette from "../../../../palettes/in-world.json";
import type { ProjectSlot } from "./content";
import { coverHeight, coverWidth, loadProjectCoverFonts } from "./project-cover";

export type DisplayTreatment = "crt" | "retro-print";

export async function loadProjectDisplayFont() {
  await loadProjectCoverFonts();
}

export function paintDisplay(
  context: CanvasRenderingContext2D, cover: HTMLCanvasElement, slot: ProjectSlot,
  outline: Path2D, selected: boolean, treatment: DisplayTreatment, transferring: boolean,
) {
  context.drawImage(cover, 0, 0);
  if (transferring) return;
  if (selected) {
    context.strokeStyle = treatment === "crt"
      ? palette[slot === "B" ? "interaction-primary" : "interaction-secondary"]
      : palette["poster-ink"];
    // The monitor mesh clips the outer half, leaving a rim inside the glass.
    context.lineWidth = 20;
    context.stroke(outline);
  }

  context.fillStyle = palette["poster-surface"];
  context.globalAlpha = treatment === "crt" ? .11 : .12;
  if (treatment === "crt") {
    for (let y = 2; y < coverHeight; y += 10) context.fillRect(0, y, coverWidth, 2);
  } else {
    for (let y = 2; y < coverHeight; y += 10) {
      for (let x = y % 2 ? 2 : 0; x < coverWidth; x += 10) context.fillRect(x, y, 2, 2);
    }
  }
  context.globalAlpha = 1;
}
