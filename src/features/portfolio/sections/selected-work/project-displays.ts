import { CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace, type WebGLRenderer } from "three";
import { prepareSurface } from "../../rendering/shaders/surface";
import type { PortfolioAssets } from "../../scene/load-scene";
import { meshImagePlane } from "../../transitions/surface-geometry";
import { projectSlots, type ProjectSlot, type SelectedWorkCopy } from "./content";
import { displayHeight, displayWidth, paintPreview, type DisplayTreatment } from "./project-displays.in-world-ui";

export { loadProjectDisplayFont } from "./project-displays.in-world-ui";

export function bindProjectDisplays({ bindings }: PortfolioAssets) {
  function display(slot: ProjectSlot) {
    const object = bindings.get(`04_DISPLAY_${slot}_UV`)?.object;
    if (!(object instanceof Mesh) || Array.isArray(object.material)) {
      throw new Error(`Missing Selected Work monitor ${slot}.`);
    }
    return { object, geometry: meshImagePlane(object) };
  }
  return { A: display("A"), B: display("B") };
}

export function createProjectDisplays(
  gl: WebGLRenderer, bindings: ReturnType<typeof bindProjectDisplays>, copy: SelectedWorkCopy,
  aoStrength: PortfolioAssets["aoStrength"], treatment: DisplayTreatment = "crt",
) {
  function mount(slot: ProjectSlot) {
    const { object, geometry } = bindings[slot];
    const original = object.material;
    const canvas = document.createElement("canvas");
    canvas.width = displayWidth;
    canvas.height = displayHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw Selected Work previews.");
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.flipY = false;
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false, side: original.side });
    prepareSurface(material, aoStrength);
    object.material = material;
    return {
      geometry, texture,
      paint(selected: boolean) {
        paintPreview(context!, copy.slots[slot], slot, selected, copy.confirmPrompt, treatment);
        texture.needsUpdate = true;
      },
      image: () => canvas.toDataURL(),
      dispose() {
        if (object.material === material) object.material = original;
        texture.dispose();
        material.dispose();
      },
    };
  }

  const A = mount("A");
  let B: ReturnType<typeof mount> | undefined;
  try {
    B = mount("B");
    for (const display of [A, B]) {
      display.paint(false);
      gl.initTexture(display.texture);
    }
  } catch (error) {
    A.dispose();
    B?.dispose();
    throw error;
  }
  const displays = { A, B };
  let current: string | null = null;
  return {
    displays,
    show(selection: string | null) {
      if (selection === current) return;
      current = selection;
      for (const slot of projectSlots) displays[slot].paint(copy.slots[slot].id === current);
    },
    dispose() { for (const slot of projectSlots) displays[slot].dispose(); },
  };
}
