import type { SurfaceTransition } from "../../transitions/surface-transition";
import FullScreenView, { FullScreenHeader } from "../../ui/FullScreenView";
import { projectSlotNumber, type ProjectId, type ProjectSlot } from "./content";

type Props = { id: ProjectId; slot: ProjectSlot; title: string; preview: string; html: string; liveUrl?: string };
const previewClose = () => {};

function ProjectOpening({ id, slot, title, preview, liveUrl }: Omit<Props, "html">) {
  return (
    <div className={`project-opening project-opening--${id}`}>
      <p className="project-opening-index">Selected work / {projectSlotNumber[slot]}</p>
      <h3>{title}</h3>
      <p className="project-opening-preview">{preview}</p>
      {liveUrl && <a className="project-live-link" href={liveUrl}>Visit {title} ↗</a>}
    </div>
  );
}

export function ProjectOpeningPreview(props: Omit<Props, "html">) {
  return (
    <div className="portfolio-fullscreen project-write-up project-write-up-preview">
      <FullScreenHeader title={props.title} close={previewClose} />
      <div className="portfolio-fullscreen-content"><ProjectOpening {...props} /></div>
    </div>
  );
}

export default function ProjectWriteUp({ close, surfaceReturn, ...props }:
  Props & { close: () => void; surfaceReturn?: SurfaceTransition },
) {
  return (
    <FullScreenView title={props.title} close={close} className="project-write-up" surfaceReturn={surfaceReturn}>
      <ProjectOpening {...props} />
      <article className="portfolio-editorial project-article" dangerouslySetInnerHTML={{ __html: props.html }} />
    </FullScreenView>
  );
}
