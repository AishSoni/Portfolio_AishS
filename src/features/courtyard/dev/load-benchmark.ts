import { defaultLoadingStrategy, loadingStrategies, type LoadingStrategy } from "../loading/loading-presets";
import type { CourtyardLoading } from "../loading/courtyard-loading";
import type { LoadEvent } from "../loading/load-coordinator";
import { entryStops, type EntryStop } from "../navigation/section-entry";
import type { CameraPreset } from "../camera-presets";
import type { PresetName, RenderSettings } from "../render-presets";
import type { CourtyardSession } from "../session";
import { collectLoadTiming, sanitizeResource, summarizeLoad, type TimedLoadEvent } from "./load-metrics";
import { benchmarkMaxSpeed } from "./performance-constants";

const strategyKey = "courtyard-loading-strategy";
const nextRunKey = "courtyard-next-load-run";

export type LoadRunMode = "entry" | "journey";
export type LoadConditions = {
  cache: "unverified" | "disabled" | "warm";
  network: "unverified" | "unthrottled-home" | "fast-4g" | "other";
};
export type LoadRunOptions = {
  mode: LoadRunMode;
  destination: EntryStop;
  strategy: LoadingStrategy;
  conditions: LoadConditions;
  preset: PresetName;
  settings: RenderSettings;
  cameraPreset: PresetName;
  camera: CameraPreset;
};
type ArmedRun = LoadRunOptions & { id: string };
type RunStatus = "observing" | "capturing" | "pending" | "complete" | "interrupted" | "failed";

export function selectedLoadingStrategy(): LoadingStrategy {
  let value: string | null = null;
  try { value = sessionStorage.getItem(strategyKey); } catch { /* Session storage may be blocked. */ }
  return loadingStrategies.find((strategy) => strategy === value) ?? defaultLoadingStrategy;
}

export function saveLoadingStrategy(strategy: LoadingStrategy) {
  sessionStorage.setItem(strategyKey, strategy);
}

export function armLoadBenchmark(options: LoadRunOptions) {
  saveLoadingStrategy(options.strategy);
  const run: ArmedRun = { ...options, id: crypto.randomUUID() };
  sessionStorage.setItem(nextRunKey, JSON.stringify(run));
  const destination = options.destination === "kiosk" ? "/" : `/#${options.destination}`;
  // A plain navigation to a different fragment would retain the current document.
  history.replaceState(history.state, "", destination);
  location.reload();
}

export function takeLoadBenchmark(destination: EntryStop): ArmedRun | undefined {
  try {
    const value = sessionStorage.getItem(nextRunKey);
    if (!value) return;
    sessionStorage.removeItem(nextRunKey);
    const run = JSON.parse(value) as ArmedRun;
    if (run.destination === destination && entryStops.includes(run.destination) && loadingStrategies.includes(run.strategy)
      && (run.mode === "entry" || run.mode === "journey") && typeof run.id === "string") return run;
  } catch { /* No armed run. */ }
}

