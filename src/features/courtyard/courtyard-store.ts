import { createStore } from "zustand/vanilla";
import type { StopId } from "./rail/rail";

export interface ReturnSnapshot {
  section: StopId;
  progress: number;
  selection: string | null;
}

export interface CourtyardView {
  kind: "resume" | "write-up" | "photos";
  title: string;
  contentId?: string;
}

export interface CourtyardState {
  status: "loading" | "ready" | "recovering" | "failed";
  message: string;
  section: StopId;
  contextVersion: number;
  bakedLighting: "off" | "loading" | "on" | "failed";
  loaderCleared: boolean;
  swipeReady: boolean;
  selection: string | null;
  view: CourtyardView | null;
  returnSnapshot: ReturnSnapshot | null;
  returning: boolean;
  resume: "desktop" | "mobile" | null;
  confirmation: "contact" | null;
}

export function createCourtyardStore() {
  return createStore<CourtyardState>(() => ({
    status: "loading",
    message: "Loading the Courtyard…",
    section: "kiosk",
    contextVersion: 0,
    bakedLighting: "off",
    loaderCleared: false,
    swipeReady: false,
    selection: null,
    view: null,
    returnSnapshot: null,
    returning: false,
    resume: null,
    confirmation: null,
  }));
}

export type CourtyardStore = ReturnType<typeof createCourtyardStore>;
