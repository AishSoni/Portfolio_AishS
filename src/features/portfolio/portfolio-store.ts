import { createStore } from "zustand/vanilla";
import type { StopId } from "./rail/rail";
import type { WorkbenchProp } from "./sections/selected-work/content";
import type { ProjectCover } from "./sections/selected-work/project-cover";
import type { SurfaceTransition } from "./transitions/surface-transition";

export interface ReturnSnapshot {
  section: StopId;
  progress: number;
  selection: string | null;
}

export interface PortfolioView {
  kind: "resume" | "write-up" | "photos";
  title: string;
  contentId?: string;
  editorial?: { html: string; liveUrl?: string; cover: ProjectCover };
}

export interface PortfolioState {
  status: "loading" | "ready" | "recovering" | "failed";
  message: string;
  section: StopId;
  contextVersion: number;
  bakedLighting: "off" | "loading" | "on" | "failed";
  loaderCleared: boolean;
  swipeReady: boolean;
  kioskActive: boolean;
  kioskTextOnGlass: boolean;
  kioskScrollLocked: boolean;
  kioskVerticalHold: number;
  kioskSolarpunk: boolean;
  philosophyVisit: number | null;
  selectedWorkActive: boolean;
  workbenchDialogue: WorkbenchProp | null;
  projectRequest: "idle" | "loading" | "failed";
  selection: string | null;
  surfaceTransition: SurfaceTransition | null;
  view: PortfolioView | null;
  returnSnapshot: ReturnSnapshot | null;
  returning: boolean;
  resume: "desktop" | "mobile" | null;
  resumeDocument: boolean;
  confirmation: "contact" | null;
}

export function createPortfolioStore() {
  return createStore<PortfolioState>(() => ({
    status: "loading",
    message: "Loading the portfolio…",
    section: "kiosk",
    contextVersion: 0,
    bakedLighting: "off",
    loaderCleared: false,
    swipeReady: false,
    kioskActive: false,
    kioskTextOnGlass: false,
    kioskScrollLocked: false,
    kioskVerticalHold: 0.5,
    kioskSolarpunk: false,
    philosophyVisit: null,
    selectedWorkActive: false,
    workbenchDialogue: null,
    projectRequest: "idle",
    selection: null,
    surfaceTransition: null,
    view: null,
    returnSnapshot: null,
    returning: false,
    resume: null,
    resumeDocument: false,
    confirmation: null,
  }));
}

export type PortfolioStore = ReturnType<typeof createPortfolioStore>;
