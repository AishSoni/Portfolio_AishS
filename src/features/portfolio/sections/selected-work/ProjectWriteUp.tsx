import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { SurfaceTransition } from "../../transitions/surface-transition";
import FullScreenView from "../../ui/FullScreenView";
import { connectHorizontalReading } from "../../ui/horizontal-reading";
import Navbar from "../../ui/Navbar";
import { projectSlotNumber, type ProjectId, type ProjectSlot } from "./content";
import type { ProjectCover } from "./project-cover";

type Opening = { slot: ProjectSlot; title: string; preview: string; cover: ProjectCover; liveUrl?: string };
const previewAction = () => {};

function ProjectOpening({ slot, title, preview, cover, liveUrl, read }: Opening & { read: () => void }) {
  return (
    <section className="project-opening" aria-label={`Selected work ${projectSlotNumber[slot]}: ${title}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="project-cover" src={cover.image} alt={`${title} — ${preview}`} draggable={false}
        style={{ "--project-cover-aspect": cover.readableAspect } as CSSProperties} />
      <div className="project-opening-actions">
        {liveUrl && <a className="project-live-link" href={liveUrl}>Visit {title} ↗</a>}
        <button type="button" onClick={read}>Read write-up <span aria-hidden="true">→</span></button>
      </div>
    </section>
  );
}

function ReadingGuide() {
  return (
    <div className="project-reading-guide" aria-hidden="true">
      <span className="project-reading-meter" />
      <span className="project-reading-forward">Scroll to read <span>→</span></span>
    </div>
  );
}

export function ProjectOpeningPreview(props: Opening) {
  return (
    <div className="portfolio-fullscreen project-write-up project-write-up-preview">
      <Navbar section="selected-work" homeHash="#selected-work" contact={previewAction} resume={previewAction}
        workbench={previewAction} />
      <div className="portfolio-fullscreen-content">
        <div className="project-reading-sheet"><ProjectOpening {...props} read={previewAction} /><ReadingGuide /></div>
      </div>
    </div>
  );
}

export default function ProjectWriteUp({ id, html, homeHash, contact, resume, close, surfaceReturn, ...props }: Opening & {
  id: ProjectId;
  html: string;
  homeHash: string;
  contact: () => void;
  resume: () => void;
  close: () => void;
  surfaceReturn?: SurfaceTransition;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const dialog = sheet.current?.closest("dialog");
    if (sheet.current && viewport.current && dialog) {
      return connectHorizontalReading(viewport.current, sheet.current, dialog, close);
    }
  }, [close]);

  function read() {
    const reader = viewport.current;
    if (!reader || !article.current) return;
    reader.focus({ preventScroll: true });
    reader.scrollTo({
      left: article.current.offsetLeft,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <FullScreenView title={props.title} close={close} className={`project-write-up project-write-up--${id}`}
      surfaceReturn={surfaceReturn} navigation={
        <Navbar section="selected-work" homeHash={homeHash} contact={contact} resume={resume} workbench={close} />
      }>
      <div className="project-reading-sheet" ref={sheet}>
        <div className="project-reading-viewport" ref={viewport} tabIndex={0}
          aria-label={`${props.title} write-up, horizontal reading`} role="region">
          <ProjectOpening {...props} read={read} />
          <article className="project-article" ref={article} aria-label={`${props.title} case study`}>
            <aside className="project-article-folio">
              <span>Case study / {projectSlotNumber[props.slot]}</span>
              <p>{props.title}</p>
            </aside>
            <div className="portfolio-editorial project-article-copy" dangerouslySetInnerHTML={{ __html: html }} />
          </article>
        </div>
        <ReadingGuide />
        <button className="project-reading-exit" type="button" onClick={close} aria-label="Exit to workbench">
          Exit <span aria-hidden="true">→</span>
        </button>
      </div>
    </FullScreenView>
  );
}
