import { useId, type ReactNode } from "react";
import { useModal } from "./useModal";

export default function FullScreenView({ title, close, children }: {
  title: string;
  close?: () => void;
  children: ReactNode;
}) {
  const dialog = useModal();
  const titleId = useId();
  return (
    <dialog ref={dialog} className="courtyard-fullscreen" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close?.(); }}>
      <header>
        <h2 id={titleId} tabIndex={-1} data-initial-focus>{title}</h2>
        {close && <button type="button" onClick={close}>Close</button>}
      </header>
      <div className="courtyard-fullscreen-content">{children}</div>
    </dialog>
  );
}
