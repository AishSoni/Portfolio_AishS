import { type PerspectiveCamera } from "three";
import type { PortfolioSession } from "../../session";
import type { ProjectEditorial, ProjectPreview } from "./content";
import type { ProjectCover } from "./project-cover";
import type { SurfacePresentation } from "../../transitions/surface-transition";

export function createProjectHandoff(
  session: PortfolioSession, camera: PerspectiveCamera, enabled: () => boolean, reducedMotion: () => boolean,
  present: (project: ProjectPreview, detail: ProjectEditorial) => { surface: SurfacePresentation; cover: ProjectCover },
) {
  let request: AbortController | undefined;

  function cancel() {
    request?.abort();
    request = undefined;
    if (session.store.getState().projectRequest !== "idle") session.store.setState({ projectRequest: "idle" });
  }

  async function confirm(project: ProjectPreview) {
    if (request || !enabled()) return;
    const origin = session.captureSurfaceOrigin(camera, () => session.focusWorkbenchConfirm?.());
    const pending = new AbortController();
    request = pending;
    session.store.setState({ projectRequest: "loading", workbenchDialogue: null });
    try {
      const response = await fetch(`/api/write-ups/${encodeURIComponent(project.id)}`, { signal: pending.signal });
      if (!response.ok) throw new Error("Project write-up unavailable.");
      const detail = await response.json() as ProjectEditorial;
      if (detail.id !== project.id || !detail.title || !detail.html) throw new Error("Invalid project write-up.");
      if (request !== pending || !enabled() || session.store.getState().selection !== project.id ||
        session.rail.progress !== origin.progress) return;
      const { surface, cover } = present(project, detail);
      const opened = session.beginSurfaceView({
        kind: "write-up", contentId: detail.id, title: detail.title,
        editorial: { html: detail.html, liveUrl: detail.liveUrl, cover },
      }, origin, surface, reducedMotion());
      if (!opened) throw new Error("Could not open project write-up.");
    } catch {
      if (request === pending && enabled()) session.store.setState({ projectRequest: "failed" });
    } finally {
      if (request === pending) {
        request = undefined;
        if (session.store.getState().projectRequest === "loading") session.store.setState({ projectRequest: "idle" });
      }
    }
  }

  return { confirm, cancel };
}
