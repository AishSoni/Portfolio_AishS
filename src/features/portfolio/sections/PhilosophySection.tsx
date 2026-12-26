import { useLayoutEffect, useRef } from "react";
import type { PortfolioSession } from "../session";
import { philosophyOpeningMs, samplePhilosophyCue } from "./philosophy/presentation";
import "./philosophy-section.css";

export default function PhilosophySection({ session, title, html, visible }: {
  session: PortfolioSession;
  title: string;
  html: string;
  visible: boolean;
}) {
  const statement = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!statement.current) return;
    const lines = [...statement.current.querySelectorAll("p")];
    const stop = session.rail.stopProgress("philosophy");
    let opening = 0;
    let previousProgress = -1;
    let previousOpening = -1;
    let active: HTMLParagraphElement | undefined;

    function sync(progress: number, elapsedMs: number) {
      opening = Math.min(1, opening + elapsedMs / philosophyOpeningMs);
      if (progress === previousProgress && opening === previousOpening) return;
      previousProgress = progress;
      previousOpening = opening;

      const cue = samplePhilosophyCue(progress, stop, opening);
      const line = cue === null ? undefined : lines[cue.index];
      if (line !== active) {
        active?.style.removeProperty("--cue-opacity");
        active = line;
      }
      if (cue === null || !line) return;
      line.style.setProperty("--cue-opacity", String(cue.opacity));
      line.style.setProperty("--cue-sweep", String(cue.sweep));
      line.style.setProperty("--cue-arc", String(cue.arc));
      line.style.setProperty("--cue-exit", String(cue.exit));
      line.style.setProperty("--cue-drift", String(cue.drift));
    }
    sync(session.rail.progress, 0);
    session.syncPhilosophyPresentation = sync;
    return () => {
      active?.style.removeProperty("--cue-opacity");
      session.syncPhilosophyPresentation = undefined;
    };
  }, [session, html]);

  return (
    <section ref={statement} className="philosophy-statement" aria-label={title}
      data-covered={!visible} aria-hidden={!visible} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
