import { CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector2, type WebGLRenderer } from "three";
import { prepareSurface } from "../../rendering/shaders/surface";
import type { PortfolioAssets } from "../../scene/load-scene";
import { meshImagePlane } from "../../transitions/surface-geometry";
import { projectSlots, type ProjectSlot, type SelectedWorkCopy } from "./content";
import { paintDisplay, type DisplayTreatment } from "./project-displays.in-world-ui";
import { coverAspect, coverHeight, coverWidth, createProjectCover } from "./project-cover";

export { loadProjectDisplayFont } from "./project-displays.in-world-ui";

function displayOutline(mesh: Mesh) {
  const uv = mesh.geometry.getAttribute("uv");
  const points = Array.from({ length: uv.count }, (_, i) =>
    new Vector2(uv.getX(i) * coverWidth, uv.getY(i) * coverHeight))
    .sort((a, b) => a.x - b.x || a.y - b.y);

  // The rounded glass is convex; ignore any interior UVs from its triangulation.
  function halfHull(ordered: Vector2[]) {
    const edge: Vector2[] = [];
    for (const point of ordered) {
      while (edge.length >= 2) {
        const a = edge[edge.length - 2], b = edge[edge.length - 1];
        if ((b.x - a.x) * (point.y - a.y) > (b.y - a.y) * (point.x - a.x)) break;
        edge.pop();
      }
      edge.push(point);
    }
    return edge.slice(0, -1);
  }

  const perimeter = [...halfHull(points), ...halfHull(points.reverse())];
  const path = new Path2D();
  path.moveTo(perimeter[0].x, perimeter[0].y);
  for (const point of perimeter.slice(1)) path.lineTo(point.x, point.y);
  path.closePath();
  return path;
}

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
  const readableAspect = () => Math.min(coverAspect, window.innerWidth / Math.max(1, window.innerHeight));
  function mount(slot: ProjectSlot) {
    const { object, geometry } = bindings[slot];
    const original = object.material;
    let aspect = readableAspect();
    let cover = createProjectCover(copy.slots[slot], slot, aspect);
    const canvas = document.createElement("canvas");
    canvas.width = coverWidth;
    canvas.height = coverHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw Selected Work previews.");
    const outline = displayOutline(object);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.flipY = false;
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false, side: original.side });
    prepareSurface(material, aoStrength);
    object.material = material;
    let coverImage: string | undefined;
    return {
      geometry, texture,
      coverImage() { return { image: coverImage ??= cover.toDataURL(), readableAspect: aspect }; },
      paint(selected: boolean, transferring = false, nextAspect = aspect) {
        if (nextAspect !== aspect) {
          aspect = nextAspect;
          cover = createProjectCover(copy.slots[slot], slot, aspect);
          coverImage = undefined;
        }
        paintDisplay(context, cover, slot, outline, selected, treatment, transferring);
        texture.needsUpdate = true;
      },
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
  let transferring = false;
  let aspect = readableAspect();
  return {
    displays,
    show(selection: string | null, handoff = false) {
      const nextAspect = handoff && transferring ? aspect : readableAspect();
      if (selection === current && handoff === transferring && aspect === nextAspect) return;
      current = selection;
      transferring = handoff;
      aspect = nextAspect;
      for (const slot of projectSlots) {
        const selected = copy.slots[slot].id === current;
        displays[slot].paint(selected, selected && transferring, aspect);
      }
    },
    dispose() { for (const slot of projectSlots) displays[slot].dispose(); },
  };
}
