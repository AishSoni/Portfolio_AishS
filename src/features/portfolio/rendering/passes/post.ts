import {
  Camera, Float32BufferAttribute, Mesh, BufferGeometry, Scene,
  type PerspectiveCamera, type ShaderMaterial, type WebGLRenderer, type WebGLRenderTarget,
} from "three";
import type { BloomTuning, CelTuning, OrtonTuning, VignetteTuning } from "../../render-presets";
import { bloomMaterial, compositeMaterial, ortonMaterials, vignetteMaterial } from "../shaders/post";
import { createOrtonTarget, createVignetteTarget, type createTargets } from "../webgl/targets";

export function createPostPasses(targets: ReturnType<typeof createTargets>) {
  const { world, blurA, blurB } = targets;
  const bloom = bloomMaterial(world.textures[1]);
  const composite = compositeMaterial(world.textures[0], world.textures[1], world.depthTexture!, blurA.texture);
  const camera = new Camera();
  const scene = new Scene();
  const triangle = new BufferGeometry();
  triangle.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new Mesh(triangle, composite);
  mesh.frustumCulled = false;
  scene.add(mesh);
  let lastCel: CelTuning | undefined;
  let lastBloom: BloomTuning | undefined;
  let orton: ({ sharp: WebGLRenderTarget } & ReturnType<typeof ortonMaterials>) | undefined;
  let vignette: { source: WebGLRenderTarget; material: ShaderMaterial } | undefined;

  function draw(gl: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null) {
    mesh.material = material;
    gl.setRenderTarget(target);
    gl.render(scene, camera);
  }

  function disposeOrton() {
    if (!orton) return;
    orton.sharp.dispose();
    orton.blur.dispose();
    orton.lighten.dispose();
    orton = undefined;
  }

  function ensureVignette(width: number, height: number) {
    if (!vignette) {
      const source = createVignetteTarget();
      vignette = { source, material: vignetteMaterial(source.texture) };
    }
    vignette.source.setSize(width, height);
  }

  function disposeVignette() {
    if (!vignette) return;
    vignette.source.dispose();
    vignette.material.dispose();
    vignette = undefined;
  }

  return {
    scene,
    tune(cel: CelTuning, glow: BloomTuning) {
      const u = composite.uniforms;
      if (cel !== lastCel) {
        lastCel = cel;
        u.uCelStrength.value = cel.strength;
        u.uBands.value = cel.bands;
        u.uBandThreshold.value = cel.bandThreshold;
        u.uBandSoftness.value = cel.bandSoftness;
        u.uSaturation.value = cel.saturation;
        u.uRimStrength.value = cel.rimStrength;
        u.uInkDensity.value = cel.inkDensity;
        u.uInkTint.value.set(cel.inkTint);
        u.uInkLight.value = cel.inkLight;
        u.uSilhouetteWidth.value = cel.silhouetteWidth;
        u.uCreaseWidth.value = cel.creaseWidth;
        u.uSilhouetteStrength.value = cel.silhouetteStrength;
        u.uCreaseStrength.value = cel.creaseStrength;
        u.uDepthThreshold.value = cel.depthThreshold;
        u.uDepthSoftness.value = cel.depthSoftness;
        u.uCreaseThreshold.value = cel.creaseThreshold;
        u.uCreaseSoftness.value = cel.creaseSoftness;
        u.uWobble.value = cel.wobble;
        u.uView.value = cel.view;
      }
      if (glow !== lastBloom) {
        lastBloom = glow;
        bloom.uniforms.uThreshold.value = glow.threshold;
        bloom.uniforms.uKnee.value = glow.knee;
        u.uBloomIntensity.value = glow.intensity;
        u.uBloomTint.value.set(glow.tint);
      }
    },
    bloom(gl: WebGLRenderer, size: number) {
      const { uExtract, uInput, uStep } = bloom.uniforms;
      uExtract.value = true;
      uInput.value = world.textures[0];
      uStep.value.set(size / blurA.width, 0);
      draw(gl, bloom, blurB);
      uExtract.value = false;
      uInput.value = blurB.texture;
      uStep.value.set(0, size / blurB.height);
      draw(gl, bloom, blurA);
    },
    composite(gl: WebGLRenderer, view: PerspectiveCamera, width: number, height: number,
      enableBloom: boolean, enableOrton: boolean, enableVignette: boolean) {
      composite.uniforms.uPixel.value.set(1 / width, 1 / height);
      composite.uniforms.uClip.value.set(view.near, view.far);
      composite.uniforms.uUseBloom.value = enableBloom;
      composite.uniforms.uOrtonOutput.value = enableOrton || enableVignette;
      if (enableOrton) {
        if (!orton) {
          const sharp = createOrtonTarget();
          orton = { sharp, ...ortonMaterials(sharp.texture, blurA.texture) };
        }
        orton.sharp.setSize(width, height);
      }
      if (enableVignette) ensureVignette(width, height);
      draw(gl, composite, enableOrton ? orton!.sharp : enableVignette ? vignette!.source : null);
    },
    orton(gl: WebGLRenderer, tuning: OrtonTuning, enableVignette: boolean) {
      const { sharp, blur, lighten, setRadius } = orton!;
      const u = blur.uniforms;
      setRadius(tuning.radius);
      // The sharp composite has already consumed Bloom, so both low-res targets can be reused.
      u.uInput.value = sharp.texture;
      u.uSourcePixel.value.set(1 / sharp.width, 1 / sharp.height);
      u.uStep.value.set(1 / blurA.width, 0);
      u.uDownsample.value = true;
      draw(gl, blur, blurB);
      u.uInput.value = blurB.texture;
      u.uStep.value.set(0, 1 / blurB.height);
      u.uDownsample.value = false;
      draw(gl, blur, blurA);
      lighten.uniforms.uOpacity.value = tuning.opacity / 100;
      draw(gl, lighten, enableVignette ? vignette!.source : null);
    },
    vignette(gl: WebGLRenderer, tuning: VignetteTuning) {
      const { material } = vignette!;
      material.uniforms.uStrength.value = tuning.strength;
      material.uniforms.uRadius.value = tuning.radius;
      material.uniforms.uSoftness.value = tuning.softness;
      draw(gl, material, null);
    },
    disposeOrton,
    disposeVignette,
    dispose() {
      disposeVignette();
      disposeOrton();
      triangle.dispose();
      bloom.dispose();
      composite.dispose();
    },
  };
}
