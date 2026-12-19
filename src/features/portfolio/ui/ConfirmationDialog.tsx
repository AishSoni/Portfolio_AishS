import { useId } from "react";
import { useModal } from "./useModal";

export default function ConfirmationDialog({ title, prompt, onAnswer }: {
  title: string;
  prompt: string;
  onAnswer: (confirmed: boolean) => void;
}) {
  const dialog = useModal();
  const titleId = useId();
  const promptId = useId();
  return (
    <dialog ref={dialog} className="portfolio-confirmation" aria-labelledby={titleId} aria-describedby={promptId}
      onCancel={(event) => { event.preventDefault(); onAnswer(false); }}>
      <h2 id={titleId}>{title}</h2>
      <p id={promptId}>{prompt}</p>
      <div className="portfolio-actions">
        <button type="button" data-initial-focus onClick={() => onAnswer(false)}>Cancel</button>
        <button type="button" className="portfolio-primary" onClick={() => onAnswer(true)}>Confirm</button>
      </div>
    </dialog>
  );
}
