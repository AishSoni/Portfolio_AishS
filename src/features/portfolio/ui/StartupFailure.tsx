import { resumePdf } from "../resume-document";
import { useEffect, useRef } from "react";

export default function StartupFailure({ message, email, retry }: {
  message: string;
  email: string;
  retry: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <section className="portfolio-failsafe" aria-labelledby="portfolio-failsafe-title">
      <div>
        <span className="portfolio-nav-mark" aria-hidden="true">As</span>
        <h1 id="portfolio-failsafe-title" tabIndex={-1} ref={heading}>The portfolio could not open.</h1>
        <p>{message}</p>
        <div className="portfolio-actions">
          <button type="button" className="portfolio-primary" onClick={retry}>Retry</button>
          <a href={resumePdf}>Résumé PDF</a>
          <a href={`mailto:${email}`}>Email</a>
        </div>
      </div>
    </section>
  );
}
