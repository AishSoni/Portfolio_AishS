import { Color, MeshStandardMaterial, type Mesh } from "three";
import palette from "../../../../palettes/in-world.json";

export function isConsoleCap(mesh: Mesh) {
  return mesh.material instanceof MeshStandardMaterial &&
    /^04 Console Reference • key (?:focus|plastic)(?: · |$)/.test(mesh.material.name);
}

export function createConsoleCapFocus() {
  const accent = new Color(palette["interaction-primary"]);
  const variants = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  let highlighted: { mesh: Mesh; source: MeshStandardMaterial; variant: MeshStandardMaterial } | undefined;

  function clear() {
    if (highlighted && highlighted.mesh.material === highlighted.variant) {
      highlighted.mesh.material = highlighted.source;
    }
    highlighted = undefined;
  }

  return {
    show(mesh?: Mesh) {
      if (highlighted && mesh === highlighted.mesh && mesh.material === highlighted.variant) return;
      clear();
      if (!mesh || !(mesh.material instanceof MeshStandardMaterial)) return;

      // The lighting pass can swap between baked and live materials. Tint that variant
      // of the cap only; shared materials, channel lights, and lettering stay intact.
      const source = mesh.material;
      let variant = variants.get(source);
      if (!variant) {
        variant = source.clone();
        variant.onBeforeCompile = source.onBeforeCompile;
        variant.customProgramCacheKey = source.customProgramCacheKey;
        variant.color.lerp(accent, 0.7);
        variant.emissive.copy(accent);
        variant.emissiveIntensity = 0.22;
        variants.set(source, variant);
      }
      mesh.material = variant;
      highlighted = { mesh, source, variant };
    },
    dispose() {
      clear();
      for (const material of variants.values()) material.dispose();
      variants.clear();
    },
  };
}
