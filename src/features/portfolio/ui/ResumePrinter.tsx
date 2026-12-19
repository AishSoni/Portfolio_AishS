import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import ResumePrinterModel, { printDurationMs } from "../scene/ResumePrinterModel";
import { resumeDownload } from "../resume-document";

class PrinterBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <div className="courtyard-printer-fallback" /> : this.props.children;
  }
}

export default function ResumePrinter({ view }: { view: () => void }) {
  const activated = useRef(false);
  const [started, setStarted] = useState<number | null>(null);
  const [printed, setPrinted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (started === null) return;
    const timeout = setTimeout(() => setPrinted(true), reducedMotion ? 0 : printDurationMs);
    return () => clearTimeout(timeout);
  }, [reducedMotion, started]);

  function print() {
    if (activated.current) return;
    activated.current = true;
    setReducedMotion(matchMedia("(prefers-reduced-motion: reduce)").matches);
    setStarted(performance.now());
  }

  return (
    <>
      <div className="courtyard-printer-area">
        <div className="courtyard-printer">
          <div className="courtyard-printer-model" aria-hidden="true">
            <PrinterBoundary><ResumePrinterModel started={started} reducedMotion={reducedMotion} /></PrinterBoundary>
          </div>
          <button type="button" className="courtyard-printer-trigger" aria-label="Print the résumé"
            aria-disabled={started !== null} onClick={print} />
        </div>
      </div>
      <footer className="courtyard-resume-footer">
        <p role="status">{printed ? "Your résumé is ready." : started !== null ? "Printing…" : "Activate the printer to get a copy."}</p>
        {printed && <div className="courtyard-resume-actions">
          <button type="button" onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            view();
          }}>View PDF</button>
          <a href={resumeDownload} download>Download PDF</a>
        </div>}
      </footer>
    </>
  );
}
