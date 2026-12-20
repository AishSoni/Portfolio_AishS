import type { Ref } from "react";
import "./portfolio-mark.css";

/** The As monogram shared by the loader and the navbar so their glyph boxes match exactly. */
export default function PortfolioMark({ glyphRef, className = "" }: {
  glyphRef?: Ref<HTMLSpanElement>;
  className?: string;
}) {
  return (
    <span ref={glyphRef} className={`portfolio-mark-glyph${className ? ` ${className}` : ""}`}
      data-portfolio-mark-glyph>
      As
    </span>
  );
}
