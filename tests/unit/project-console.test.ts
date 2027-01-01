import { BoxGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { createProjectConsole } from "../../src/features/portfolio/sections/selected-work/project-console";

function setupConsole() {
  const id = "04_PROJECT_1_KEY";
  const material = new MeshStandardMaterial({ name: "04 Console Reference • key focus" });
  const object = new Mesh(new BoxGeometry(1, 1, 1), material);
  const rest = object.position.clone();
  const axis = new Vector3(0, -0.006, 0);
  const camera = new PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 3;
  camera.updateMatrixWorld();
  object.updateMatrixWorld();
  const world = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) } as HTMLElement;
  const pointer = { clientX: 50, clientY: 50 } as PointerEvent;
  const onSelect = vi.fn();
  const console = createProjectConsole(world, camera, [object], {
    keys: [{ id, object, rest, axis }],
    targets: new Map([[object, { key: id }]]),
    propAnchors: new Map(),
  }, () => true, onSelect, vi.fn(), vi.fn());
  return { console, object, pointer, onSelect };
}

describe("Selected Work console presses", () => {
  it("depresses through successive frames, holds until pointer release, and returns to rest", () => {
    const { console, object, pointer, onSelect } = setupConsole();
    console.down(pointer);
    console.step(0.016, false);
    const firstFrame = object.position.y;
    console.step(0.016, false);
    expect(object.position.y).toBeLessThan(firstFrame);
    for (let frame = 0; frame < 15; frame++) console.step(0.016, false);
    expect(object.position.y).toBe(-0.006);
    expect(onSelect).not.toHaveBeenCalled();

    console.up(pointer);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("B");
    console.step(0.016, false);
    expect(object.position.y).toBeGreaterThan(-0.006);
    expect(object.position.y).toBeLessThan(0);
    for (let frame = 0; frame < 8; frame++) console.step(0.016, false);
    expect(object.position.y).toBe(0);
  });

  it("returns a cancelled touch press without activating the key", () => {
    const { console, object, pointer, onSelect } = setupConsole();
    console.down(pointer);
    console.step(0.05, true);
    expect(object.position.y).toBe(-0.006);
    console.cancel();
    console.step(0.05, true);
    expect(object.position.y).toBe(0);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("tints only the focused cap and restores the current lighting material on blur", () => {
    const { console, object } = setupConsole();
    const live = object.material;
    const neighbor = new Mesh(object.geometry, live);
    const originalColor = live.color.clone();

    console.focusKey("B");
    console.step(0.016, false);
    expect(object.material).not.toBe(live);
    expect(object.material.emissiveIntensity).toBeGreaterThan(0);
    expect(neighbor.material).toBe(live);
    expect(live.color).toEqual(originalColor);

    const baked = live.clone();
    object.material = baked;
    console.step(0.016, false);
    expect(object.material).not.toBe(baked);
    console.focusKey();
    console.step(0.016, false);
    expect(object.material).toBe(baked);
  });
});
