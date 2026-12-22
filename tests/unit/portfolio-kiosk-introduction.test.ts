import { expect, it, vi } from "vitest";
import type { KioskCopy } from "../../src/features/portfolio/portfolio-copy";
import { createKioskIntroduction } from "../../src/features/portfolio/sections/kiosk/kiosk-introduction";

const copy: KioskCopy = {
  greeting: "Hi",
  introductions: ["Go!", "Up!", "In!"],
};

it("types the greeting once and keeps it visible as the bodies type, erase, and loop", () => {
  const playback = createKioskIntroduction(copy);
  const listener = vi.fn();
  const unsubscribe = playback.subscribe(listener);

  playback.advance(80, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "H", introduction: "", cursor: true });
  playback.advance(1, false);
  expect(listener).toHaveBeenCalledTimes(1);
  playback.advance(439, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "G", cursor: false });
  playback.advance(100, false);
  expect(playback.getSnapshot().introduction).toBe("Go!");
  playback.advance(400, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "Go!", cursor: true });
  playback.advance(4385, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "Go" });
  playback.advance(55, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "" });
  const updates = listener.mock.calls.length;
  unsubscribe();
  playback.advance(400, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "U", fullIntroduction: "Up!" });
  playback.advance(5327, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "I", fullIntroduction: "In!" });
  playback.advance(5327, false);
  expect(playback.getSnapshot()).toMatchObject({ greeting: "Hi", introduction: "G", fullIntroduction: "Go!" });
  expect(listener).toHaveBeenCalledTimes(updates);
});

it("cycles through all three versions and loops with full text and a steady cursor in reduced motion", () => {
  const playback = createKioskIntroduction(copy);
  const read = (elapsed: number, introduction: string) => {
    playback.advance(elapsed, true);
    expect(playback.getSnapshot()).toEqual({
      greeting: copy.greeting, introduction, fullIntroduction: introduction, cursor: true,
    });
  };

  read(0, "Go!");
  read(550, "Go!");
  read(5300, "Up!");
  read(5327, "In!");
  read(5327, "Go!");
});
