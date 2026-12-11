import { pdf } from "@react-pdf/renderer";
import type { Resume } from "@/types/resume";
import type { PageLayout } from "@/types/export";
import { ResumePdfDocument } from "@/components/preview/resume-pdf-document";

const PDF_BLOB_CACHE_LIMIT = 3;
const pdfBlobCache = new Map<string, Blob>();
const pdfBlobRequests = new Map<string, Promise<Blob>>();

function cachePdfBlob(key: string, blob: Blob): void {
  pdfBlobCache.delete(key);
  pdfBlobCache.set(key, blob);
  while (pdfBlobCache.size > PDF_BLOB_CACHE_LIMIT) {
    const oldestKey = pdfBlobCache.keys().next().value;
    if (oldestKey === undefined) break;
    pdfBlobCache.delete(oldestKey);
  }
}

/**
 * Generates a real, selectable-text PDF entirely client-side (nothing
 * ever leaves the browser, per the privacy-first requirement).
 *
 * Identical resume/layout pairs reuse the generated blob, so reopening the
 * A4 preview or downloading the same resume twice does not re-run the PDF
 * renderer. Concurrent requests for the same content also share one render.
 */
export async function generateResumePdfBlob(resume: Resume, layout: PageLayout): Promise<Blob> {
  const cacheKey = `${layout}:${JSON.stringify(resume)}`;
  const cached = pdfBlobCache.get(cacheKey);
  if (cached) return cached;

  const pending = pdfBlobRequests.get(cacheKey);
  if (pending) return pending;

  const request = pdf(<ResumePdfDocument resume={resume} layout={layout} />)
    .toBlob()
    .then((blob) => {
      cachePdfBlob(cacheKey, blob);
      return blob;
    })
    .finally(() => {
      pdfBlobRequests.delete(cacheKey);
    });

  pdfBlobRequests.set(cacheKey, request);
  return request;
}
