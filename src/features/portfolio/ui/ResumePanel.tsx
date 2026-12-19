import { useId } from "react";
import ResumePrinter from "./ResumePrinter";
import { useModal } from "./useModal";

export default function ResumePanel({ mobile, close, view }: { mobile: boolean; close: () => void; view: () => void }) {
  const dialog = useModal();
  const titleId = useId();
  return (
    <dialog ref={dialog} className="courtyard-resume" data-mobile={mobile} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); close(); }}>
      <h2 id={titleId} className="courtyard-visually-hidden">Résumé</h2>
      <button className="courtyard-resume-close" type="button" aria-label="Close résumé"
        data-initial-focus onClick={close}>×</button>
      <ResumePrinter view={view} />
    </dialog>
  );
}
