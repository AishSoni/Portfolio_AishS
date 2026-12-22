import { CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from "three";
import palette from "../../../palettes/in-world.json";
import type { indexNodes } from "./bindings";

const labelFont = '"Plus Jakarta Sans"';
const pixelsPerMetre = 1400;
const stencilInk = new Color(palette["display-text"]).lerp(new Color(palette["display-surface"]), 0.4).getStyle();

function mountLabel(
  anchor: Object3D, text: string, width: number, height: number, inset: number,
  alignment: "left" | "right", ink: string,
) {
  if (!anchor.parent) throw new Error(`Missing parent for kiosk label: ${anchor.name}`);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * pixelsPerMetre);
  canvas.height = Math.ceil(height * pixelsPerMetre);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(`Could not draw kiosk label: ${text}`);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const font = `300 ${Math.round(canvas.height * 0.74)}px ${labelFont}`;
  const characters = Array.from(text);

  function draw(context: CanvasRenderingContext2D, family: string) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = family;
    context.fillStyle = ink;
    context.textBaseline = "middle";
    context.textAlign = "left";
    const advances = characters.map((character) => context.measureText(character).width);
    const textWidth = advances.reduce((sum, advance) => sum + advance, 0);
    const tracking = (canvas.width - 4 - textWidth) / (characters.length - 1);
    let x = 2;
    characters.forEach((character, index) => {
      context.fillText(character, x, canvas.height / 2);
      x += advances[index] + tracking;
    });
    texture.needsUpdate = true;
  }

  draw(ctx, `${font}, sans-serif`);
  void document.fonts.load(font, text).then(() => draw(ctx, font)).catch(() => {});

  const label = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({ map: texture, alphaTest: 0.32, toneMapped: false }),
  );
  // The export supplies the position; the plaque faces +Z in the terminal's frame.
  const side = alignment === "left" ? 1 : -1;
  label.name = text;
  label.position.copy(anchor.position);
  label.position.x += side * (width / 2 + inset);
  anchor.parent.add(label);
}

export function mountKioskLabels(index: ReturnType<typeof indexNodes>) {
  const info = index.names.get("TEXT__02_FIELD_TERMINAL_WAYFINDING_001");
  const communications = index.names.get("TEXT__KIOSK_ENAMEL_STENCIL_001");
  if (!info || !communications) throw new Error("Missing kiosk header text anchors.");
  mountLabel(info, "Info Desk Issue #43", 0.397, 0.04, 0.067, "left", palette["display-surface"]);
  mountLabel(communications, "Communications Array 0#1", 0.755, 0.052, 0.081, "right", stencilInk);
}
