import { Box3, Matrix4, Mesh, Vector3, type Object3D, type PerspectiveCamera } from "three";
import type { PortfolioAssets } from "../../scene/load-scene";
import { createWorldHit } from "../../scene/world-hit";
import type { CursorTarget } from "../../ui/WorldCursor";
import { workbenchProps, type ProjectSlot, type WorkbenchProp } from "./content";
import { createConsoleCapFocus, isConsoleCap } from "./project-console.in-world-ui";

const selectorKeys = { B: "04_PROJECT_1_KEY", A: "04_PROJECT_2_KEY" } satisfies Record<ProjectSlot, string>;
const confirmKey = "04_PROJECT_CONFIRM_SELECT";
const functionKey = "04_CONSOLE_FUNCTION_KEY";
const propNodes = {
  headphones: ["04 Desk / yellow industrial squircle headphones.001", /^04 Headphones • Batch (?:3[6-9]|4[0-2])$/],
  visor: ["04 Desk / squared wraparound visor glasses.001", /^04 Visor • Batch 3[45]$/],
  mug: ["04 Desk / ceramic coffee mug.001", /^04 Mug • Batch 21$/],
} as const;

type Target = { prop: WorkbenchProp } | { key: string };

export function bindProjectConsole({ bindings, index }: PortfolioAssets) {
  const targets = new Map<Object3D, Target>();
  const propAnchors = new Map<WorkbenchProp, Vector3>();
  const keyIds = [...Object.values(selectorKeys), confirmKey, functionKey,
    ...[...bindings.keys()].filter((id) => /^04_KEY_R\d\d_C\d\d$/.test(id))];
  if (keyIds.length !== 17) throw new Error("Expected 16 Selected Work console keys and one function key.");
  const keys = keyIds.map((id) => {
    const binding = bindings.get(id);
    if (!binding?.pressLocalBlender || !binding.suggestedTravelMeters || !binding.object.parent) {
      throw new Error(`Missing press binding: ${id}`);
    }
    const { object, suggestedTravelMeters: travel } = binding;
    const parent = object.parent!;
    const [x, y, z] = binding.pressLocalBlender;
    const axis = new Vector3(x, z, -y).transformDirection(object.matrixWorld).multiplyScalar(travel);
    // Convert the world-space travel back to the parent's units, including any GLB scale.
    const inverse = new Matrix4().copy(parent.matrixWorld).invert();
    axis.applyMatrix4(inverse).sub(new Vector3().applyMatrix4(inverse));
    if (!addTarget(object, { key: id })) throw new Error(`Missing key cap: ${id}`);
    return { id, object, axis, rest: object.position.clone() };
  });
  for (const prop of workbenchProps) {
    const [name, batches] = propNodes[prop];
    const root = index.names.get(name);
    const pieces = [...index.names].filter(([node]) => batches.test(node));
    if (!root || !pieces.length) throw new Error(`Missing Selected Work prop pieces: ${prop}`);
    const target = { prop };
    addTarget(root, target);
    const bounds = new Box3().setFromObject(root);
    for (const [, piece] of pieces) {
      addTarget(piece, target);
      bounds.expandByObject(piece);
    }
    const anchor = bounds.getCenter(new Vector3());
    anchor.y = bounds.max.y;
    propAnchors.set(prop, anchor);
  }
  return { keys, targets, propAnchors };

  function addTarget(root: Object3D, target: Target) {
    let count = 0;
    root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      targets.set(object, target);
      count++;
    });
    return count;
  }
}

