import { useSyncExternalStore } from "react";
import type { PortfolioSession } from "../session";
import type { KioskIntroductionPlayback } from "./kiosk/kiosk-introduction";
import "./kiosk-section.css";

function Introduction({ playback }: { playback: KioskIntroductionPlayback }) {
  const { fullIntroduction, greeting, introduction, cursor } = useSyncExternalStore(
    playback.subscribe, playback.getSnapshot, playback.getInitialSnapshot,
  );
  const fullGreeting = playback.copy.greeting;
  return (
    <>
      <div className="portfolio-visually-hidden">
        <h1>{fullGreeting}</h1>
        <p>{fullIntroduction}</p>
      </div>
      <p className="kiosk-greeting" aria-hidden="true">
        <span>{greeting}</span>
        <span className={cursor ? undefined : "kiosk-untyped"}>|</span>
        <span className="kiosk-untyped">{fullGreeting.slice(greeting.length)}</span>
      </p>
      <p className="kiosk-intro" aria-hidden="true" data-empty={!introduction}>
        <span>{introduction}</span>
        <span className="kiosk-untyped">{fullIntroduction.slice(introduction.length)}</span>
      </p>
    </>
  );
}

export default function KioskSection({ introduction, session, textOnGlass, locked, verticalHold }: {
  introduction: KioskIntroductionPlayback;
  session: PortfolioSession;
  textOnGlass: boolean;
  locked: boolean;
  verticalHold: number;
}) {
  return (
    <section className="kiosk-section" aria-label="Kiosk" data-text-on-glass={textOnGlass}>
      <Introduction playback={introduction} />
      <div className="kiosk-keyboard" role="group" aria-label="Kiosk controls">
        <label>
          CRT vertical hold
          <input type="range" min={0} max={100} value={Math.round(verticalHold * 100)}
            onChange={(event) => session.setKioskVerticalHold?.(event.currentTarget.valueAsNumber / 100)} />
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
