import { Matrix4, Mesh, Vector3, type Object3D, type PerspectiveCamera } from "three";
import type { PortfolioAssets } from "../../scene/load-scene";
import { createWorldHit } from "../../scene/world-hit";
import type { CursorTarget } from "../../ui/WorldCursor";
import { workbenchProps, type ProjectSlot, type WorkbenchProp } from "./content";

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
    for (const [, piece] of pieces) addTarget(piece, target);
  }
  return { keys, targets };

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
  { keys, targets }: ReturnType<typeof bindProjectConsole>,
  enabled: () => boolean, onSelect: (slot: ProjectSlot) => void, onConfirm: () => void,
  onDialogue: (prop?: WorkbenchProp) => void,
) {
  const hit = createWorldHit(world, camera, roots, targets);
  const animations = new Map<string, number>();
  let hovered: Target | undefined;
  let started: Target | undefined;
  let tracking = false;

  function press(key: string) {
    if (!enabled()) return;
    animations.set(key, 0);
    onDialogue();
    if (key === selectorKeys.B) onSelect("B");
    else if (key === selectorKeys.A) onSelect("A");
    else if (key === confirmKey) onConfirm();
  }

  return {
    enabled,
    select: (slot: ProjectSlot) => press(selectorKeys[slot]),
    confirm: () => press(confirmKey),
    cursor: (): CursorTarget => enabled() && hovered ? "object" : null,
    down(event: PointerEvent) {
      tracking = enabled();
      started = tracking ? hit(event)?.target : undefined;
    },
    move(event: PointerEvent) { hovered = enabled() ? hit(event)?.target : undefined; },
    leave() { hovered = undefined; },
    cancel() {
      tracking = false;
      started = hovered = undefined;
    },
    up(event: PointerEvent) {
      const active = tracking && enabled();
      tracking = false;
      if (!active) return;
      hovered = hit(event)?.target;
      if (started !== hovered) return;
      if (hovered && "key" in hovered) press(hovered.key);
      else onDialogue(hovered?.prop);
    },
    step(seconds: number, reduced: boolean) {
      for (const { id, object, rest, axis } of keys) {
        const age = animations.get(id);
        if (age === undefined) continue;
        const next = age + seconds;
        const depth = reduced ? Number(next < 0.09) : Math.max(0, Math.min(1, next / 0.036, (0.16 - next) / 0.075));
        object.position.copy(rest).addScaledVector(axis, depth);
        if (next >= 0.16) animations.delete(id);
      }
    },
    dispose() {
      for (const { object, rest } of keys) object.position.copy(rest);
    },
  };
}

export type ProjectConsole = ReturnType<typeof createProjectConsole>;