export function createProjectConsole(
  world: HTMLElement, camera: PerspectiveCamera, roots: Object3D[],
  { keys, targets, propAnchors }: ReturnType<typeof bindProjectConsole>,
  enabled: () => boolean, onSelect: (slot: ProjectSlot) => void, onConfirm: () => void,
  onDialogue: (prop?: WorkbenchProp) => void,
) {
  const hit = createWorldHit(world, camera, roots, targets);
  const actionableKeys = new Set<string>([...Object.values(selectorKeys), confirmKey]);
  const keyCaps = new Map<string, Mesh>();
  for (const [object, target] of targets) {
    if ("key" in target && actionableKeys.has(target.key) && object instanceof Mesh && isConsoleCap(object)) {
      keyCaps.set(target.key, object);
    }
  }
  const capFocus = createConsoleCapFocus();
  const animations = new Map<string, { depth: number; remaining: number; held: boolean }>();
  let focusedKey: Mesh | undefined;
  let hovered: Target | undefined;
  let started: Target | undefined;
  let tracking = false;

  function depress(key: string, held: boolean) {
    animations.set(key, { depth: animations.get(key)?.depth ?? 0, remaining: 0.14, held });
  }

  function activate(key: string) {
    onDialogue();
    if (key === selectorKeys.B) onSelect("B");
    else if (key === selectorKeys.A) onSelect("A");
    else if (key === confirmKey) onConfirm();
  }

  function press(key: string) {
    if (!enabled()) return;
    depress(key, false);
    activate(key);
  }

  function viewportPosition(worldPoint: Vector3) {
    const point = worldPoint.project(camera);
    if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) return;
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
  }

  return {
    enabled,
    select: (slot: ProjectSlot) => press(selectorKeys[slot]),
    confirm: () => press(confirmKey),
    cursor: (): CursorTarget => enabled() && hovered ? "object" : null,
    dialoguePosition(prop: WorkbenchProp) {
      const point = propAnchors.get(prop);
      if (point) return viewportPosition(point.clone());
    },
    focusKey(control?: ProjectSlot | "confirm") {
      focusedKey = control ? keyCaps.get(control === "confirm" ? confirmKey : selectorKeys[control]) : undefined;
    },
    down(event: PointerEvent) {
      tracking = enabled();
      started = tracking ? hit(event)?.target : undefined;
      if (started && "key" in started) depress(started.key, true);
    },
    move(event: PointerEvent) { hovered = enabled() ? hit(event)?.target : undefined; },
    leave() { hovered = undefined; },
    cancel() {
      if (started && "key" in started) {
        const animation = animations.get(started.key);
        if (animation) {
          animation.held = false;
          animation.remaining = 0;
        }
      }
      tracking = false;
      started = hovered = undefined;
    },
    up(event: PointerEvent) {
      const active = tracking && enabled();
      const target = started;
      tracking = false;
      started = undefined;
      if (target && "key" in target) {
        const animation = animations.get(target.key);
        if (animation) animation.held = false;
        // Rail input already checks tap slop. Use the original hit because the cap has moved.
        if (active) activate(target.key);
        return;
      }
      if (!active) return;
      hovered = hit(event)?.target;
      if (target === hovered) onDialogue(target?.prop);
    },
    step(seconds: number, reduced: boolean) {
      capFocus.show(enabled() ? focusedKey : undefined);
      for (const { id, object, rest, axis } of keys) {
        const animation = animations.get(id);
        if (!animation) continue;
        const pressTime = animation.held ? seconds : Math.min(seconds, animation.remaining);
        animation.remaining = Math.max(0, animation.remaining - seconds);
        const releaseTime = seconds - pressTime;
        const pressed = pressTime > 0 || animation.held;
        const depth = reduced ? Number(pressed && releaseTime === 0)
          : Math.max(0, Math.min(1, animation.depth + pressTime / 0.045) - releaseTime / 0.12);
        animation.depth = depth;
        object.position.copy(rest).addScaledVector(axis, depth);
        if (!animation.held && animation.remaining === 0 && depth === 0) animations.delete(id);
      }
    },
    dispose() {
      capFocus.dispose();
      for (const { object, rest } of keys) object.position.copy(rest);
    },
  };
}

export type ProjectConsole = ReturnType<typeof createProjectConsole>;
