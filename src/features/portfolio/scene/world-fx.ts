import {
  Color, Float32BufferAttribute, Matrix4, Mesh, Vector2, Vector3, type Object3D,
} from "three";
import palette from "../../../palettes/in-world.json";
import { worldFxDefaults, type WorldFxSettings } from "../render-preset-constants";
import { sceneLighting } from "./scene-constants";

export { worldFxDefaults, type WorldFxSettings };

const foliagePatterns = [
  /pergola foliage/i,
  /lolipop leaf/i,
  /sakura blossom cutout/i,
  /^ivy (green|deep|warm|light)$/i,
];

export function isFoliageMaterial(name: string) {
  return foliagePatterns.some((pattern) => pattern.test(name));
}

export type ScreenFrame = {
  center: Vector3;
  normal: Vector3;
  right: Vector3;
  up: Vector3;
  half: Vector2;
};

/** Derives an oriented, finite screen plane from the actual screen mesh, not a world AABB. */
export function measureScreenFrame(screen: Mesh): ScreenFrame {
  screen.updateWorldMatrix(true, false);
  const position = screen.geometry.getAttribute("position");
  const normal = screen.geometry.getAttribute("normal");
  const matrix = screen.matrixWorld;
  const point = new Vector3();
  const points: Vector3[] = [];
  const normalSum = new Vector3();
  const normalMatrix = new Matrix4().extractRotation(matrix);
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(matrix);
    points.push(point.clone());
    if (normal) {
      normalSum.add(new Vector3().fromBufferAttribute(normal, i).applyMatrix4(normalMatrix));
    }
  }
  const center = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(points.length);
  let planeNormal = normalSum.lengthSq() > 1e-6 ? normalSum.normalize() : new Vector3(0, 0, 1);
  if (!normal) {
    const a = points[0] ?? new Vector3();
    const b = points[1] ?? new Vector3();
    const c = points[2] ?? new Vector3();
    const cross = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a));
    if (cross.lengthSq() > 1e-8) planeNormal = cross.normalize();
  }
  let right = new Vector3(1, 0, 0).cross(planeNormal);
  if (right.lengthSq() < 1e-6) right.set(0, 0, 1);
  right.normalize();
  // Prefer an actual edge so "right" follows the screen's UV layout.
  for (let i = 1; i < points.length; i++) {
    const edge = new Vector3().subVectors(points[i], points[0]);
    edge.addScaledVector(planeNormal, -edge.dot(planeNormal));
    if (edge.lengthSq() > 1e-5) {
      right.copy(edge.normalize());
      break;
    }
  }
  const up = new Vector3().crossVectors(planeNormal, right).normalize();
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    const rel = new Vector3().subVectors(p, center);
    const x = rel.dot(right);
    const y = rel.dot(up);
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  center.addScaledVector(right, (minX + maxX) * 0.5).addScaledVector(up, (minY + maxY) * 0.5);
  return { center, normal: planeNormal, right, up, half: new Vector2((maxX - minX) * 0.5, (maxY - minY) * 0.5) };
}

/** Assigns a per-vertex sway/tip weight. Foliage roots down for blossoms and hangs from the top for ivy. */
export function attachFoliageSway(mesh: Mesh) {
  const geometry = mesh.geometry;
  if (geometry.getAttribute("aFxSway")) return;
  const position = geometry.getAttribute("position");
  mesh.updateWorldMatrix(true, false);
  const matrix = mesh.matrixWorld;
  const world = new Float32Array(position.count * 3);
  const point = new Vector3();
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(matrix);
    world[i * 3] = point.x;
    world[i * 3 + 1] = point.y;
    world[i * 3 + 2] = point.z;
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  }
  const height = Math.max(0.05, maxY - minY);
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;
  const spread = Math.max(0.05, Math.max(maxX - minX, maxZ - minZ));
  const label = `${mesh.name} ${mesh.parent?.name ?? ""}`;
  // Climbing vines and blossom cards grow upward; trough-grown colonies hang from their top edge.
  const bottomRooted = /flank vine|vine stem|sakura|tree|blossom/i.test(label);
  const sway = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const x = world[i * 3], y = world[i * 3 + 1], z = world[i * 3 + 2];
    const vertical = bottomRooted ? (y - minY) / height : (maxY - y) / height;
    const lateral = Math.hypot(x - centerX, z - centerZ) / spread;
    const weight = Math.min(1, Math.max(0, vertical * 0.82 + lateral * 0.28));
    sway[i] = Math.pow(weight, 1.35);
  }
  geometry.setAttribute("aFxSway", new Float32BufferAttribute(sway, 1));
  mesh.userData.fxFoliage = true;
}

export function tagFoliage(root: Object3D) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (!materials.some((material) => isFoliageMaterial(material.name))) return;
    for (const material of materials) {
      if (isFoliageMaterial(material.name)) material.userData.fxFoliage = true;
    }
    attachFoliageSway(object);
  });
}

