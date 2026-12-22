import { Mesh, MeshStandardMaterial, type Material, type Object3D, type Texture } from "three";
import type { bakedLightmapUvAttributes } from "../../scene/scene-constants";
import type { WorldFx } from "../../scene/world-fx";
import bakedLightSource from "../glsl/baked-light.glsl";
import surfaceSource from "../glsl/surface.glsl";
import worldFxSource from "../glsl/world-fx.glsl";

export type BakedSurface = {
  uv: (typeof bakedLightmapUvAttributes)[number];
  sun: Texture;
  lamps: Texture;
  lampGain: { value: number };
};

export function prepareSurface(
  material: Material, aoStrength: { value: number }, baked?: BakedSurface, fx?: WorldFx, foliage = false,
) {
  const standard = material instanceof MeshStandardMaterial;
  const display = material.userData.kioskDisplay === true;
  const worldFx = Boolean(fx && standard && !display);
  material.userData.fxFoliage = foliage;
  material.customProgramCacheKey = () =>
    `cel-surface:${display ? "kiosk" : `${baked?.uv ?? "live"}:${worldFx ? "fx" : "plain"}:${foliage ? "leaf" : "rigid"}`}`;
  material.onBeforeCompile = (shader) => {
    if (standard) {
      // GLTFLoader supplies the exact UV channel and transform as vAoMapUv.
      // Apply occlusion only to ambient diffuse, never to direct light or specular.
      shader.uniforms.uBakedAoStrength = aoStrength;
      shader.fragmentShader = `uniform float uBakedAoStrength;\n${shader.fragmentShader}`.replace(
        "#include <aomap_fragment>", `
          #ifdef USE_AOMAP
            float ao = texture2D(aoMap, vAoMapUv).r;
            reflectedLight.indirectDiffuse *= max(0.0, mix(1.0, ao, aoMapIntensity * uBakedAoStrength));
          #endif
        `,
      );
    }
    if (baked) {
      const { uv, sun, lamps, lampGain } = baked;
      shader.uniforms.uBakedSun = { value: sun };
      shader.uniforms.uBakedLamps = { value: lamps };
      shader.uniforms.uBakedLampGain = lampGain;
      const attribute = uv === "uv" ? "" : `#ifndef USE_${uv.toUpperCase()}\nattribute vec2 ${uv};\n#endif\n`;
      shader.vertexShader = `${attribute}varying vec2 vBakedLightUv;\n${shader.vertexShader}`.replace(
        "#include <uv_vertex>", `#include <uv_vertex>\nvBakedLightUv = ${uv};`,
      );
      shader.fragmentShader = `${bakedLightSource}\n${shader.fragmentShader}`.replace("#include <lights_fragment_end>", `
        #include <lights_fragment_end>
        reflectedLight.directDiffuse = diffuseColor.rgb * bakedDirectLight();
        reflectedLight.directSpecular = vec3(0.0);
        #ifdef USE_SHEEN
          sheenSpecularDirect = vec3(0.0);
        #endif
        #ifdef USE_CLEARCOAT
          clearcoatSpecularDirect = vec3(0.0);
        #endif
      `);
    }
    if (worldFx && fx) {
      Object.assign(shader.uniforms, fx.uniforms);
      const leafDefine = foliage ? "#define USE_FX_FOLIAGE\n" : "";
      shader.vertexShader = `${leafDefine}uniform float uFxTime;
uniform float uFxWindStrength;
uniform vec3 uFxWindDir;
attribute float aFxSway;
varying vec3 vFxWorldPos;
varying vec3 vFxWorldNormal;
varying float vFxSway;
${shader.vertexShader}`.replace("#include <project_vertex>", `
        vec4 fxWorld = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_FX_FOLIAGE
          float fxPhase = dot(fxWorld.xz, vec2(0.41, 0.57)) + fxWorld.y * 0.85;
          vec3 fxSway = vec3(
            sin(uFxTime * 1.85 + fxPhase),
            0.35 * sin(uFxTime * 1.25 + fxPhase * 1.4),
            cos(uFxTime * 1.45 + fxPhase * 0.8)
          );
          fxSway += uFxWindDir * (0.7 + 0.3 * sin(uFxTime * 0.65 + fxPhase * 0.5));
          fxWorld.xyz += fxSway * (aFxSway * uFxWindStrength);
        #endif
        vFxWorldPos = fxWorld.xyz;
        vFxWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        #ifdef USE_FX_FOLIAGE
          vFxSway = aFxSway;
        #else
          vFxSway = 0.0;
        #endif
        vec4 mvPosition = viewMatrix * fxWorld;
        gl_Position = projectionMatrix * mvPosition;
      `);
      shader.fragmentShader = `${leafDefine}#define USE_FX_WORLD
${worldFxSource}
uniform float uFxFoliageTip;
${shader.fragmentShader}`
        .replace("#include <color_fragment>", `
          #include <color_fragment>
          #ifdef USE_FX_FOLIAGE
            float fxTip = clamp(vFxSway, 0.0, 1.0);
            diffuseColor.rgb *= mix(0.84, 1.14, fxTip);
            diffuseColor.rgb = mix(diffuseColor.rgb,
              diffuseColor.rgb * vec3(1.18, 1.07, 0.88) + vec3(0.018, 0.012, 0.0),
              fxTip * fxTip * uFxFoliageTip);
          #endif
        `)
        .replace("#include <lights_fragment_end>", `
          #include <lights_fragment_end>
          #ifdef USE_FX_WORLD
            float fxDirect = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
            float fxShadow = 1.0 - smoothstep(0.012, 0.14, fxDirect);
            float fxDapple = fxDappleMask(vFxWorldPos) * uFxDappleStrength * fxShadow;
            float fxDappleShade = mix(1.0, mix(0.78, 1.20, fxDapple),
              clamp(uFxDappleStrength, 0.0, 1.0) * fxShadow);
            reflectedLight.indirectDiffuse *= fxDappleShade;
            reflectedLight.indirectDiffuse += diffuseColor.rgb * uFxDappleWarm * fxDapple * 0.14;
            #ifdef USE_FX_FOLIAGE
              totalEmissiveRadiance += fxScreenSpill(vFxWorldPos, vFxWorldNormal) * 0.1;
            #else
              totalEmissiveRadiance += fxScreenSpill(vFxWorldPos, vFxWorldNormal);
            #endif
          #endif
        `);
    }
    const normal = standard ? "encodeSurfaceNormal(normal)" : "vec2(0.5)";
    const emission = standard ? "min(1.0, dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722)))" : "0.0";
    shader.fragmentShader = `${surfaceSource}\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>\nsurface = vec4(${normal}, ${emission}, ${display ? "0.0" : "gl_FragColor.a"});`,
    );
  };
}

export function prepareForeground(roots: Object3D[], fx?: WorldFx) {
  const aoStrength = { value: 1 };
  const seen = new Set<Material>();
  for (const root of roots) {
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const materials: Material[] = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (seen.has(material)) continue;
        seen.add(material);
        prepareSurface(material, aoStrength, undefined, fx, material.userData.fxFoliage === true);
      }
    });
  }
  return aoStrength;
}
