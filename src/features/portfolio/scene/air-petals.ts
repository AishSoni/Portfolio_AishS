import {
  BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending,
  ShaderMaterial, type Scene,
} from "three";
import petalVertex from "../rendering/glsl/air-petal.vert.glsl";
import petalFragment from "../rendering/glsl/air-petal.frag.glsl";
import surfaceSource from "../rendering/glsl/surface.glsl";
import type { WorldFx } from "./world-fx";

const petalCount = 44;

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One instanced draw of drifting petals all animated in the vertex shader from shared FX time. */
export function createAirPetals(scene: Scene, fx: WorldFx) {
  const random = seededRandom(20260714);
  const seeds = new Float32Array(petalCount * 4);
  const phases = new Float32Array(petalCount);
  for (let i = 0; i < petalCount; i++) {
    seeds[i * 4] = random();
    seeds[i * 4 + 1] = random();
    seeds[i * 4 + 2] = random();
    seeds[i * 4 + 3] = random();
    phases[i] = random() * Math.PI * 2;
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([
    -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
  ]), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute("aPhase", new InstancedBufferAttribute(phases, 1));
  geometry.instanceCount = petalCount;
  const material = new ShaderMaterial({
    name: "Kiosk drifting petals",
    vertexShader: petalVertex,
    fragmentShader: `${surfaceSource}\n${petalFragment}`,
    uniforms: fx.uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: NormalBlending,
    side: DoubleSide,
    toneMapped: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = "Kiosk air petals";
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.userData.kioskPetals = true;
  scene.add(mesh);
  return {
    mesh,
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
