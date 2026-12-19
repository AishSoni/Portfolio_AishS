import {
  BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, ShaderMaterial, Vector2, type Texture, type Vector3,
} from "three";
import { sceneLighting, skyRenderOrder } from "../../scene/scene-constants";
import type { SkylineLayer } from "../../scene/scene-metadata";
import vertexShader from "../glsl/backdrop.vert.glsl";
import fragmentShader from "../glsl/skyline.frag.glsl";
import landscapeHaze from "../glsl/landscape.haze.glsl";
import skyVertex from "../glsl/sky.vert.glsl";
import skyFragment from "../glsl/sky.frag.glsl";

export function hazeUniforms(direction: Vector3) {
  return {
    uSun: { value: new Vector2(direction.x, direction.z).normalize() },
    uWarm: { value: new Color(sceneLighting.warmHaze) },
    uCool: { value: new Color(sceneLighting.coolHaze) },
  };
}

export function skylineMaterial(layer: SkylineLayer, mask: Texture, direction: Vector3) {
  return new ShaderMaterial({
    name: layer.node,
    vertexShader,
    fragmentShader,
    uniforms: {
      ...hazeUniforms(direction),
      uMask: { value: mask },
      uPalette: { value: layer.paletteLinear.map((rgb) => new Color(...rgb)) },
      uTransitions: { value: layer.paletteTransitions.map((pair) => new Vector2(...pair)) },
      uThresholds: { value: new Vector2(...layer.maskThresholds) },
      uBottomFade: { value: new Vector2(...layer.bottomFade) },
      uOpacity: { value: layer.opacity },
      uRimWeight: { value: layer.rimWeight },
      uRootHaze: { value: layer.rootHazeGain },
      uSourceAlpha: { value: layer.hasSourceAlpha },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

export function addLandscapeHaze(material: MeshBasicMaterial, direction: Vector3) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, hazeUniforms(direction));
    shader.vertexShader = `varying vec3 vLandscapeWorld;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
       vec4 landscapeLocal = vec4(transformed, 1.0);
       #ifdef USE_INSTANCING
         landscapeLocal = instanceMatrix * landscapeLocal;
       #endif
       vLandscapeWorld = (modelMatrix * landscapeLocal).xyz;`,
    );
    shader.fragmentShader = `layout(location = 1) out vec4 surface;\n${landscapeHaze}\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      "outgoingLight = landscapeHaze(outgoingLight);\nsurface = vec4(0.0);\n#include <opaque_fragment>",
    );
  };
}

export function makeSky(panorama: Texture) {
  const sky = new Mesh(new BoxGeometry(2, 2, 2), new ShaderMaterial({
    name: "Sky panorama",
    uniforms: { uPanorama: { value: panorama } },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = skyRenderOrder;
  return sky;
}
