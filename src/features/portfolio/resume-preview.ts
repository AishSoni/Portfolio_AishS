import { resumePdf } from "./resume-document";

export interface ResumePreviewPage {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const previewWidth = 1440;
const pageLimit = 12;
let cached: ResumePreviewPage[] | null = null;
let pending: Promise<ResumePreviewPage[]> | null = null;

/** The rendered pages, when the browser has already prepared them. */
export function peekResumePreview() {
  return cached;
}

/** Rasterise the published résumé once so the printer sheet and viewer share one copy. */
export function loadResumePreview() {
  if (cached) return Promise.resolve(cached);
  pending ??= renderResume().then(
    (pages) => {
      cached = pages;
      return pages;
    },
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

async function renderResume() {
  const pdfjs = await loadPdfjs();
  const response = await fetch(resumePdf, { cache: "no-store" });
  if (!response.ok) throw new Error(`The résumé request returned HTTP ${response.status}.`);
  const loading = pdfjs.getDocument({ data: new Uint8Array(await response.arrayBuffer()) });
  try {
    const pdf = await loading.promise;
    const pages: ResumePreviewPage[] = [];
    const count = Math.min(pdf.numPages, pageLimit);
    if (!count) throw new Error("The résumé has no pages.");
    for (let number = 1; number <= count; number++) {
      const page = await pdf.getPage(number);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: previewWidth / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas 2D is unavailable.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport }).promise;
      pages.push({ canvas, width: canvas.width, height: canvas.height });
      page.cleanup();
    }
    return pages;
  } finally {
    await loading.destroy();
  }
}

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }
  return pdfjs;
}
