import type { CSSProperties } from "react";
import { entryStops } from "../navigation/section-entry";
import type { StopId } from "../rail/rail";

const prominent = new Set<StopId>(["selected-work", "more-work", "contact"]);
const letterStaggerMs = 24;
const letterRollMs = 330;

function NavAction({ label, activate }: { label: string; activate: () => void }) {
  const letters = Array.from(label);
  const rollDuration = letterRollMs + (letters.length - 1) * letterStaggerMs;
  return (
    <button type="button" aria-label={label} style={{ "--nav-roll-duration": `${rollDuration}ms` } as CSSProperties}
      onClick={(event) => {
        event.currentTarget.focus({ preventScroll: true });
        activate();
      }}>
      <span className="portfolio-nav-label" aria-hidden="true">
        {letters.map((letter, index) => (
          <span key={index} data-letter={letter}
            style={{ "--nav-letter-delay": `${index * letterStaggerMs}ms` } as CSSProperties}>{letter}</span>
        ))}
      </span>
    </button>
  );
}

export default function Navbar({ section, homeHash, contact, resume }: {
  section: StopId;
  homeHash: string;
  contact: () => void;
  resume: () => void;
}) {
  const index = entryStops.findIndex((stop) => stop === section);
  return (
    <nav className="portfolio-nav" aria-label="Portfolio">
      <a className="portfolio-nav-mark" href={`/${homeHash}`} aria-label="As, portfolio home" onClick={(event) => {
        if (window.location.pathname === "/" && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          event.preventDefault();
        }
      }}>As</a>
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
