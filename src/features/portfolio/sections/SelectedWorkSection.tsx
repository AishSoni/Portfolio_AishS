import { useEffect, useLayoutEffect, useRef } from "react";
import { useStore } from "zustand";
import type { PortfolioSession } from "../session";
import Dialogue from "../ui/Dialogue";
import { projectSlots, type ProjectSlot, type SelectedWorkCopy } from "./selected-work/content";
import "./selected-work/selected-work.css";

export default function SelectedWorkSection({ session, copy, active }: {
  session: PortfolioSession; copy: SelectedWorkCopy; active: boolean;
}) {
  const selection = useStore(session.store, (state) => state.selection);
  const workbenchDialogue = useStore(session.store, (state) => state.workbenchDialogue);
  const projectRequest = useStore(session.store, (state) => state.projectRequest);
  const confirm = useRef<HTMLButtonElement>(null);
  const dialogue = useRef<HTMLDivElement>(null);
  const dialogueCard = useRef<HTMLDivElement>(null);
  const project = Object.values(copy.slots).find(({ id }) => id === selection);

  useEffect(() => {
    session.focusWorkbenchConfirm = () => confirm.current?.focus({ preventScroll: true });
    return () => { session.focusWorkbenchConfirm = undefined; };
  }, [session]);

  useLayoutEffect(() => {
    if (!active || !workbenchDialogue || !dialogue.current) return;
    const prop = workbenchDialogue;
    const layer = dialogue.current;
    function position() {
      const point = session.selectedWorkConsole?.dialoguePosition(prop);
      layer.hidden = !point;
      if (!point) return;
      layer.style.setProperty("--workbench-x", `${(point.x * 100).toFixed(3)}%`);
      layer.style.setProperty("--workbench-y", `${(point.y * 100).toFixed(3)}%`);
    }
    position();
    session.positionWorkbenchDialogue = position;
    return () => { session.positionWorkbenchDialogue = undefined; };
  }, [active, session, workbenchDialogue]);

  function focusKey(control: ProjectSlot | "confirm", button: HTMLButtonElement) {
    if (button.matches(":focus-visible")) session.selectedWorkConsole?.focusKey(control);
  }

  function blurKey() {
    session.selectedWorkConsole?.focusKey();
  }

  useEffect(() => {
    if (!active || !workbenchDialogue) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element &&
        (event.target.closest(".portfolio-world") || dialogueCard.current?.contains(event.target))) return;
      session.store.setState({ workbenchDialogue: null });
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [active, session, workbenchDialogue]);

  return (
    <section className="selected-work-station" aria-label={copy.title} hidden={!active}>
      {workbenchDialogue && <div ref={dialogue} className="selected-work-dialogue" data-prop={workbenchDialogue}>
        <div ref={dialogueCard} className="selected-work-dialogue-card">
          <Dialogue text={copy.dialogue[workbenchDialogue]} />
        </div>
      </div>}
      {projectSlots.map((slot) => (
        <button type="button" className="portfolio-visually-hidden" key={slot}
          aria-label={`Select ${copy.slots[slot].title}`} aria-pressed={selection === copy.slots[slot].id}
          onFocus={(event) => focusKey(slot, event.currentTarget)} onBlur={blurKey}
          onClick={() => session.selectedWorkConsole?.select(slot)} />
      ))}
      <button type="button" className="portfolio-visually-hidden" ref={confirm}
        aria-label="Confirm" aria-disabled={!project || projectRequest === "loading"}
        onFocus={(event) => focusKey("confirm", event.currentTarget)} onBlur={blurKey}
        onClick={() => session.selectedWorkConsole?.confirm()} />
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
