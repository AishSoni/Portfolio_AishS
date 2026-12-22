import type { KioskCopy } from "../portfolio-copy";
import type { PortfolioSession } from "../session";
import "./kiosk-section.css";

export default function KioskSection({ copy, session, textOnGlass, locked, reach }: {
  copy: KioskCopy;
  session: PortfolioSession;
  textOnGlass: boolean;
  locked: boolean;
  reach: number;
}) {
  return (
    <section className="kiosk-section" aria-label="Kiosk" data-text-on-glass={textOnGlass}>
      <h1 className="kiosk-greeting">{copy.greeting}</h1>
      <p className="kiosk-intro">{copy.introduction}</p>
      <div className="kiosk-keyboard" role="group" aria-label="Kiosk controls">
        {["Left", "Centre", "Right"].map((key, index) => (
          <button type="button" key={key} onClick={() => session.pressKioskKey?.(index)}>{key} key</button>
        ))}
        <label>
          Wake reach
          <input type="range" min={0} max={100} value={Math.round(reach * 100)}
            onChange={(event) => session.setKioskReach?.(event.currentTarget.valueAsNumber / 100)} />
        </label>
      </div>
      <button className="kiosk-lock" type="button" aria-label="Lock journey scrolling" aria-pressed={locked}
        onClick={() => session.toggleKioskLock()}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="10" width="14" height="10" rx="1.5" />
          <path d={locked ? "M8 10V7a4 4 0 0 1 8 0v3" : "M8 10V7a4 4 0 0 1 7.75-1.4"} />
          <path d="M12 14v2" />
        </svg>
      </button>
    </section>
  );
}
