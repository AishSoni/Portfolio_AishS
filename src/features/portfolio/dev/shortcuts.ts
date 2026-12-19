import { stopIds } from "../rail/rail-constants";
import type { PortfolioSession } from "../session";

export function connectDevShortcuts(session: PortfolioSession) {
  function shortcut(event: KeyboardEvent) {
    if (event.defaultPrevented || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
        document.hidden || !session.acceptsWorldInput) return;
    const focus = document.activeElement;
    if (focus instanceof HTMLElement &&
        (focus.isContentEditable ||
          focus.closest("input, textarea, select, [data-portfolio-dashboard], [data-portfolio-camera-controls]"))) return;
    if (/^[0-7]$/.test(event.key)) {
      session.rail.seek(session.rail.stopProgress(stopIds[Number(event.key)]));
      event.preventDefault();
    } else if (event.key.toLowerCase() === "q" && !event.repeat && session.replayLoader?.()) {
      event.preventDefault();
    }
  }
  window.addEventListener("keydown", shortcut);
  return () => window.removeEventListener("keydown", shortcut);
}
