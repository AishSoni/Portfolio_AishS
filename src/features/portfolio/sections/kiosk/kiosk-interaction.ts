import { Mesh, Quaternion, Raycaster, Vector2, type Object3D, type PerspectiveCamera } from "three";
import { orientKioskHit, type KioskBindings } from "../../scene/kiosk-bindings";
import type { KioskDisplay } from "../../rendering/passes/kiosk-display";
import type { CursorTarget } from "../../ui/WorldCursor";

type Target = "screen" | "knob" | number;
const tapSlop = 9;
const neutralHold = 0.5;
const disturbanceSeconds = 2.5;

export function createKioskInteraction(
  world: HTMLElement, camera: PerspectiveCamera, roots: Object3D[], bindings: KioskBindings,
  enabled: () => boolean, display: () => KioskDisplay | undefined, open: () => void,
  initialHold: number, onHold: (hold: number) => void, swapPortrait: () => void,
) {
  const ray = new Raycaster();
  const ndc = new Vector2();
  const rotation = new Quaternion();
  const targets = new Map<Object3D, Target>();
  bindings.keys.forEach(({ object }, i) => object.traverse((child) => targets.set(child, i)));
  bindings.knob.object.traverse((child) => targets.set(child, "knob"));
  targets.set(bindings.screen, "screen");
  const hits = Array.from(targets.keys());
  const occluders: Mesh[] = [];
  for (const root of roots) root.traverse((object) => {
    if (object instanceof Mesh && !targets.has(object)) occluders.push(object);
  });
  let hovered: Target | undefined;
  let gesture: { target: Target; x: number; y: number; dragged: boolean; hold: number } | undefined;
  const punches = bindings.keys.map(() => 0);
  const depths = bindings.keys.map(() => 0);
  const changedLenses = new Map<(typeof bindings.lenses)[number]["object"]["material"], number>();
  const blinks = bindings.lenses.map(() => ({ start: 0, length: 0 }));
  let disturbanceAge = disturbanceSeconds;
  let hold = initialHold;
  let glowAge = 0;
  let glowLength = 0;
  let nextGlow = 0.35;
  let lensIndex = -1;
  applyKnobRotation();

  function hit(event: PointerEvent) {
    if (!enabled()) return;
    const { left, top, width, height } = world.getBoundingClientRect();
    if (!width || !height) return;
    ndc.set((event.clientX - left) / width * 2 - 1, 1 - (event.clientY - top) / height * 2);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return;
    ray.setFromCamera(ndc, camera);
    ray.near = camera.near;
    ray.far = camera.far;
    const candidate = ray.intersectObjects(hits, false).find(({ object }) => visible(object));
    if (!candidate) return;
    // Test occlusion only when a kiosk target is actually under the pointer.
    ray.far = candidate.distance - 0.0005;
    if (ray.intersectObjects(occluders, false).some(({ object }) => visible(object))) return;
    return { target: targets.get(candidate.object)!, uv: candidate.uv && orientKioskHit(candidate.uv) };
  }

  function visible(object: Object3D) {
    if (!camera.layers.test(object.layers)) return false;
    if (object instanceof Mesh && (Array.isArray(object.material)
      ? object.material.every((material) => !material.visible) : !object.material.visible)) return false;
    for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
    return true;
  }

  function setHold(value: number) {
    if (!enabled() || !Number.isFinite(value)) return;
    const next = Math.max(0, Math.min(1, value));
    if (next === hold) return;
    hold = next;
    applyKnobRotation();
    onHold(hold);
  }

  function applyKnobRotation() {
    bindings.knob.object.quaternion.copy(bindings.knob.rest)
      .multiply(rotation.setFromAxisAngle(bindings.knob.axis, (hold - neutralHold) * Math.PI * 1.5));
    bindings.knob.object.updateMatrixWorld(true);
  }

  function press(key: number) {
    if (!enabled() || !bindings.keys[key]) return;
    punches[key] = 0.14;
    if (key === 0) swapPortrait();
    else if (key === 1) {
      disturbanceAge = 0;
      display()?.jumbleText();
      blinks.forEach((blink) => {
        blink.start = Math.random() * 0.28;
        blink.length = 0.17 + Math.random() * 0.07;
      });
    }
    else if (key === 2) display()?.sweep();
  }

  function endStroke() { display()?.breakStroke(); }

  function clearGlow() {
    for (const [material, rest] of changedLenses) material.emissiveIntensity = rest;
    changedLenses.clear();
  }

  function glowLens(index: number, boost: number) {
    const { object, rest } = bindings.lenses[index];
    const material = object.material;
    changedLenses.set(material, rest);
    material.emissiveIntensity = rest + boost;
  }

  return {
    setHold,
    get disturbanceProgress() { return disturbanceAge / disturbanceSeconds; },
    cursor(): CursorTarget {
      if (hovered === undefined) return null;
      return hovered === "screen" ? "device" : "object";
    },
    down(event: PointerEvent) {
      const sample = hit(event);
      hovered = sample?.target;
      endStroke();
      if (!sample) return false;
      const { target, uv } = sample;
      gesture = { target, x: event.clientX, y: event.clientY, dragged: false, hold };
      if (target === "screen" && uv) display()?.sample(uv, event.timeStamp);
      return true;
    },
    move(event: PointerEvent) {
      if (gesture) {
        const x = event.clientX - gesture.x;
        const y = event.clientY - gesture.y;
        gesture.dragged ||= Math.hypot(x, y) > tapSlop;
        if (gesture.target === "knob") {
          setHold(gesture.hold + (x - y) / 180);
          return;
        }
      }
      const sample = hit(event);
      hovered = sample?.target;
      if (sample?.target === "screen" && sample.uv &&
        (gesture?.target === "screen" || (!gesture && event.pointerType !== "touch" && event.buttons === 0))) {
        display()?.sample(sample.uv, event.timeStamp);
      } else {
        endStroke();
      }
    },
    up(event: PointerEvent) {
      const owner = gesture;
      gesture = undefined;
      const target = hit(event)?.target;
      hovered = target;
      endStroke();
      if (!owner || owner.dragged || owner.target !== target ||
        Math.hypot(event.clientX - owner.x, event.clientY - owner.y) > tapSlop) return;
      if (typeof target === "number") press(target);
      else if (target === "screen" && event.pointerType === "touch") open();
    },
    leave() {
      hovered = undefined;
      endStroke();
    },
    cancel() {
      gesture = undefined;
      hovered = undefined;
      endStroke();
    },
    reset() {
      gesture = undefined;
      hovered = undefined;
      display()?.reset();
      clearGlow();
      disturbanceAge = disturbanceSeconds;
      lensIndex = -1;
      glowAge = 0;
      nextGlow = 0.35;
      bindings.keys.forEach(({ object, rest }, i) => {
        punches[i] = depths[i] = 0;
        object.position.copy(rest);
      });
    },
    step(seconds: number, reducedMotion: boolean, ledOverride?: [number, number, number]) {
      bindings.keys.forEach(({ object, rest, axis, travel }, i) => {
        if (!punches[i] && !depths[i]) return;
        punches[i] = Math.max(0, punches[i] - seconds);
        const down = punches[i] > 0.065;
        depths[i] = down ? Math.min(1, depths[i] + seconds * 22) : Math.max(0, depths[i] - seconds * 15);
        object.position.copy(rest).addScaledVector(axis, travel * depths[i]);
      });
      clearGlow(); // A baked lighting swap can change the material attached to a lens.
      if (ledOverride) {
        // The boot timeline owns the indicators until it settles, then idle pulses resume.
        ledOverride.forEach((power, index) => glowLens(index, power));
        return;
      }
      disturbanceAge = Math.min(disturbanceSeconds, disturbanceAge + seconds);
      if (disturbanceAge < disturbanceSeconds) {
        const fade = Math.min(1, (disturbanceSeconds - disturbanceAge) / 0.42);
        const pace = reducedMotion ? 1.85 : 1;
        const brightness = reducedMotion ? 0.66 : 1.15;
        blinks.forEach((blink, index) => {
          const age = disturbanceAge - blink.start;
          if (age < 0) return;
          const duration = blink.length * pace;
          if (age >= duration) {
            blink.start = disturbanceAge + (0.17 + Math.random() * 0.29) * pace;
            blink.length = 0.17 + Math.random() * 0.07;
            return;
          }
          glowLens(index, Math.sin(Math.PI * age / duration) * brightness * fade);
        });
        return;
      }
      nextGlow -= seconds;
      if (nextGlow <= 0) {
        lensIndex = (lensIndex + 1 + Math.floor(Math.random() * (bindings.lenses.length - 1))) % bindings.lenses.length;
        glowAge = 0;
        glowLength = 0.25 + Math.random() * 0.7;
        nextGlow = glowLength + 0.25 + Math.random() * 1.2;
      }
      if (lensIndex < 0 || glowAge >= glowLength) return;
      glowAge += seconds;
      glowLens(lensIndex, Math.sin(Math.PI * Math.min(1, glowAge / glowLength)) * 0.75);
    },
  };
}

export type KioskInteraction = ReturnType<typeof createKioskInteraction>;
