import { useLayoutEffect, useRef } from "react";
import type { PortfolioSession } from "../session";
import { philosophyStatementOpacity } from "./philosophy/presentation";
import "./philosophy-section.css";

export default function PhilosophySection({ session, title, html, visible }: {
  session: PortfolioSession;
  title: string;
  html: string;
  visible: boolean;
}) {
  const statement = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = statement.current;
    if (!element) return;
    let previousOpacity = -1;
    function sync(progress: number) {
      const opacity = philosophyStatementOpacity(progress);
      if (opacity === previousOpacity) return;
      previousOpacity = opacity;
      element?.style.setProperty("--philosophy-rail-opacity", String(opacity));
    }
    sync(session.rail.progress);
    session.syncPhilosophyPresentation = sync;
    return () => { session.syncPhilosophyPresentation = undefined; };
  }, [session]);

  return (
    <section ref={statement} className="philosophy-statement" aria-label={title}
      data-covered={!visible} aria-hidden={!visible} dangerouslySetInnerHTML={{ __html: html }} />
  );
}
