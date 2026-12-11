let preloadPromise: Promise<void> | null = null;

/**
 * pdfjs-dist requires its worker to match the library version. Keeping the
 * version in the URL lets the service worker cache the worker forever while
 * still guaranteeing a new one after an upgrade.
 */
export function getPdfWorkerUrl(version: string, attempt = 0): string {
  const params = new URLSearchParams({ v: version });
  if (attempt > 0) params.set("retry", String(attempt));
  return `/pdf.worker.min.mjs?${params.toString()}`;
}

/**
 * Warm the PDF renderer, pdfjs chunk, and worker before the A4 preview is
 * opened. Called from pointer/focus handlers so importer or builder startup
 * never pays this cost.
 */
export function preloadA4PreviewAssets(): Promise<void> {
  if (preloadPromise) return preloadPromise;

  preloadPromise = Promise.allSettled([
    import("@/utils/pdfExport"),
    import("pdfjs-dist").then((pdfjs) => {
      const workerUrl = getPdfWorkerUrl(pdfjs.version);
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      return fetch(workerUrl, { cache: "force-cache" });
    }),
  ])
    .then(() => undefined)
    .catch(() => undefined);

  return preloadPromise;
}
