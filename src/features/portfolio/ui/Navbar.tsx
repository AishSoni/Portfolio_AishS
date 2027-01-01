import type { CSSProperties, Ref } from "react";
import { entryStops } from "../navigation/section-entry";
import type { StopId } from "../rail/rail";
import PortfolioMark from "./PortfolioMark";
import RolloverLabel from "./RolloverLabel";

const prominent = new Set<StopId>(["selected-work", "more-work", "contact"]);

function NavAction({ label, activate }: { label: string; activate: () => void }) {
  const letterGaps = Array.from(label).length - 1;
  return (
    <button type="button" aria-label={label} style={{ "--nav-rollover-gaps": letterGaps } as CSSProperties}
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        activate();
      }}>
      <RolloverLabel label={label} />
    </button>
  );
}

export default function Navbar({ section, homeHash, contact, resume, pending = false, markRef, workbench }: {
  section: StopId;
  homeHash: string;
  contact: () => void;
  resume: () => void;
  pending?: boolean;
  markRef?: Ref<HTMLSpanElement>;
  workbench?: () => void;
}) {
  const index = entryStops.findIndex((stop) => stop === section);
  return (
    <nav className={`portfolio-nav${workbench ? " portfolio-nav--editorial" : ""}`}
      aria-label="Portfolio" data-pending={pending ? "true" : undefined}
      aria-hidden={pending || undefined} inert={pending || undefined}>
      <a className="portfolio-nav-mark" href={`/${homeHash}`} aria-label="As, portfolio home" onClick={(event) => {
        if (window.location.pathname === "/" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
        }
      }}>
        <PortfolioMark glyphRef={markRef} />
      </a>
      {workbench && <button className="portfolio-nav-workbench" type="button" onClick={workbench}>
        <span aria-hidden="true">←</span> Workbench
      </button>}
      <div className="portfolio-nav-actions" data-prominent={prominent.has(section)}>
        <NavAction label="Contact" activate={contact} />
        <NavAction label="Résumé" activate={resume} />
      </div>
      {index >= 0 && <span className="portfolio-nav-number" aria-label={`Section ${index + 1}`}>
        {String(index + 1).padStart(2, "0")}
      </span>}
    </nav>
  );
}
