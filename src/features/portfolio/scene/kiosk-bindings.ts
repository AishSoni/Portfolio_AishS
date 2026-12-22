import {
  Box3, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3,
  type Object3D, type Texture, type Vector2,
} from "three";
import type { indexNodes, resolveBindings } from "./bindings";

// glTF has its origin at the top; the offscreen framebuffer has it at the bottom.
const displayVScale = -1;
const displayVOffset = 1;

export function orientKioskTexture(texture: Texture) {
  texture.repeat.y = displayVScale;
  texture.offset.y = displayVOffset;
}

export function orientKioskHit(uv: Vector2) {
  return uv.set(uv.x, uv.y * displayVScale + displayVOffset);
}

export function bindKiosk(index: ReturnType<typeof indexNodes>, bindings: ReturnType<typeof resolveBindings>) {
  const screen = bindings.get("KIOSK_SCREEN_UV")?.object;
  if (!(screen instanceof Mesh) || !screen.geometry.getAttribute("uv")) {
    throw new Error("The kiosk display mesh or its UVs are missing.");
  }
  const standby = screen.material;
  const display = new MeshBasicMaterial({ name: "Kiosk display", toneMapped: false });
  display.userData.kioskDisplay = true;

  function node(name: string) {
    const object = index.names.get(`Kiosk / ${name}`);
    if (!object) throw new Error(`Missing kiosk node: ${name}`);
    return object;
  }

  function axis(object: Object3D, role: string) {
    const { animation_role, animation_axis_local } = object.userData;
    if (animation_role !== role || !Array.isArray(animation_axis_local) ||
      animation_axis_local.length !== 3 || !animation_axis_local.every(Number.isFinite)) {
      throw new Error(`Missing animation axis for ${object.name}.`);
    }
    const [x, y, z] = animation_axis_local;
    return new Vector3(x, z, -y).normalize();
  }

  const keys = ["003", "004", "005"].map((id) => {
    const object = node(`rubberised key top.${id} - Animatable`);
    const travel: number = object.userData.key_press_travel_m;
    if (!Number.isFinite(travel) || travel <= 0) throw new Error(`Invalid key travel for ${object.name}.`);
    return { object, rest: object.position.clone(), axis: axis(object, "kiosk-push-key"), travel };
  });
  const selector = node("selector witness mark.001 - Animatable");
  const knob = { object: selector, rest: selector.quaternion.clone(), axis: axis(selector, "kiosk-selector-rotation") };
  const lenses = ["003", "004", "005"].map((id) => {
    const object = node(`indicator lens.${id}`);
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) {
      throw new Error(`Invalid kiosk lens: ${id}.`);
    }
    const material = object.material.clone();
    if (material.emissive.getHex() === 0) {
      material.emissive = new Color("#8aacb2");
      material.emissiveIntensity = 0;
    }
    object.material = material;
    return { object: object as Mesh<never, MeshStandardMaterial>, rest: material.emissiveIntensity };
  });
  screen.updateWorldMatrix(true, false);
  const bounds = new Box3().setFromObject(screen);
  const glassCenter = bounds.getCenter(new Vector3());
  for (const { object } of [...keys, knob, ...lenses]) {
    object.updateWorldMatrix(true, true);
    bounds.expandByObject(object);
  }
  return { screen, standby, display, keys, knob, lenses, bounds, glassCenter };
}

export type KioskBindings = ReturnType<typeof bindKiosk>;
