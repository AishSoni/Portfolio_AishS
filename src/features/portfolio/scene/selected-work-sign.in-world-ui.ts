import { CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from "three";
import palette from "../../../palettes/in-world.json";
import type { indexNodes } from "./bindings";

export function mountSelectedWorkSign(index: ReturnType<typeof indexNodes>) {
  const strip = index.names.get("04 / SELECTED WORK backing.001");
  if (!(strip instanceof Mesh) || !(strip.material instanceof MeshStandardMaterial)) return;

  const geometry = strip.geometry.clone();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const width = max.z - min.z;
  const height = max.y - min.y;

  // Only the front face gets lettering. The edge faces sample the plain blue corner of the map.
  // Preserve UV1 so the print receives the same baked lighting and occlusion as the strip.
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = new Float32BufferAttribute(new Float32Array(position.count * 2), 2);
  for (let vertex = 0; vertex < position.count; vertex++) {
    if (normal.getX(vertex) < -0.9) {
      uv.setXY(vertex, (position.getZ(vertex) - min.z) / width, (position.getY(vertex) - min.y) / height);
    }
  }
  geometry.setAttribute("uv", uv);

  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = Math.round(canvas.width * height / width);
  const context = canvas.getContext("2d");
  if (!context) return;
  const background = strip.material.color.getStyle();
  const ink = strip.material.color.clone().lerp(new Color(palette["display-text"]), 0.6).getStyle();
  const fillBackground = () => {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  };
  fillBackground();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const material = strip.material.clone();
  material.map = texture;
  material.color.setScalar(1);
  strip.geometry = geometry;
  strip.material = material;

  return async (text: string) => {
    const fontSize = Math.round(canvas.height * 0.73);
    const font = `200 ${fontSize}px "Plus Jakarta Sans"`;
    await document.fonts.load(font, text).catch(() => {});
    fillBackground();
    context.font = `${font}, sans-serif`;
    context.letterSpacing = `${fontSize * 0.055}px`;
    context.fillStyle = ink;
    context.textAlign = "center";
    const bounds = context.measureText(text);
    const baseline = (canvas.height + bounds.actualBoundingBoxAscent - bounds.actualBoundingBoxDescent) / 2;
    const center = (canvas.width + bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2;
    context.fillText(text, center, baseline);
    texture.needsUpdate = true;
  };
}
