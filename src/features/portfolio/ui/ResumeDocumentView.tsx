"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { loadResumePreview, peekResumePreview, type ResumePreviewPage } from "../resume-preview";
import { resumeDownload, resumePdf } from "../resume-document";
import FullScreenView from "./FullScreenView";

const motionQuery = "(prefers-reduced-motion: reduce)";
const paperSource = ".portfolio-printer-paper";
// Open the browser's PDF viewer with the page fitting the full width.
const viewerSource = `${resumePdf}#view=FitH&navpanes=0`;
// Matches the settled sheet pose styles for .portfolio-printer-paper.
const paperRotation = 0.1;
const paperHeightScale = 0.99396;
const flyDurationMs = 560;
const returnDurationMs = 420;
const revealDurationMs = 200;
const flyEasing = "cubic-bezier(.65, 0, .28, 1)";
const restingShadow = "0 1.1rem 2.6rem rgb(35 32 28 / 20%), 0 .2rem .5rem rgb(35 32 28 / 14%)";
const flyingShadow = "0 .2rem .45rem rgb(35 32 28 / 16%)";

interface PaperOrigin {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

function readPaperOrigin(source: HTMLElement | null): PaperOrigin | null {
  if (!source) return null;
  const rect = source.getBoundingClientRect();
  const width = source.offsetWidth;
  const height = source.offsetHeight * paperHeightScale;
  if (!width || !height || !rect.width) return null;
  return { centerX: rect.left + rect.width / 2, centerY: rect.top + rect.height / 2, width, height };
}

function paperTransform(target: DOMRect, origin: PaperOrigin) {
  const cos = Math.cos(paperRotation);
  const sin = Math.sin(paperRotation);
  const x = origin.centerX - target.left - (cos * origin.width) / 2 + (sin * origin.height) / 2;
  const y = origin.centerY - target.top - (sin * origin.width) / 2 - (cos * origin.height) / 2;
  return `translate(${x}px, ${y}px) rotate(${paperRotation}rad) scale(${origin.width / target.width}, ${origin.height / target.height})`;
}

function ResumeCanvas({ page }: { page: ResumePreviewPage }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const target = canvas.current;
    if (!target) return;
    target.width = page.width;
    target.height = page.height;
    target.getContext("2d")?.drawImage(page.canvas, 0, 0);
  }, [page]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

export default function ResumeDocumentView({ close }: { close: () => void }) {
  const [firstPage, setFirstPage] = useState<ResumePreviewPage | null>(() => peekResumePreview()?.[0] ?? null);
  const flightSheet = useRef<HTMLDivElement>(null);
  const flightAnimation = useRef<Animation | null>(null);
  const revealAnimation = useRef<Animation | null>(null);
  const entered = useRef(false);
  const closing = useRef(false);

  useEffect(() => {
    if (firstPage) return;
    let active = true;
    loadResumePreview().then(
      (pages) => { if (active) setFirstPage(pages[0] ?? null); },
      () => {},
    );
    return () => { active = false; };
  }, [firstPage]);

  useEffect(() => () => {
    flightAnimation.current?.cancel();
    flightAnimation.current = null;
    revealAnimation.current?.cancel();
    revealAnimation.current = null;
    closing.current = false;
    const source = document.querySelector<HTMLElement>(paperSource);
    if (source) source.style.visibility = "";
  }, []);

  useLayoutEffect(() => {
    const sheet = flightSheet.current;
    if (!firstPage || !sheet || entered.current) return;
    const dialog = sheet.closest("dialog");
    if (!dialog) return;
    entered.current = true;
    if (matchMedia(motionQuery).matches) return;
    const source = document.querySelector<HTMLElement>(paperSource);
    const origin = readPaperOrigin(source);
    const target = sheet.getBoundingClientRect();
    if (!origin || !target.width || !target.height) return;

    const from = paperTransform(target, origin);
    dialog.dataset.entering = "true";
    if (source) source.style.visibility = "hidden";
    sheet.style.visibility = "visible";
    sheet.style.opacity = "1";
    sheet.style.transformOrigin = "0 0";
    sheet.style.transform = from;
    const animation = sheet.animate([
      { transform: from, boxShadow: flyingShadow },
      { transform: "translate(0px, 0px) rotate(0deg) scale(1, 1)", boxShadow: restingShadow },
    ], { duration: flyDurationMs, easing: flyEasing, fill: "both" });
    flightAnimation.current = animation;

    let settled = false;
    const reveal = () => {
      const fade = sheet.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: revealDurationMs,
        easing: "linear",
        fill: "both",
      });
      revealAnimation.current = fade;
      fade.onfinish = () => {
        if (revealAnimation.current !== fade) return;
        revealAnimation.current = null;
        sheet.style.opacity = "";
        sheet.style.visibility = "";
        fade.cancel();
      };
    };
    const cleanup = (restartable: boolean) => {
      if (settled) return;
      settled = true;
      animation.removeEventListener("finish", onFinish);
      animation.removeEventListener("cancel", onCancel);
      animation.cancel();
      if (flightAnimation.current === animation) flightAnimation.current = null;
      sheet.style.transform = "";
      sheet.style.transformOrigin = "";
      sheet.style.opacity = "";
      sheet.style.visibility = "";
      delete dialog.dataset.entering;
      if (source) source.style.visibility = "";
      if (restartable) entered.current = false;
    };
    const onFinish = () => {
      if (settled) return;
      settled = true;
      sheet.style.transform = "";
      sheet.style.transformOrigin = "";
      delete dialog.dataset.entering;
      if (source) source.style.visibility = "";
      animation.removeEventListener("finish", onFinish);
      animation.removeEventListener("cancel", onCancel);
      animation.cancel();
      if (flightAnimation.current === animation) flightAnimation.current = null;
      reveal();
    };
    const onCancel = () => {
      cleanup(false);
    };
    animation.addEventListener("finish", onFinish);
    animation.addEventListener("cancel", onCancel);
    return () => cleanup(true);
  }, [firstPage]);

  const requestClose = useCallback(() => {
    if (closing.current) return;
    const sheet = flightSheet.current;
    const dialog = sheet?.closest("dialog");
    if (!sheet || !dialog || !firstPage || matchMedia(motionQuery).matches || dialog.dataset.entering === "true") {
      close();
      return;
    }
    const reveal = revealAnimation.current;
    if (reveal) {
      reveal.onfinish = null;
      reveal.cancel();
      revealAnimation.current = null;
    }
    const source = document.querySelector<HTMLElement>(paperSource);
    const origin = readPaperOrigin(source);
    const target = sheet.getBoundingClientRect();
    if (!origin || !target.width || !target.height) {
      close();
      return;
    }

    closing.current = true;
    dialog.dataset.leaving = "true";
    if (source) source.style.visibility = "hidden";
    sheet.style.visibility = "visible";
    sheet.style.opacity = "1";
    sheet.style.transformOrigin = "0 0";
    sheet.style.transform = "translate(0px, 0px) rotate(0deg) scale(1, 1)";
    const animation = sheet.animate([
      { transform: "translate(0px, 0px) rotate(0deg) scale(1, 1)", boxShadow: restingShadow },
      { transform: paperTransform(target, origin), boxShadow: flyingShadow },
    ], { duration: returnDurationMs, easing: flyEasing, fill: "both" });
    flightAnimation.current = animation;

    let finished = false;
    const cleanup = (shouldClose: boolean) => {
      if (finished) return;
      finished = true;
      animation.removeEventListener("finish", onFinish);
      animation.removeEventListener("cancel", onCancel);
      animation.cancel();
      if (flightAnimation.current === animation) flightAnimation.current = null;
      sheet.style.transform = "";
      sheet.style.transformOrigin = "";
      sheet.style.opacity = "";
      sheet.style.visibility = "";
      if (source) source.style.visibility = "";
      delete dialog.dataset.leaving;
      if (shouldClose) close();
      else closing.current = false;
    };
    const onFinish = () => {
      cleanup(true);
    };
    const onCancel = () => {
      cleanup(false);
    };
    animation.addEventListener("finish", onFinish);
    animation.addEventListener("cancel", onCancel);
  }, [close, firstPage]);

  return (
    <FullScreenView title="My Résumé" close={requestClose} className="portfolio-resume-view">
      <div className="portfolio-pdf">
        <div className="portfolio-resume-viewer">
          <object className="portfolio-resume-pdf" data={viewerSource} type="application/pdf"
            title="Résumé PDF" aria-label="Résumé PDF">
            <p>This browser cannot display the PDF here.</p>
          </object>
          {firstPage && (
            <div ref={flightSheet} className="portfolio-resume-flight" aria-hidden="true"
              style={{ "--page-ratio": firstPage.width / firstPage.height } as CSSProperties}>
              <ResumeCanvas page={firstPage} />
            </div>
          )}
        </div>
        <div className="portfolio-actions">
          <a href={resumePdf} target="_blank" rel="noreferrer">Open PDF in a new tab</a>
          <a href={resumeDownload} download>Download</a>
        </div>
      </div>
    </FullScreenView>
  );
}
