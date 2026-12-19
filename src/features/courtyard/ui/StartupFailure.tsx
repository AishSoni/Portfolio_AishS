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
    <section className="courtyard-failsafe" aria-labelledby="courtyard-failsafe-title">
      <div>
        <span className="courtyard-nav-mark" aria-hidden="true">As</span>
        <h1 id="courtyard-failsafe-title" tabIndex={-1} ref={heading}>The Courtyard could not open.</h1>
        <p>{message}</p>
        <div className="courtyard-actions">
          <button type="button" className="courtyard-primary" onClick={retry}>Retry</button>
          <a href={resumePdf}>Résumé PDF</a>
          <a href={`mailto:${email}`}>Email</a>
        </div>
      </div>
    </section>
  );
}
