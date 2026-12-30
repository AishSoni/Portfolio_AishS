import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3,
} from "three";
import palette from "../../../palettes/in-world.json";
import type { indexNodes } from "./bindings";

const boardName = "P2 / 005 / Field Terminal • Journey stops (02 installed).001";
const fontFamily = '"Atkinson Hyperlegible"';
const pixelsPerMetre = 768;
const rowHeight = 128;

// Usable face spans in the board's local frame (metres), inset from the bevels and trim.
// The angled left cuts stagger the planks even though they share the same right edge.
const rows = [
  { text: "What I believe in", left: 2.67, right: 3.72, y: -0.665, depth: 4.103 },
  { text: "Selected Work", left: 3.06, right: 3.74, y: -0.947, depth: 4.143 },
  { text: "More Work", left: 2.95, right: 3.74, y: -1.123, depth: 4.135 },
  { text: "Experience", left: 2.83, right: 3.74, y: -1.298, depth: 4.139 },
  { text: "Life Beyond", left: 2.72, right: 3.74, y: -1.474, depth: 4.143 },
  { text: "Crossroads", left: 2.83, right: 3.74, y: -1.650, depth: 4.135 },
  { text: "Contact", left: 3.04, right: 3.74, y: -1.825, depth: 4.139 },
  { text: "Closing", left: 3.24, right: 3.74, y: -2.001, depth: 4.143 },
] as const;

export function mountPhilosophySign(index: ReturnType<typeof indexNodes>) {
  const board = index.names.get(boardName);
  if (!(board instanceof Mesh)) return;

  // The header sits beside the existing leaf emblem. A single atlas covers the header and all seven planks.
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = rowHeight * rows.length;
  const context = canvas.getContext("2d");
  if (!context) return;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  const paleInk = new Color(palette["display-text"]);
  const mutedInk = new Color(palette["poster-surface"]);
  const headingInk = paleInk.clone().lerp(mutedInk, 0.22).getStyle();
  const plankInk = paleInk.clone().lerp(mutedInk, 0.4).getStyle();
  function draw(ctx: CanvasRenderingContext2D) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    rows.forEach(({ text, left, right }, row) => {
      const width = (right - left) * pixelsPerMetre;
      const targetWidth = width * 0.93;
      const preferredSize = row === 0 ? 110 : 80;
      ctx.fillStyle = row === 0 ? headingInk : plankInk;
      ctx.letterSpacing = "0px";
      ctx.font = `400 ${preferredSize}px ${fontFamily}`;
      const measured = ctx.measureText(text).width;
      const fontSize = Math.min(preferredSize, preferredSize * targetWidth / (measured + text.length * 3));
      ctx.font = `400 ${fontSize}px ${fontFamily}`;
      const tracking = (targetWidth - ctx.measureText(text).width) / text.length;
      ctx.letterSpacing = `${Math.min(fontSize * 0.22, tracking)}px`;
      ctx.fillText(text, width / 2, (row + 0.5) * rowHeight);
    });
    texture.needsUpdate = true;
  }
  void document.fonts.load(`400 80px ${fontFamily}`, rows.map(({ text }) => text).join(" "))
    .then((faces) => { if (faces.length) draw(context); }).catch(() => {});

  const normal = new Vector3(-0.1424, 0, 0.9898).normalize();
  const right = new Vector3(normal.z, 0, -normal.x);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const height = rowHeight / pixelsPerMetre;
  rows.forEach(({ left, right: end, y, depth }, row) => {
    const width = end - left;
    const front = depth + 0.002;
    const bottom = 1 - (row + 1) / rows.length;
    const top = 1 - row / rows.length;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const horizontal = left + width * u;
      positions.push(right.x * horizontal + normal.x * front, y + height * (v - 0.5),
        right.z * horizontal + normal.z * front);
      uvs.push(u * width * pixelsPerMetre / canvas.width, v === 0 ? bottom : top);
    }
    const first = row * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  const lettering = new Mesh(geometry, new MeshBasicMaterial({ map: texture, alphaTest: 0.25, toneMapped: false }));
  lettering.name = "Philosophy sign lettering";
  board.add(lettering);
}
