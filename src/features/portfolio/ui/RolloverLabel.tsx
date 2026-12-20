import type { CSSProperties } from "react";

export default function RolloverLabel({ label }: { label: string }) {
  return (
    <span className="portfolio-rollover-label" aria-hidden="true">
      {Array.from(label, (letter, index) => (
        <span key={index} data-letter={letter}
          style={{ "--rollover-letter-index": index } as CSSProperties}>{letter}</span>
      ))}
    </span>
  );
}
