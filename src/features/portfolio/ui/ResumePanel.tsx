import MenuStar from "./MenuStar";
import ResumePrinter from "./ResumePrinter";
import SiteMenu from "./SiteMenu";

export default function ResumePanel({ close, view }: { close: () => void; view: () => void }) {
  return (
    <SiteMenu className="portfolio-menu-leaf portfolio-resume" placement="right" title="Résumé" hideTitle onDismiss={close}>
      <header className="portfolio-menu-banner portfolio-resume-header">
        <MenuStar />
        <button className="portfolio-menu-action portfolio-resume-close" type="button" aria-label="Close résumé"
          data-initial-focus onClick={close}>×</button>
      </header>
      <ResumePrinter view={view} />
    </SiteMenu>
  );
}
