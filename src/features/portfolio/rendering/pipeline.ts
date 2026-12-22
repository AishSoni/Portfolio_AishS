import { Vector2, type PerspectiveCamera, type Scene, type WebGLRenderer } from "three";
import { activePostEffects, type RenderSettings } from "../render-presets";
import { skyDrawCalls, skyTriangles } from "../scene/scene-constants";
import { createPostPasses } from "./passes/post";
import { drawWorld } from "./passes/world";
import { createTargets } from "./webgl/targets";

export type PassName = "World" | "Bloom" | "Cel composite" | "Orton Effect" | "Vignette";
export type MeasurePass = (name: PassName, scene: Scene, draw: () => void) => void;

export interface RenderCounters {
  worldDraws: number;
  worldTriangles: number;
  totalDraws: number;
  totalTriangles: number;
  geometries: number;
  textures: number;
  bufferWidth: number;
  bufferHeight: number;
  effectiveDpr: number;
}

export function createPipeline(gl: WebGLRenderer, aoStrength: { value: number }) {
  let targets: ReturnType<typeof createTargets> | undefined;
  let post: ReturnType<typeof createPostPasses> | undefined;
  const buffer = new Vector2();

  function prepareTargets(settings: RenderSettings, bloom: boolean) {
    gl.getDrawingBufferSize(buffer);
    if (!settings.cel) return null;
    targets ??= createTargets();
    targets.resize(buffer.x, buffer.y, bloom);
    return targets.world;
  }

  return {
    compileWorld(scene: Scene, camera: PerspectiveCamera, settings: RenderSettings) {
      const previous = gl.getRenderTarget();
      gl.setRenderTarget(prepareTargets(settings, activePostEffects(settings).bloom));
      try {
        return gl.compileAsync(scene, camera);
      } finally {
        gl.setRenderTarget(previous);
      }
    },
    render(scene: Scene, camera: PerspectiveCamera, settings: RenderSettings,
      measure?: MeasurePass, beforeWorld?: () => void,
    ): RenderCounters | undefined {
      const collect = !!measure;
      gl.info.autoReset = !collect;
      if (collect) gl.info.reset();
      aoStrength.value = settings.cel ? settings.celTuning.aoStrength : 1;
      const { bloom, orton, vignette } = activePostEffects(settings);
      if (!orton) post?.disposeOrton();
      if (!vignette) post?.disposeVignette();
      const worldTarget = prepareTargets(settings, bloom);
      if (worldTarget) post ??= createPostPasses(targets!);
      beforeWorld?.();
      const priorDraws = collect ? gl.info.render.calls : 0;
      const priorTriangles = collect ? gl.info.render.triangles : 0;
      if (measure) measure("World", scene, () => drawWorld(gl, scene, camera, worldTarget));
      else drawWorld(gl, scene, camera, worldTarget);

      const worldDraws = collect ? gl.info.render.calls - priorDraws - skyDrawCalls : 0;
      const worldTriangles = collect ? gl.info.render.triangles - priorTriangles - skyTriangles : 0;
      if (settings.cel && post) {
        const passes = post;
        passes.tune(settings.celTuning, settings.bloomTuning);
        if (bloom) {
          if (measure) measure("Bloom", passes.scene, () => passes.bloom(gl, settings.bloomTuning.size));
          else passes.bloom(gl, settings.bloomTuning.size);
        }
        if (measure) {
          measure("Cel composite", passes.scene,
            () => passes.composite(gl, camera, buffer.x, buffer.y, bloom, !!orton, !!vignette));
        } else {
          passes.composite(gl, camera, buffer.x, buffer.y, bloom, !!orton, !!vignette);
        }
        if (orton) {
          if (measure) measure("Orton Effect", passes.scene, () => passes.orton(gl, orton, !!vignette));
          else passes.orton(gl, orton, !!vignette);
        }
        if (vignette) {
          if (measure) measure("Vignette", passes.scene, () => passes.vignette(gl, vignette));
          else passes.vignette(gl, vignette);
        }
      }
      if (!collect) return;
      return {
        worldDraws, worldTriangles,
        totalDraws: gl.info.render.calls,
        totalTriangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        bufferWidth: buffer.x, bufferHeight: buffer.y,
        effectiveDpr: gl.getPixelRatio(),
      };
    },
    dispose() {
      post?.dispose();
      targets?.dispose();
    },
  };
}
