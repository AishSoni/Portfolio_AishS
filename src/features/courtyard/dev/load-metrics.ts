import type { MainGroup } from "../loading/asset-groups";
import type { LoadEvent } from "../loading/load-coordinator";
import type { EntryStop } from "../navigation/section-entry";

export type TimedLoadEvent = LoadEvent & { at: number };

function allReached(...times: (number | undefined)[]) {
  return times.every((time) => time !== undefined) ? Math.max(...times as number[]) : null;
}

export function summarizeLoad(events: readonly TimedLoadEvent[], entry: EntryStop, required: readonly MainGroup[],
  directEntry = entry !== "kiosk") {
  const mark = (type: LoadEvent["type"]) => events.find((event) => event.type === type)?.at;
  const groupMark = (group: MainGroup, type: "prepared" | "ready" | "failed") =>
    events.find((event) => event.type === type && event.group === group)?.at;
  const portraitMark = (name: string) => events.find((event) =>
    event.type === "renderer-end" && event.group === "kiosk-portraits" && event.asset === name)?.at;
  const openingAssets = groupMark("world", "prepared");
  const worldReady = groupMark("world", "ready");
  const firstView = mark("first-view");
  const controls = mark("controls-enabled");
  const reveal = mark("revealed");
  const swipe = mark("swipe-ready");
  const loader = mark("loader-cleared");
  const natural = portraitMark("natural");
  const solarpunk = portraitMark("solarpunk");
  const groupResults = required.map((group) => {
    const history = events.filter((event) => "group" in event && event.group === group);
    const last = history.findLast((event) =>
      event.type === "requested" || event.type === "prepared" || event.type === "ready" || event.type === "failed");
    return {
      group,
      requested: history.find((event) => event.type === "requested")?.at ?? null,
      prepared: groupMark(group, "prepared") ?? null,
      status: last?.type ?? "pending",
      ready: last?.type === "ready" ? last.at : null,
    };
  });
  return {
    openingAssets: openingAssets ?? null, worldReady: worldReady ?? null, firstView: firstView ?? null,
    controls: controls ?? null, reveal: reveal ?? null, swipe: swipe ?? null, loader: loader ?? null,
    natural: natural ?? null, solarpunk: solarpunk ?? null,
    hero: !directEntry ? allReached(worldReady, firstView, controls, natural, solarpunk,
      groupResults.find(({ group }) => group === "kiosk-portraits")?.ready ?? undefined, swipe, loader, reveal) : null,
    direct: directEntry ? allReached(worldReady, firstView, controls, reveal) : null,
    requiredAssetsReady: allReached(...groupResults.map(({ ready }) => ready ?? undefined)),
    pending: groupResults.filter(({ ready }) => ready === null).map(({ group }) => group),
    groups: groupResults,
  };
}

export function sanitizeResource(value: string, base: string) {
  const url = new URL(value, base);
  return url.protocol === "http:" || url.protocol === "https:" ? `${url.origin}${url.pathname}` : null;
}

export function collectLoadTiming(events: readonly TimedLoadEvent[], resources: readonly PerformanceResourceTiming[],
  base: string, navigation?: PerformanceNavigationTiming) {
  const requestGroups = new Map<string, Set<MainGroup>>();
  for (const event of events) {
    if (event.type !== "request") continue;
    // Match on the real URL before stripping query parameters for export.
    const url = new URL(event.url, base).href;
    const groups = requestGroups.get(url) ?? new Set<MainGroup>();
    groups.add(event.group);
    requestGroups.set(url, groups);
  }
  return [...(navigation ? [navigation] : []), ...resources].flatMap((entry) => {
    const url = sanitizeResource(entry.name, base);
    if (!url) return [];
    const sameOrigin = new URL(entry.name, base).origin === new URL(base).origin;
    const delivery = (entry as PerformanceResourceTiming & { deliveryType?: string }).deliveryType;
    const cacheReported = delivery === "cache" || (entry.transferSize === 0 && entry.encodedBodySize > 0);
    return [{
      url,
      kind: entry === navigation ? "document" : entry.initiatorType,
      groups: [...(requestGroups.get(entry.name) ?? [])],
      start: entry.startTime,
      requestStart: entry.requestStart > 0 ? entry.requestStart : null,
      firstByte: entry.responseStart > 0 ? entry.responseStart : null,
      end: entry.responseEnd > 0 ? entry.responseEnd : null,
      transferBytes: entry.transferSize > 0 || cacheReported || sameOrigin ? entry.transferSize : null,
      encodedBytes: entry.encodedBodySize > 0 || sameOrigin ? entry.encodedBodySize : null,
      decodedBytes: entry.decodedBodySize > 0 || sameOrigin ? entry.decodedBodySize : null,
      transfer: cacheReported ? "cache" : entry.transferSize > 0 ? "network" : "unavailable",
      sanityLookupMs: entry.serverTiming?.find(({ name }) => name === "sanity")?.duration ?? null,
    }];
  }).sort((left, right) => left.start - right.start);
}
