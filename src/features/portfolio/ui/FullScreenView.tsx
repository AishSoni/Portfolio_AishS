import { useId, type ReactNode } from "react";
import { useModal } from "./useModal";

export function FullScreenHeader({ title, titleId, close }: { title: string; titleId?: string; close?: () => void }) {
  return (
    <header>
      <h2 id={titleId} tabIndex={-1} data-initial-focus>{title}</h2>
      {close && <button type="button" onClick={close}>Close</button>}
    </header>
  );
}

export default function FullScreenView({ title, close, className, children }: {
  title: string;
  close?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const dialog = useModal();
  const titleId = useId();
  return (
    <dialog ref={dialog} className={className ? `portfolio-fullscreen ${className}` : "portfolio-fullscreen"}
      aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); close?.(); }}>
      <FullScreenHeader title={title} titleId={titleId} close={close} />
      <div className="portfolio-fullscreen-content">{children}</div>
    </dialog>
  );
}
