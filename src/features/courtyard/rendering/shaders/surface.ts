import { Mesh, MeshStandardMaterial, type Material, type Object3D } from "three";
import surfaceSource from "../glsl/surface.glsl";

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
        const standard = material instanceof MeshStandardMaterial;
        material.onBeforeCompile = (shader) => {
          if (standard) {
            // GLTFLoader supplies the exact UV channel and transform as vAoMapUv.
            // Apply the baked occlusion only to ambient diffuse, never the key or specular.
            shader.uniforms.uCourtyardAoStrength = aoStrength;
            shader.fragmentShader = `uniform float uCourtyardAoStrength;\n${shader.fragmentShader}`;
            shader.fragmentShader = shader.fragmentShader.replace("#include <aomap_fragment>", `
              #ifdef USE_AOMAP
                float ao = texture2D(aoMap, vAoMapUv).r;
                reflectedLight.indirectDiffuse *= max(0.0, mix(1.0, ao, aoMapIntensity * uCourtyardAoStrength));
              #endif
            `);
          }
          const normal = standard ? "encodeSurfaceNormal(normal)" : "vec2(0.5)";
          const emission = standard ? "min(1.0, dot(totalEmissiveRadiance, vec3(0.2126, 0.7152, 0.0722)))" : "0.0";
          shader.fragmentShader = `${surfaceSource}\n${shader.fragmentShader}`.replace(
            "#include <opaque_fragment>",
            `#include <opaque_fragment>\nsurface = vec4(${normal}, ${emission}, gl_FragColor.a);`,
          );
        };
      }
    });
  }
  return aoStrength;
}
