import { Component, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import ResumePrinterModel, { printDurationMs } from "../scene/ResumePrinterModel";
import { resumeDownload } from "../resume-document";
import { loadResumePreview, peekResumePreview } from "../resume-preview";
import RolloverLabel from "./RolloverLabel";

class PrinterBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <div className="portfolio-printer-fallback" /> : this.props.children;
  }
}

export default function ResumePrinter({ view }: { view: () => void }) {
  const activated = useRef(false);
  const [started, setStarted] = useState<number | null>(null);
  const [printed, setPrinted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [dots, setDots] = useState(0);
  const [paperCanvas, setPaperCanvas] = useState<HTMLCanvasElement | null>(() => peekResumePreview()?.[0]?.canvas ?? null);

  useEffect(() => {
    if (paperCanvas) return;
    let active = true;
    loadResumePreview().then(
      (pages) => { if (active) setPaperCanvas(pages[0]?.canvas ?? null); },
      () => {},
    );
    return () => { active = false; };
  }, [paperCanvas]);

  useEffect(() => {
    if (started === null) return;
    const timeout = setTimeout(() => setPrinted(true), reducedMotion ? 0 : printDurationMs);
    return () => clearTimeout(timeout);
  }, [reducedMotion, started]);

  useEffect(() => {
    if (started === null || printed || reducedMotion) return;
    const interval = setInterval(() => setDots((count) => (count + 1) % 4), 400);
    return () => clearInterval(interval);
  }, [printed, reducedMotion, started]);

  function print() {
    if (activated.current) return;
    activated.current = true;
    setReducedMotion(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setDots(0);
    setStarted(performance.now());
  }

  function viewPdf(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.focus({ preventScroll: true });
    view();
  }

  return (
    <>
      <div className="portfolio-printer-area">
        <div className="portfolio-printer">
          <div className="portfolio-printer-model" aria-hidden="true">
            <PrinterBoundary><ResumePrinterModel started={started} reducedMotion={reducedMotion} paperCanvas={paperCanvas} /></PrinterBoundary>
          </div>
          <button type="button" className="portfolio-printer-trigger" aria-label="Print the résumé"
            aria-disabled={started !== null} onClick={print} />
          {printed && <button type="button" className="portfolio-printer-paper" aria-label="View résumé PDF"
            onClick={viewPdf} />}
        </div>
      </div>
      <footer className="portfolio-resume-footer">
        <p role="status" data-printed={printed || undefined}>{printed ? "Here you go!" : started !== null
          ? <em>Printing<span aria-hidden="true">{".".repeat(reducedMotion ? 3 : dots)}</span></em>
          : "Click the printer to get a copy of my résumé!"}</p>
        {printed && <div className="portfolio-slanted-actions portfolio-resume-actions">
          <button type="button" className="portfolio-menu-action" data-emphasis="primary" aria-label="View PDF"
            onClick={viewPdf}>
            <svg className="portfolio-menu-action-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M1 8s2.5-4 7-4 7 4 7 4-2.5 4-7 4-7-4-7-4Z" />
              <circle cx="8" cy="8" r="1.5" />
            </svg>
            <RolloverLabel label="View PDF" />
            <span aria-hidden="true">↗</span>
          </button>
          <a className="portfolio-menu-action" href={resumeDownload} download aria-label="Download PDF">
            <svg className="portfolio-menu-action-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="M8 2v8m-3-3 3 3 3-3M3 11v3h10v-3" />
            </svg>
            <RolloverLabel label="Download PDF" />
          </a>
        </div>}
      </footer>
    </>
  );
}
