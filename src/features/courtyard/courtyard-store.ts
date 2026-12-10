import { createStore } from "zustand/vanilla";
import type { StopId } from "./rail/rail";

export interface CourtyardState {
  status: "loading" | "ready" | "recovering" | "failed";
  message: string;
  section: StopId;
  contextVersion: number;
}

export function createCourtyardStore() {
  return createStore<CourtyardState>(() => ({
    status: "loading",
    message: "Loading the Courtyard…",
    section: "kiosk",
    contextVersion: 0,
  }));
}

export type CourtyardStore = ReturnType<typeof createCourtyardStore>;
