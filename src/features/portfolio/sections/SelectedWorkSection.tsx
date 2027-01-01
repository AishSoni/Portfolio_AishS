import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import type { PortfolioSession } from "../session";
import Dialogue from "../ui/Dialogue";
import { projectSlots, type SelectedWorkCopy } from "./selected-work/content";
import "./selected-work/selected-work.css";

export default function SelectedWorkSection({ session, copy, active }: {
  session: PortfolioSession; copy: SelectedWorkCopy; active: boolean;
}) {
  const selection = useStore(session.store, (state) => state.selection);
  const workbenchDialogue = useStore(session.store, (state) => state.workbenchDialogue);
  const projectRequest = useStore(session.store, (state) => state.projectRequest);
  const confirm = useRef<HTMLButtonElement>(null);
  const dialogue = useRef<HTMLDivElement>(null);
  const project = Object.values(copy.slots).find(({ id }) => id === selection);

  useEffect(() => {
    session.focusWorkbenchConfirm = () => confirm.current?.focus({ preventScroll: true });
    return () => { session.focusWorkbenchConfirm = undefined; };
  }, [session]);

  useEffect(() => {
    if (!active || !workbenchDialogue) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element &&
        (event.target.closest(".portfolio-world") || dialogue.current?.contains(event.target))) return;
      session.store.setState({ workbenchDialogue: null });
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [active, session, workbenchDialogue]);

  return (
    <section className="selected-work-station" aria-label={copy.title} hidden={!active}>
      {workbenchDialogue && <div ref={dialogue} className="selected-work-dialogue">
        <Dialogue text={copy.dialogue[workbenchDialogue]} />
      </div>}
      <div className="selected-work-controls" role="group" aria-label="Workbench console">
        {projectSlots.map((slot) => (
          <button type="button" key={slot} aria-pressed={selection === copy.slots[slot].id}
            onClick={() => session.selectedWorkConsole?.select(slot)}>{copy.slots[slot].title}</button>
        ))}
        <button type="button" ref={confirm}
          aria-disabled={!project || projectRequest === "loading"} onClick={() => session.selectedWorkConsole?.confirm()}>
          Confirm
        </button>
      </div>
      {(project?.liveUrl || projectRequest !== "idle") && (
        <div className="selected-work-actions">
          {project?.liveUrl && <a className="project-live-link" href={project.liveUrl}>Visit {project.title} ↗</a>}
          <p role="status">{projectRequest === "loading" ? "Opening the write-up…" :
            projectRequest === "failed" ? "The write-up is unavailable. Confirm to retry." : ""}</p>
        </div>
      )}
    </section>
  );
}
