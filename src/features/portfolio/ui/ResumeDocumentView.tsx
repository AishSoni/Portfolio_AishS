import { resumeDownload, resumePdf } from "../resume-document";
import FullScreenView from "./FullScreenView";

export default function ResumeDocumentView({ close }: { close: () => void }) {
  return (
    <FullScreenView title="My Résumé" close={close}>
      <div className="portfolio-pdf">
        <object data={resumePdf} type="application/pdf" title="Résumé PDF" aria-label="Résumé PDF">
          <p>This browser cannot display the PDF here.</p>
        </object>
        <div className="portfolio-actions">
          <a href={resumePdf} target="_blank" rel="noreferrer">Open PDF in a new tab</a>
          <a href={resumeDownload} download>Download</a>
        </div>
      </div>
    </FullScreenView>
  );
}
