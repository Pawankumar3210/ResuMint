import { pdf } from "@react-pdf/renderer";
import type { Resume } from "@/types/resume";
import type { PageLayout } from "@/types/export";
import { countPdfPages } from "@/utils/pdfPageCount";
import { ResumePdfDocument } from "@/components/preview/resume-pdf-document";

const PDF_BLOB_CACHE_LIMIT = 3;
const PAGE_COUNT_CACHE_LIMIT = 6;
const pdfBlobCache = new Map<string, Blob>();
const pdfBlobRequests = new Map<string, Promise<Blob>>();
const pdfPageCountCache = new Map<string, number>();

export interface GeneratedResumePdf {
  blob: Blob;
  pageCount: number | null;
}

function pdfCacheKey(resume: Resume, layout: PageLayout): string {
  return `${layout}:${JSON.stringify(resume)}`;
}

function cachePdfBlob(key: string, blob: Blob): void {
  pdfBlobCache.delete(key);
  pdfBlobCache.set(key, blob);
  while (pdfBlobCache.size > PDF_BLOB_CACHE_LIMIT) {
    const oldestKey = pdfBlobCache.keys().next().value;
    if (oldestKey === undefined) break;
    pdfBlobCache.delete(oldestKey);
  }
}

function cachePdfPageCount(key: string, pageCount: number): void {
  pdfPageCountCache.delete(key);
  pdfPageCountCache.set(key, pageCount);
  while (pdfPageCountCache.size > PAGE_COUNT_CACHE_LIMIT) {
    const oldestKey = pdfPageCountCache.keys().next().value;
    if (oldestKey === undefined) break;
    pdfPageCountCache.delete(oldestKey);
  }
}

async function getPdfPageCount(cacheKey: string, blob: Blob): Promise<number | null> {
  const cached = pdfPageCountCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const pageCount = await countPdfPages(blob);
  if (pageCount !== null) cachePdfPageCount(cacheKey, pageCount);
  return pageCount;
}

/**
 * Generates a real, selectable-text PDF entirely client-side (nothing
 * ever leaves the browser, per the privacy-first requirement).
 *
 * Identical resume/layout combinations reuse the generated blob, so
 * reopening the A4 preview or downloading the same resume twice does not
 * re-run the PDF renderer. Concurrent requests for the same content also
 * share one render.
 */
export async function generateResumePdfBlob(
  resume: Resume,
  layout: PageLayout
): Promise<Blob> {
  const cacheKey = pdfCacheKey(resume, layout);
  const cached = pdfBlobCache.get(cacheKey);
  if (cached) return cached;

  const pending = pdfBlobRequests.get(cacheKey);
  if (pending) return pending;

  const request = pdf(
    <ResumePdfDocument resume={resume} layout={layout} />
  )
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

/**
 * One Page is the compact layout; Standard/Relaxed only apply to the
 * two-page layout. We still count One Page output so overflow can be
 * flagged honestly instead of silently squeezing the chosen density.
 */
export async function generateResumePdf(
  resume: Resume,
  layout: PageLayout
): Promise<GeneratedResumePdf> {
  const blob = await generateResumePdfBlob(resume, layout);
  const pageCount =
    layout === "one" ? await getPdfPageCount(pdfCacheKey(resume, layout), blob) : null;
  return { blob, pageCount };
}
