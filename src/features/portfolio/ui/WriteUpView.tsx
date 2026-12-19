import { useEffect, useState } from "react";
import FullScreenView from "./FullScreenView";

type WriteUp = { title: string; html: string };

export default function WriteUpView({ id, title, close }: { id: string; title: string; close: () => void }) {
  const [entry, setEntry] = useState<WriteUp>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const request = new AbortController();
    void fetch(`/api/write-ups/${encodeURIComponent(id)}`, { signal: request.signal }).then((response) => {
      if (!response.ok) throw new Error("Write-up unavailable.");
      return response.json() as Promise<WriteUp>;
    }).then(setEntry).catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [id]);

  return (
    <FullScreenView title={entry?.title ?? title} close={close}>
      {entry
        ? <article className="portfolio-editorial" dangerouslySetInnerHTML={{ __html: entry.html }} />
        : <p className="portfolio-editorial" role="status">{failed ? "This write-up is unavailable." : "Loading the write-up…"}</p>}
    </FullScreenView>
  );
}
