import { entryStops } from "../navigation/section-entry";
import type { StopId } from "../rail/rail";

const prominent = new Set<StopId>(["selected-work", "more-work", "contact"]);

export default function Navbar({ section, contact, resume }: {
  section: StopId;
  contact: () => void;
  resume: () => void;
}) {
  const index = entryStops.findIndex((stop) => stop === section);
  return (
    <nav className="portfolio-nav" aria-label="Portfolio">
      <div className="portfolio-nav-identity">
        <span className="portfolio-nav-mark">As</span>
        {index >= 0 && <span className="portfolio-nav-number" aria-label={`Section ${index + 1}`}>
          {String(index + 1).padStart(2, "0")}
        </span>}
      </div>
      <div className="portfolio-nav-actions" data-prominent={prominent.has(section)}>
        <button type="button" onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          contact();
        }}>Contact</button>
        <button type="button" onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          resume();
        }}>Résumé</button>
      </div>
    </nav>
  );
}
