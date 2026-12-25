import { createStore } from "zustand/vanilla";
import type { StopId } from "./rail/rail";

export interface ReturnSnapshot {
  section: StopId;
  progress: number;
  selection: string | null;
}

export interface PortfolioView {
  kind: "resume" | "write-up" | "photos";
  title: string;
  contentId?: string;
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
  selection: string | null;
  view: PortfolioView | null;
  returnSnapshot: ReturnSnapshot | null;
  returning: boolean;
  resume: "desktop" | "mobile" | null;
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
    selection: null,
    view: null,
    returnSnapshot: null,
    returning: false,
    resume: null,
    confirmation: null,
  }));
}

export type PortfolioStore = ReturnType<typeof createPortfolioStore>;
