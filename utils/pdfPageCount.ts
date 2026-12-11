import type { PageLayout } from "@/types/export";
import { getPdfWorkerUrl } from "@/utils/a4Preview";

export function getPageLimit(layout: PageLayout): number {
  return layout === "one" ? 1 : 2;
}

export function exceedsPageLimit(pageCount: number, layout: PageLayout): boolean {
  return pageCount > getPageLimit(layout);
}

export async function countPdfPages(blob: Blob): Promise<number | null> {
  try {
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = getPdfWorkerUrl(pdfjsLib.version);
    const data = new Uint8Array(await blob.arrayBuffer());
    const loadingTask = pdfjsLib.getDocument({ data });
    try {
      const doc = await loadingTask.promise;
      return doc.numPages;
    } finally {
      await loadingTask.destroy();
    }
  } catch {
    return null;
  }
}
