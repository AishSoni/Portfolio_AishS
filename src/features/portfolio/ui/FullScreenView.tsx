import { useId, useLayoutEffect, type ReactNode } from "react";
import type { SurfaceTransition } from "../transitions/surface-transition";
import { useModal } from "./useModal";

export function FullScreenHeader({ title, titleId, close }: { title: string; titleId?: string; close?: () => void }) {
  return (
    <header>
      <h2 id={titleId} tabIndex={-1} data-initial-focus>{title}</h2>
      {close && <button type="button" onClick={close}>Close</button>}
    </header>
  );
}

export default function FullScreenView({ title, close, className, children, surfaceReturn }: {
  title: string;
  close?: () => void;
  className?: string;
  children: ReactNode;
  surfaceReturn?: SurfaceTransition;
}) {
  const dialog = useModal();
  const titleId = useId();
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!surfaceReturn || !element) return;
    const disconnect = surfaceReturn.connectReturn((opacity) => { element.style.opacity = String(opacity); });
    return () => { disconnect(); element.style.removeProperty("opacity"); };
  }, [dialog, surfaceReturn]);
  return (
    <dialog ref={dialog} className={className ? `portfolio-fullscreen ${className}` : "portfolio-fullscreen"}
      aria-labelledby={titleId} data-surface-return={surfaceReturn ? "" : undefined} inert={!!surfaceReturn}
      onCancel={(event) => { event.preventDefault(); if (!surfaceReturn) close?.(); }}>
      <FullScreenHeader title={title} titleId={titleId} close={close} />
      <div className="portfolio-fullscreen-content">{children}</div>
    </dialog>
  );
}
