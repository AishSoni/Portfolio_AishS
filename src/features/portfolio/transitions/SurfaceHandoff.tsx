import { useLayoutEffect, useRef } from "react";
import type { SurfaceTransition } from "./surface-transition";
import "./surface-handoff.css";

export default function SurfaceHandoff({ transition }: { transition: SurfaceTransition }) {
  const source = useRef<HTMLImageElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  const { presentation } = transition;
  useLayoutEffect(() => transition.connect((frame) => {
    if (source.current) {
      source.current.style.transform = frame.transform ?? "";
      source.current.style.opacity = String(frame.imageOpacity);
      source.current.style.setProperty("--surface-roundness", String(frame.roundness));
    }
    if (opening.current) opening.current.style.opacity = String(frame.openingOpacity);
  }), [transition]);
  return (
    <div className="portfolio-surface-handoff" aria-hidden="true" inert>
      {/* This is the already-rendered texture of the physical source. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {presentation.image && <img ref={source} src={presentation.image} alt=""
        style={{ borderRadius: presentation.cornerRadius && `calc(${presentation.cornerRadius} * var(--surface-roundness, 1))` }} />}
      {!transition.isReturning && <div className="portfolio-surface-opening" ref={opening}>{presentation.opening}</div>}
    </div>
  );
}
