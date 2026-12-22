// @vitest-environment jsdom

import { BufferGeometry, Float32BufferAttribute, Mesh, Vector2, Vector3 } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  kioskBootSeenInSession, kioskBootSettled, kioskBootState, markKioskBootSeenInSession,
} from "../../src/features/portfolio/rendering/kiosk-boot";
import {
  attachFoliageSway, createWorldFx, isFoliageMaterial, measureScreenFrame, worldFxDefaults,
} from "../../src/features/portfolio/scene/world-fx";

describe("kiosk boot timeline", () => {
  it("runs line, flash, phosphor, static, LEDs, then text in order", () => {
    expect(kioskBootState(0)).toMatchObject({ active: true, line: 0, reveal: 0, text: 0, flash: 0 });
    const line = kioskBootState(0.3);
    expect(line.line).toBeGreaterThan(0.2);
    expect(line.flash).toBe(0);
    const flash = kioskBootState(0.64);
    expect(flash.flash).toBeGreaterThan(0.5);
    expect(flash.phosphor).toBeGreaterThan(0);
    const resolve = kioskBootState(1.3);
    expect(resolve.reveal).toBeGreaterThan(0.2);
    expect(resolve.static).toBeGreaterThan(0.1);
    expect(resolve.leds.every((power) => power === 0)).toBe(true);
    const leds = kioskBootState(2.05);
    expect(leds.leds.every((power) => power > 0.8)).toBe(true);
    expect(leds.text).toBeGreaterThan(0);
    expect(leds.static).toBe(0);
    const end = kioskBootState(2.44);
    expect(end.active).toBe(false);
    expect(end.text).toBe(1);
    expect(end.reveal).toBe(1);
    expect(kioskBootSettled).toMatchObject({ active: false, reveal: 1, text: 1, glow: 0.74 });
  });

  it("skips flicker and static when motion is reduced", () => {
    let previous = 0;
    for (let t = 0; t <= 0.9; t += 0.05) {
      const state = kioskBootState(t, true);
      expect(state.flash).toBe(0);
      expect(state.static).toBe(0);
      expect(state.phosphor).toBe(0);
      expect(state.reveal).toBeGreaterThanOrEqual(previous - 0.0001);
      previous = state.reveal;
    }
    expect(kioskBootState(0.8, true).active).toBe(false);
    expect(kioskBootState(0.8, true).text).toBe(1);
  });
});

describe("kiosk boot session flag", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("plays once per browser session across reloads", () => {
    expect(kioskBootSeenInSession()).toBe(false);
    markKioskBootSeenInSession();
    expect(kioskBootSeenInSession()).toBe(true);
  });

  it("falls back to the in-memory flag when session storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    expect(kioskBootSeenInSession()).toBe(false);
    expect(() => markKioskBootSeenInSession()).not.toThrow();
  });
});

describe("world effects inputs", () => {
  it("measures an oriented finite screen frame from the screen mesh", () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([
      -2, -1, 0, 2, -1, 0, 2, 1, 0, -2, 1, 0,
    ], 3));
    geometry.setAttribute("normal", new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const screen = new Mesh(geometry);
    screen.position.set(1, 2, 3);
    const frame = measureScreenFrame(screen);
    expect(frame.center.toArray()).toEqual([1, 2, 3]);
    expect(frame.normal.toArray()).toEqual([0, 0, 1]);
    expect(frame.half.x).toBeCloseTo(2);
    expect(frame.half.y).toBeCloseTo(1);
  });

  it("assigns sway weights that rise toward leaf tips and skip non-foliage materials", () => {
    expect(isFoliageMaterial("IVY • Pergola foliage | opaque vertex palette")).toBe(true);
    expect(isFoliageMaterial("ivy green")).toBe(true);
    expect(isFoliageMaterial("Courtyard detail | vine stem")).toBe(false);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 0, 2, 0], 3));
    const mesh = new Mesh(geometry);
    mesh.name = "Sakura GLB / Blossom cards.002";
    attachFoliageSway(mesh);
    const sway = mesh.geometry.getAttribute("aFxSway");
    expect(sway.getX(0)).toBe(0);
    expect(sway.getX(1)).toBeGreaterThan(0.7);
    expect(sway.getX(1)).toBeLessThanOrEqual(1);
  });

  it("shares tuning across uniforms and refreshes spill color when spill changes", () => {
    const fx = createWorldFx();
    fx.setScreen({
      center: new Vector3(0, 0, 0), normal: new Vector3(0, 0, 1), right: new Vector3(1, 0, 0),
      up: new Vector3(0, 1, 0), half: new Vector2(1, 0.5),
    });
    fx.setScreenPower(0.74);
    const before = fx.uniforms.uFxScreenColor.value.r;
    fx.settings.screenSpill = worldFxDefaults.screenSpill * 2;
    fx.apply();
    expect(fx.uniforms.uFxScreenColor.value.r).toBeCloseTo(before * 2);
    expect(fx.uniforms.uFxDappleStrength.value).toBe(worldFxDefaults.dappleStrength);
  });
});
