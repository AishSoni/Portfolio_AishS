import {
  AddEquation, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SrcAlphaFactor, Vector3,
  ZeroFactor, type Scene,
} from "three";
import vertexShader from "../../rendering/glsl/sakura-leaf.vert.glsl";
import fragmentShader from "../../rendering/glsl/sakura-leaf.frag.glsl";
import surface from "../../rendering/glsl/surface.glsl";
import type { SakuraTuning } from "./presets";
import type { measureSakuraCanopy } from "./sakura-canopy";

const capacity = 64;
const span = 2 * Math.PI;

export function createSakuraLeaves(scene: Scene, canopy: ReturnType<typeof measureSakuraCanopy>) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const centers = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
  const poses = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage);
  geometry.setAttribute("aCenter", centers);
  geometry.setAttribute("aPose", poses);

  const glow = { value: 1 };
  const material = new ShaderMaterial({
    name: "Philosophy sakura leaves",
    vertexShader,
    fragmentShader: `${surface}\n${fragmentShader}`,
    uniforms: { uGlow: glow },
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    // Leave the background's surface coverage intact while contributing to its bloom mask.
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "Philosophy sakura leaves";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  // One zero-opacity instance lets the regular world draw validate the program and upload the batch.
  geometry.instanceCount = 1;
  scene.add(mesh);

  const leaves = Array.from({ length: capacity }, () => ({
    origin: new Vector3(), age: 0, life: 0, size: 0, fall: 0, phase: 0,
  }));
  let count = 0;
  let carry = 0;
  let emitting = false;

  function spawn() {
    const leaf = leaves[count++];
    const y = Math.random() * 2 - 1;
    const angle = Math.random() * span;
    const radial = Math.sqrt(1 - y * y);
    // Sample inside the blossom mesh's local ellipsoid, then follow the installed tree transform.
    leaf.origin.set(radial * Math.cos(angle), y, radial * Math.sin(angle))
      .multiplyScalar(Math.cbrt(Math.random())).multiply(canopy.radius).add(canopy.center).applyMatrix4(canopy.transform);
    leaf.age = 0;
    leaf.life = 2.1 + Math.random() * 1.7;
    leaf.size = 0.1 + Math.random() * 0.095;
    leaf.fall = 0.42 + Math.random() * 0.48;
    leaf.phase = Math.random() * span;
  }

  function clear() {
    count = carry = 0;
    emitting = false;
    geometry.instanceCount = 0;
    mesh.visible = false;
  }

  return {
    clear,
    step(seconds: number, active: boolean, tuning: SakuraTuning) {
      active = active && tuning.density > 0;
      if (!active && !count) {
        if (emitting) clear();
        return;
      }
      if (active && !emitting) carry = Math.min(5, tuning.density / 3);
      emitting = active;
      if (active) {
        // Age leaves by elapsed time, but never catch up missed births in one frame.
        carry += Math.min(seconds, 0.1) * tuning.density;
        const due = Math.floor(carry);
        carry -= due;
        for (let i = 0; i < due && count < capacity; i++) spawn();
      } else carry = 0;

      for (let i = 0; i < count;) {
        const leaf = leaves[i];
        leaf.age += seconds;
        const { age, origin, phase, fall, size } = leaf;
        const life = leaf.life * tuning.life;
        if (age >= life) {
          leaves[i] = leaves[--count];
          leaves[count] = leaf;
          continue;
        }
        const gust = Math.sin(age * 2.4 * tuning.flutter + phase) - Math.sin(phase);
        const sway = Math.cos(age * 2 * tuning.flutter + phase) - Math.cos(phase);
        centers.setXYZ(i, origin.x + (age * 0.21 + gust * 0.21) * tuning.drift,
          origin.y - age * fall * tuning.fall, origin.z + sway * 0.3 * tuning.drift);
        const fade = Math.min(1, age / 0.23, (life - age) / 0.85);
        poses.setXYZW(i, size * tuning.size, phase + gust,
          0.26 + 0.74 * Math.abs(Math.sin(age * 3 * tuning.flutter + phase)), fade);
        i++;
      }
      centers.needsUpdate = poses.needsUpdate = true;
      glow.value = tuning.glow;
      geometry.instanceCount = count;
      mesh.visible = count > 0;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