export function createLoadCapture(loading: CourtyardLoading, store: CourtyardSession["store"], config: {
  start: number;
  preset: PresetName;
  settings: RenderSettings;
  cameraPreset: PresetName;
  camera: CameraPreset;
  fixtures: boolean;
  run?: ArmedRun;
}) {
  const { run } = config;
  const listeners = new Set<() => void>();
  const events: TimedLoadEvent[] = [];
  const resources = new Map<string, PerformanceResourceTiming>();
  const base = location.href;
  const viewport = { width: window.innerWidth, height: window.innerHeight, dpr: devicePixelRatio };
  const device = { userAgent: navigator.userAgent, viewport };
  const itinerary: EntryStop[] = loading.destination === "contact" ? [] :
    loading.destination === "kiosk" ? ["crossroads"] : ["kiosk", "crossroads"];
  const visits: { stop: EntryStop; position: number; at: number }[] = [];
  let travelSpeed: number | null = null;
  let session: CourtyardSession | undefined;
  let lastPosition: number | undefined;
  let leg = 0;
  let travelStarted = false;
  let status: RunStatus = run ? "capturing" : "observing";
  let reason: string | undefined;
  let version = 0;

  function publish() {
    version++;
    for (const listener of listeners) listener();
  }

  function addResources(entries: readonly PerformanceEntry[]) {
    for (const item of entries) {
      const entry = item as PerformanceResourceTiming;
      resources.set(`${entry.name}:${entry.startTime}:${entry.duration}:${entry.initiatorType}`, entry);
    }
    publish();
  }

  performance.setResourceTimingBufferSize?.(1500);
  addResources(performance.getEntriesByType("resource"));
  const observer = typeof PerformanceObserver === "undefined" ? undefined : new PerformanceObserver((list) =>
    addResources(list.getEntries()));
  if (observer && PerformanceObserver.supportedEntryTypes?.includes("resource")) {
    observer.observe({ type: "resource", buffered: true });
  }

  function stopTravel() {
    if (!travelStarted || !session) return;
    session.rail.clearInput();
    session.releaseHold();
    session.benchmarking = false;
    travelStarted = false;
  }

  function finish(next: RunStatus, message?: string) {
    status = next;
    reason = message;
    stopTravel();
    publish();
  }

  function armedAndRecording() {
    return status === "capturing";
  }

  function interrupt(message: string) {
    if (armedAndRecording()) finish("interrupted", message);
  }

  function fail(message: string) {
    if (armedAndRecording()) finish("failed", message);
  }

  function visibility() {
    if (document.hidden) interrupt("The tab was hidden.");
  }

  function resize() {
    if (viewport.width !== window.innerWidth || viewport.height !== window.innerHeight || viewport.dpr !== devicePixelRatio) {
      interrupt("The viewport or device pixel ratio changed.");
    }
  }

  function updateEntryStatus() {
    if (run?.mode !== "entry" || (status !== "capturing" && status !== "pending")) return;
    const summary = summarizeLoad(events, loading.destination, loading.groups.required);
    if (summary.hero !== null || summary.direct !== null) finish("complete");
    else if (summary.reveal !== null) finish("pending", "First usable hero needs the real kiosk swipe and initials loader.");
  }

  function record(event: LoadEvent) {
    events.push({ ...event, at: performance.now() });
    if (event.type === "failed" && (run?.mode === "journey" || loading.groups.entry.includes(event.group))) {
      fail(`Required group failed: ${event.group}.`);
    }
    if (event.type === "revealed" || event.type === "swipe-ready" || event.type === "loader-cleared") updateEntryStatus();
    publish();
  }
  loading.onEvent = record;
  const unsubscribe = store.subscribe((value) => {
    if (value.status === "failed") fail(value.message);
  });
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("resize", resize);
  visibility();

  function driveToNextStop() {
    if (!session) return;
    const stop = itinerary[leg];
    if (stop) session.rail.driveTo(session.rail.stopProgress(stop));
  }

  function frame() {
    if (!session || !armedAndRecording() || run?.mode !== "journey") return;
    if (!travelStarted) {
      if (!events.some(({ type }) => type === "revealed")) return;
      const appearance = summarizeLoad(events, loading.destination, loading.groups.required);
      if (appearance.hero === null && appearance.direct === null &&
        (appearance.swipe !== null || appearance.loader !== null)) return;
      travelStarted = true;
      session.benchmarking = true;
      travelSpeed = Math.min(session.camera.speed, benchmarkMaxSpeed);
      lastPosition = session.rail.progress;
      visits.push({ stop: loading.destination, position: lastPosition, at: performance.now() });
      driveToNextStop();
      publish();
    }
    lastPosition = session.rail.progress;
    const stop = itinerary[leg];
    if (stop && lastPosition === session.rail.stopProgress(stop)) {
      visits.push({ stop, position: lastPosition, at: performance.now() });
      leg++;
      driveToNextStop();
      publish();
    }
    if (leg === itinerary.length &&
      loading.groups.required.every((group) => loading.status(group) === "ready")) {
      finish("pending", "The Contact approach is not implemented (Spec 10).");
    }
  }

  return {
    cameraPreset: config.cameraPreset,
    getVersion: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    attach(value: CourtyardSession) {
      session = value;
      value.loadCapture = { frame, interrupt, fail };
    },
    armedAndRecording,
    interrupt,
    dispose() {
      stopTravel();
      unsubscribe();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("resize", resize);
      if (loading.onEvent === record) loading.onEvent = undefined;
    },
    report() {
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const waterfall = collectLoadTiming(events, [...resources.values()], base, navigation);
      return {
        id: run?.id ?? null,
        mode: run?.mode ?? "observation",
        status, reason: reason ?? null,
        destination: loading.destination,
        strategy: loading.strategy,
        conditions: run?.conditions ?? { cache: "unverified", network: "unverified" },
        device,
        preset: config.preset,
        graphics: config.settings,
        cameraPreset: config.cameraPreset,
        camera: config.camera,
        portraits: config.fixtures ? "dev fixtures" : "published Sanity",
        clientRuntime: config.start,
        milestones: summarizeLoad(events, loading.destination, loading.groups.required),
        fullMainJourney: null,
        fullJourneyPending: ["Contact approach (Spec 10)"],
        travel: run?.mode === "journey" ? { itinerary: [loading.destination, ...itinerary],
          visits: [...visits], lastPosition: lastPosition ?? null, speed: travelSpeed } : null,
        events: events.map((event) => "url" in event ? { ...event, url: sanitizeResource(event.url, base) } : event),
        waterfall,
      };
    },
  };
}

export type LoadCapture = ReturnType<typeof createLoadCapture>;
