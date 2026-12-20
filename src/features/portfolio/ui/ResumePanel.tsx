import ResumePrinter from "./ResumePrinter";
import SiteMenu from "./SiteMenu";

export default function ResumePanel({ close, view }: { close: () => void; view: () => void }) {
  return (
    <SiteMenu className="portfolio-resume" placement="right" title="Résumé" hideTitle onDismiss={close}>
      <button className="portfolio-menu-action portfolio-resume-close" data-emphasis="primary" type="button" aria-label="Close résumé"
        data-initial-focus onClick={close}>×</button>
      <ResumePrinter view={view} />
    </SiteMenu>
  );
}
