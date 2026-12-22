import { Mesh, MeshStandardMaterial, type Material, type Object3D, type Texture } from "three";
import type { bakedLightmapUvAttributes } from "../../scene/scene-constants";
import bakedLightSource from "../glsl/baked-light.glsl";
import surfaceSource from "../glsl/surface.glsl";

export type BakedSurface = {
  uv: (typeof bakedLightmapUvAttributes)[number];
  sun: Texture;
  lamps: Texture;
  lampGain: { value: number };
};

export function prepareSurface(material: Material, aoStrength: { value: number }, baked?: BakedSurface) {
  const standard = material instanceof MeshStandardMaterial;
  const display = material.userData.kioskDisplay === true;
  material.customProgramCacheKey = () => `cel-surface:${display ? "kiosk" : baked?.uv ?? "live"}`;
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
    const normal = standard ? "encodeSurfaceNormal(normal)" : "vec2(0.5)";
    const emission = standard ? "min(1.0, dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722)))" : "0.0";
    shader.fragmentShader = `${surfaceSource}\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>\nsurface = vec4(${normal}, ${emission}, ${display ? "0.0" : "gl_FragColor.a"});`,
    );
  };
}

export function prepareForeground(roots: Object3D[]) {
  const aoStrength = { value: 1 };
  const seen = new Set<Material>();
  for (const root of roots) {
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const materials: Material[] = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (seen.has(material)) continue;
        seen.add(material);
        prepareSurface(material, aoStrength);
      }
    });
  }
  return aoStrength;
}