export function createWorldFx() {
  const settings: WorldFxSettings = { ...worldFxDefaults };
  const baseColor = new Color(palette["interaction-primary"]);
  const uniforms = {
    uFxTime: { value: 0 },
    uFxWindDir: { value: new Vector3(0.78, 0, 0.62).normalize() },
    uFxWindStrength: { value: settings.windStrength },
    uFxFoliageTip: { value: settings.foliageTip },
    uFxSunDir: { value: new Vector3(0, 1, 0) },
    uFxDappleU: { value: new Vector3(1, 0, 0) },
    uFxDappleV: { value: new Vector3(0, 0, 1) },
    uFxDappleStrength: { value: settings.dappleStrength },
    uFxDappleScale: { value: settings.dappleScale },
    uFxDappleRadius: { value: settings.dappleRadius },
    uFxDappleCenter: { value: new Vector3() },
    uFxDappleWarm: { value: new Color(sceneLighting.warmHaze) },
    uFxScreenCenter: { value: new Vector3() },
    uFxScreenNormal: { value: new Vector3(0, 0, 1) },
    uFxScreenRight: { value: new Vector3(1, 0, 0) },
    uFxScreenUp: { value: new Vector3(0, 1, 0) },
    uFxScreenHalf: { value: new Vector2(1, 0.5) },
    uFxScreenColor: { value: new Color(0, 0, 0) },
    uFxScreenPower: { value: 0.35 },
    uFxScreenRadius: { value: settings.screenSpillRadius },
    uFxPointer: { value: new Vector2() },
    uFxGlassStrength: { value: settings.glassStrength },
    uFxGlassHighlight: { value: settings.glassHighlight },
    uFxGlassEdge: { value: settings.glassEdge },
    uFxSkyWarm: { value: new Color(sceneLighting.warmHaze) },
    uFxSkyCool: { value: new Color(sceneLighting.coolHaze) },
    uFxPetalAmount: { value: settings.petalAmount },
    uFxPetalCenter: { value: new Vector3() },
    uFxPetalColor: { value: new Color("#f4c7d4") },
    uFxPetalAccent: { value: new Color(palette["interaction-primary"]) },
  };
  const pointerTarget = new Vector2();
  const pointerValue = uniforms.uFxPointer.value as Vector2;
  let revision = 0;

  function orientSun(direction: Vector3) {
    const sun = uniforms.uFxSunDir.value as Vector3;
    sun.copy(direction).normalize();
    const reference = Math.abs(sun.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
    const u = new Vector3().crossVectors(reference, sun).normalize();
    const v = new Vector3().crossVectors(sun, u).normalize();
    (uniforms.uFxDappleU.value as Vector3).copy(u);
    (uniforms.uFxDappleV.value as Vector3).copy(v);
  }

  function setScreen(frame: ScreenFrame) {
    (uniforms.uFxScreenCenter.value as Vector3).copy(frame.center);
    (uniforms.uFxScreenNormal.value as Vector3).copy(frame.normal);
    (uniforms.uFxScreenRight.value as Vector3).copy(frame.right);
    (uniforms.uFxScreenUp.value as Vector3).copy(frame.up);
    (uniforms.uFxScreenHalf.value as Vector2).copy(frame.half);
    (uniforms.uFxDappleCenter.value as Vector3).copy(frame.center);
    (uniforms.uFxPetalCenter.value as Vector3).copy(frame.center)
      .addScaledVector(frame.normal, 1.4)
      .addScaledVector(frame.up, 0.2);
  }

  function apply() {
    uniforms.uFxWindStrength.value = settings.windStrength;
    uniforms.uFxFoliageTip.value = settings.foliageTip;
    uniforms.uFxDappleStrength.value = settings.dappleStrength;
    uniforms.uFxDappleScale.value = settings.dappleScale;
    uniforms.uFxDappleRadius.value = settings.dappleRadius;
    uniforms.uFxScreenRadius.value = settings.screenSpillRadius;
    uniforms.uFxGlassStrength.value = settings.glassStrength;
    uniforms.uFxGlassHighlight.value = settings.glassHighlight;
    uniforms.uFxGlassEdge.value = settings.glassEdge;
    uniforms.uFxPetalAmount.value = settings.petalAmount;
    updateColor();
    revision++;
  }

  function updateColor() {
    const spill = baseColor.clone().multiplyScalar(uniforms.uFxScreenPower.value * settings.screenSpill);
    (uniforms.uFxScreenColor.value as Color).copy(spill);
  }

  function setScreenPower(power: number) {
    const clamped = Math.max(0, Math.min(2.2, power));
    if (Math.abs(clamped - uniforms.uFxScreenPower.value) < 0.002) return;
    uniforms.uFxScreenPower.value = clamped;
    updateColor();
  }

  function setPointer(x: number, y: number) {
    pointerTarget.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }

  function advance(dt: number, reducedMotion: boolean) {
    if (!reducedMotion) uniforms.uFxTime.value += Math.min(dt, 0.1);
    const response = 1 - Math.exp(-dt * 6);
    pointerValue.lerp(pointerTarget, response);
  }

  function reset() {
    uniforms.uFxTime.value = 0;
    pointerTarget.set(0, 0);
    pointerValue.set(0, 0);
  }

  updateColor();
  return {
    uniforms, settings, get revision() { return revision; },
    orientSun, setScreen, apply, setScreenPower, setPointer, advance, reset,
  };
}

export type WorldFx = ReturnType<typeof createWorldFx>;
