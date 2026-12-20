import { Component, useEffect, useRef, useState, type ReactNode } from "react";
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
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              view();
            }} />}
        </div>
      </div>
      <footer className="portfolio-resume-footer">
        <p role="status">{printed ? "Here you go!" : started !== null
          ? <em>Printing<span aria-hidden="true">{".".repeat(reducedMotion ? 3 : dots)}</span></em>
          : "Click the printer to get a copy of my résumé!"}</p>
        {printed && <div className="portfolio-resume-actions">
          <button type="button" className="portfolio-menu-action" data-emphasis="primary" aria-label="View PDF"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              view();
            }}>
            <RolloverLabel label="View PDF" />
          </button>
          <a className="portfolio-menu-action" href={resumeDownload} download aria-label="Download PDF">
            <RolloverLabel label="Download PDF" />
          </a>
        </div>}
      </footer>
    </>
  );
}
