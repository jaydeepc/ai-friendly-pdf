/** Client-side PDF rendering with pdf.js — pages become JPEGs + text layers. */

import type { PDFDocumentProxy } from "pdfjs-dist";

export interface RenderedPage {
  number: number; // 1-based
  imageB64: string;
  mediaType: string;
  rawText: string;
  thumbUrl: string; // small data-URL for the progress grid
}

let workerReady = false;

async function pdfjs() {
  const lib = await import("pdfjs-dist");
  if (!workerReady) {
    lib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    workerReady = true;
  }
  return lib;
}

export async function loadPdf(data: ArrayBuffer): Promise<PDFDocumentProxy> {
  const lib = await pdfjs();
  return lib.getDocument({ data }).promise;
}

export async function renderPage(
  doc: PDFDocumentProxy,
  pageNumber: number,
  scale = 2.2,
  quality = 0.82,
): Promise<RenderedPage> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");
  // intent "print": pdf.js then schedules its internal continuations via
  // setTimeout instead of requestAnimationFrame, so rendering also works in
  // throttled/background/embedded tabs. Output quality is identical for
  // static rasterization.
  await page.render({ canvasContext: ctx, viewport, canvas, intent: "print" }).promise;

  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const imageB64 = dataUrl.split(",", 2)[1] ?? "";

  // Small thumbnail for the progress grid
  const thumb = document.createElement("canvas");
  const tw = 220;
  thumb.width = tw;
  thumb.height = Math.round((canvas.height / canvas.width) * tw);
  thumb.getContext("2d")?.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  const thumbUrl = thumb.toDataURL("image/jpeg", 0.6);

  const textContent = await page.getTextContent();
  const rawText = textContent.items
    .map((it) => {
      const item = it as { str?: string; hasEOL?: boolean };
      return (item.str ?? "") + (item.hasEOL ? "\n" : " ");
    })
    .join("");

  page.cleanup();
  return {
    number: pageNumber,
    imageB64,
    mediaType: "image/jpeg",
    rawText,
    thumbUrl,
  };
}
