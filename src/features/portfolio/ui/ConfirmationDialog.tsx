import RolloverLabel from "./RolloverLabel";
import SiteMenu from "./SiteMenu";

export default function ConfirmationDialog({ title, prompt, onAnswer }: {
  title: string;
  prompt: string;
  onAnswer: (confirmed: boolean) => void;
}) {
  return (
    <SiteMenu className="portfolio-confirmation" title={title} description={prompt} onDismiss={() => onAnswer(false)}>
      <div className="portfolio-actions">
        <button type="button" className="portfolio-menu-action" aria-label="Go Back" data-initial-focus onClick={() => onAnswer(false)}>
          <RolloverLabel label="Go Back" />
        </button>
        <button type="button" className="portfolio-menu-action" data-emphasis="primary" aria-label="Contact Now" onClick={() => onAnswer(true)}>
          <RolloverLabel label="Contact Now" />
        </button>
      </div>
    </SiteMenu>
  );
}
