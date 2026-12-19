import { settledSectionHash } from "./section-entry";
import type { StopId } from "../rail/rail";

type ViewMode = "normal" | "photos";
type Step = { id: string; depth: number };
type View = Step & { start: number; onReturn: () => void };
const key = "portfolioJourney";
let nextId = 0;

/** History state describes steps only. View and pose data never survive a document reload. */
export class JourneyHistory {
  private views: View[] = [];
  private step?: Step;
  private traversing = false;
  private allowExit = false;
  private guarding = false;

  constructor(private readonly onHashChange?: (hash: string) => void) {
    // Leave old markers in place for popstate to identify after a reload.
    this.step = window.history.state?.[key];
    window.addEventListener("popstate", this.onPop);
    this.onHashChange?.(window.location.hash);
  }

  setExitGuard(enabled: boolean) {
    if (enabled === this.guarding) return;
    this.guarding = enabled;
    if (enabled) window.addEventListener("beforeunload", this.onExit);
    else window.removeEventListener("beforeunload", this.onExit);
  }

  /** Spec 10 calls this at the committed gallery handoff. */
  permitDocumentExit() {
    this.allowExit = true;
  }

  private onExit = (event: BeforeUnloadEvent) => {
    if (this.allowExit) return;
    event.preventDefault();
    event.returnValue = true;
  };

  settle(section: StopId) {
    const hash = settledSectionHash(section);
    if (hash === undefined || this.views.length || this.traversing || hash === window.location.hash) return;
    const url = new URL(window.location.href);
    url.hash = hash;
    window.history.replaceState(window.history.state, "", url);
    this.onHashChange?.(url.hash);
  }

  open(mode: ViewMode, onReturn: () => void) {
    if (this.traversing) return false;
    const id = `${performance.timeOrigin}:${++nextId}`;
    const start = (this.step?.depth ?? 0) + 1;
    let depth = start;
    const end = start + (mode === "photos" ? 1 : 0);
    while (depth <= end) {
      const step = { id, depth };
      window.history.pushState({ [key]: step }, "");
      this.step = step;
      depth++;
    }
    this.views.push({ id, start, depth: end, onReturn });
    return true;
  }

  /** Close also retires any remaining photo steps when the visitor scrolls out. */
  close() {
    const view = this.views.at(-1);
    if (!view || this.traversing || this.step?.id !== view.id) return;
    this.traversing = true;
    window.history.go(view.start - this.step.depth - 1);
  }

  private onPop = (event: PopStateEvent) => {
    this.onHashChange?.(window.location.hash);
    const previous = this.step;
    this.step = event.state?.[key];
    this.traversing = false;
    const index = this.step ? this.views.findIndex((view) => view.id === this.step?.id) : -1;
    const closed = this.views.splice(index + 1);
    for (const view of closed.reverse()) view.onReturn();
    // A refreshed or already closed view has no live content. Skip its remaining
    // markers when moving backward; going Forward never reconstructs the view.
    if (index === -1 && this.step && previous && this.step.depth < previous.depth) {
      this.traversing = true;
      window.history.go(-this.step.depth);
    }
  };

  dispose() {
    this.setExitGuard(false);
    window.removeEventListener("popstate", this.onPop);
  }
}
