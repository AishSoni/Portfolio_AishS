import MenuStar from "./MenuStar";
import RolloverLabel from "./RolloverLabel";
import SiteMenu from "./SiteMenu";

export default function ConfirmationDialog({ title, prompt, onAnswer }: {
  title: string;
  prompt: string;
  onAnswer: (confirmed: boolean) => void;
}) {
  return (
    <SiteMenu className="portfolio-menu-leaf portfolio-confirmation" title={title} description={prompt} onDismiss={() => onAnswer(false)}
      content={({ titleId, descriptionId }) => <>
        <div className="portfolio-menu-banner portfolio-confirmation-banner">
          <h2 id={titleId}>{title}</h2>
          <MenuStar />
        </div>
        <div className="portfolio-confirmation-body">
          <p id={descriptionId} className="portfolio-confirmation-prompt">{prompt}</p>
        </div>
        <div className="portfolio-slanted-actions">
          <button type="button" className="portfolio-menu-action" aria-label="Go Back" data-initial-focus onClick={() => onAnswer(false)}>
            <span className="portfolio-confirmation-arrow" aria-hidden="true">←</span>
            <RolloverLabel label="Go Back" />
          </button>
          <button type="button" className="portfolio-menu-action" data-emphasis="primary" aria-label="Contact Now" onClick={() => onAnswer(true)}>
            <RolloverLabel label="Contact Now" />
            <span className="portfolio-confirmation-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </>} />
  );
}
