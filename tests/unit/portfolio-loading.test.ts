import { afterEach, expect, it, vi } from "vitest";
import { collectLoadTiming, summarizeLoad, type TimedLoadEvent } from "../../src/features/portfolio/dev/load-metrics";
import { planMainGroups } from "../../src/features/portfolio/loading/asset-groups";
import { LoadCoordinator } from "../../src/features/portfolio/loading/load-coordinator";
import { loadPortraits } from "../../src/features/portfolio/loading/portraits";
import { entryStops, resolveSectionEntry } from "../../src/features/portfolio/navigation/section-entry";

afterEach(() => vi.unstubAllGlobals());

it("loads shared scenery and only the selected destination's interaction group before entry", () => {
  for (const strategy of ["staged", "eager"] as const) {
    for (const stop of entryStops) {
      expect(resolveSectionEntry(`#${stop}`)).toBe(stop);
      const groups = planMainGroups(stop, strategy, true);
      const selected = stop === "kiosk" ? ["kiosk-portraits"] :
        stop === "philosophy" || stop === "selected-work" ? [stop] : [];
      expect(groups.entry).toEqual(["world", "baked-lighting", ...selected]);
      expect(groups.background).toEqual(["kiosk-portraits", "philosophy", "selected-work"]
        .filter((group) => !selected.includes(group)));
      expect(groups.required).not.toContain("gallery");
    }
  }
  expect(resolveSectionEntry("#closing")).toBe("kiosk");
  expect(resolveSectionEntry("#unknown")).toBe("kiosk");
});

it("shares in-flight and successful asset work across groups and retries failures only", async () => {
  const loading = new LoadCoordinator();
  const readScene = vi.fn(async () => "scene metadata");
  const readBakedMap = vi.fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("Interrupted transfer")).mockResolvedValue("baked map");
  const scene = loading.asset("world", "/scene", readScene);
  expect(loading.asset("baked-lighting", "/scene", readScene)).toBe(scene);
  const loadBakedGroup = async () => ({
    scene: await loading.asset("baked-lighting", "/scene", readScene),
    map: await loading.asset("baked-lighting", "/map", readBakedMap),
  });
  const first = loading.run("baked-lighting", loadBakedGroup);
  expect(loading.run("baked-lighting", loadBakedGroup)).toBe(first);
  await expect(first).rejects.toThrow("Interrupted transfer");
  expect(loading.status("baked-lighting")).toBe("failed");
  await expect(loading.run("baked-lighting", loadBakedGroup)).resolves.toEqual({
    scene: "scene metadata", map: "baked map",
  });
  expect(loading.status("baked-lighting")).toBe("prepared");
  expect(readScene).toHaveBeenCalledTimes(1);
  expect(readBakedMap).toHaveBeenCalledTimes(2);
  loading.ready("baked-lighting");
  loading.invalidateRenderer();
  expect(loading.status("baked-lighting")).toBe("prepared");
});

it.each([
  { naturalHeight: 1834, accepted: true },
  { naturalHeight: 1720, accepted: false },
])("accepts resolution differences but rejects mismatched portrait framing: $naturalHeight", async ({
  naturalHeight, accepted,
}) => {
  vi.stubGlobal("fetch", async () => Response.json({ portraits: { natural: "/natural", solarpunk: "/solarpunk" } }));
  vi.stubGlobal("Image", class {
    width = 0;
    height = 0;
    onload?: () => void;

    set src(url: string) {
      this.width = url === "/natural" ? 1376 : 1086;
      this.height = url === "/natural" ? naturalHeight : 1448;
      this.onload?.();
    }

    async decode() {}
  });

  const portraits = loadPortraits(new LoadCoordinator(), false);
  if (accepted) {
    await expect(portraits).resolves.toMatchObject({
      natural: { image: { width: 1376, height: naturalHeight } },
      solarpunk: { image: { width: 1086, height: 1448 } },
    });
  } else {
    await expect(portraits).rejects.toThrow("same canvas aspect ratio");
  }
});

it("requires the actual swipe and loader signals and uses wall-clock marks for overlapping work", () => {
  const required = planMainGroups("kiosk", "staged", true).required;
  const events: TimedLoadEvent[] = [
    { type: "requested", group: "world", at: 0 },
    { type: "requested", group: "baked-lighting", at: 0 },
    { type: "requested", group: "kiosk-portraits", at: 0 },
    { type: "prepared", group: "world", at: 70 },
    { type: "ready", group: "baked-lighting", at: 95 },
    { type: "renderer-end", group: "kiosk-portraits", asset: "natural", at: 97 },
    { type: "renderer-end", group: "kiosk-portraits", asset: "solarpunk", at: 98 },
    { type: "ready", group: "kiosk-portraits", at: 98 },
    { type: "ready", group: "world", at: 100 },
    { type: "first-view", at: 100 },
    { type: "controls-enabled", at: 102 },
    { type: "revealed", at: 105 },
  ];
  expect(summarizeLoad(events, "kiosk", required)).toMatchObject({ hero: null, requiredAssetsReady: null });
  expect(summarizeLoad(events, "experience", required)).toMatchObject({ hero: null, direct: 105 });
  events.push({ type: "swipe-ready", at: 115 }, { type: "loader-cleared", at: 130 });
  expect(summarizeLoad(events, "kiosk", required)).toMatchObject({ hero: 130, pending: ["philosophy", "selected-work"] });
  events.push({ type: "ready", group: "philosophy", at: 155 });
  events.push({ type: "ready", group: "selected-work", at: 172 });
  expect(summarizeLoad(events, "kiosk", required)).toMatchObject({ hero: 130, requiredAssetsReady: 172, pending: [] });
});

it("attributes a shared transfer once and preserves unavailable cross-origin fields", () => {
  const base = "https://portfolio.example/";
  const events: TimedLoadEvent[] = [
    { type: "request", group: "world", url: "/shared", at: 1 },
    { type: "request", group: "baked-lighting", url: "/shared", at: 2 },
  ];
  const makeResource = (name: string, timing: Partial<PerformanceResourceTiming> = {}) => ({
    name, initiatorType: "fetch", startTime: 2, requestStart: 0, responseStart: 0, responseEnd: 10,
    transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, ...timing,
  } as PerformanceResourceTiming);
  const results = collectLoadTiming(events, [
    makeResource(`${base}shared`, { transferSize: 500, encodedBodySize: 200 }),
    makeResource("https://cdn.example/portrait.png?token=secret"),
  ], base);
  expect(results).toHaveLength(2);
  expect(results[0]).toMatchObject({ groups: ["world", "baked-lighting"], transferBytes: 500 });
  expect(results[1]).toMatchObject({
    url: "https://cdn.example/portrait.png", firstByte: null, transferBytes: null, transfer: "unavailable",
  });
});
