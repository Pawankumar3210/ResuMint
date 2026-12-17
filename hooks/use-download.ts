"use client";

import { useCallback, useState } from "react";
import { useResume } from "./use-resume";
import { downloadBlob } from "@/lib/download-file";
import { countPdfPages, exceedsPageLimit, getPageLimit } from "@/utils/pdfPageCount";
import type { ExportFormat, PageLayout } from "@/types/export";

interface DownloadOptions {
  filename: string;
  format: ExportFormat;
  layout: PageLayout;
}

interface DownloadResult {
  ok: boolean;
  pageCount?: number;
  pageLimit?: number;
  requiresConfirmation?: boolean;
}

interface PendingPageWarning {
  blob: Blob;
  filename: string;
  pageCount: number;
  pageLimit: number;
}

/**
 * @react-pdf/renderer and docx are both sizeable dependencies (the PDF
 * renderer especially) that only a fraction of visits will ever need --
 * most people spend their whole session in the builder before deciding
 * to download. Dynamically importing them here, rather than at module
 * top-level, keeps them out of the initial JS bundle entirely; they're
 * fetched only the moment someone actually clicks Download.
 */
export function useDownload() {
  const { resume } = useResume();
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastDownloadedFile, setLastDownloadedFile] = useState<string | null>(null);
  const [pendingPageWarning, setPendingPageWarning] = useState<PendingPageWarning | null>(null);

  const download = useCallback(
    async ({ filename, format, layout }: DownloadOptions): Promise<DownloadResult> => {
      setIsDownloading(true);
      setError(null);

      // PDF/DOCX generation is CPU-heavy enough to block the main thread
      // for a noticeable stretch. Without yielding here first, that block
      // can start before the browser has actually painted the "Generating..."
      // state -- which was leaving glass/backdrop-filter elements stuck
      // mid-composite (a real, reported visual bug). Two animation frames
      // guarantees a real paint has completed before the heavy work begins.
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve();
        };
        window.setTimeout(finish, 100);
        requestAnimationFrame(() => requestAnimationFrame(finish));
      });

      try {
        const safeName = filename.trim() || "Resume";
        setPendingPageWarning(null);

        if (format === "pdf") {
          const { generateResumePdf } = await import("@/utils/pdfExport");
          const generated = await generateResumePdf(resume, layout);
          const blob = generated.blob;
          const pageCount = generated.pageCount ?? (await countPdfPages(blob));

          if (pageCount !== null && exceedsPageLimit(pageCount, layout)) {
            setPendingPageWarning({
              blob,
              filename: `${safeName}.pdf`,
              pageCount,
              pageLimit: getPageLimit(layout),
            });
            return {
              ok: false,
              pageCount,
              pageLimit: getPageLimit(layout),
              requiresConfirmation: true,
            };
          }

          downloadBlob(blob, `${safeName}.pdf`);
          setLastDownloadedFile(`${safeName}.pdf`);
          return { ok: true, pageCount: pageCount ?? undefined };
        }

        if (format === "docx") {
          const [{ buildResumeDocx }, { Packer }] = await Promise.all([
            import("@/utils/docxExport"),
            import("docx"),
          ]);
          const doc = buildResumeDocx(resume, layout);
          const blob = await Packer.toBlob(doc);
          downloadBlob(blob, `${safeName}.docx`);
          setLastDownloadedFile(`${safeName}.docx`);
        } else if (format === "json") {
          const { downloadJsonResume } = await import("@/utils/jsonResume");
          downloadJsonResume(resume, safeName);
          setLastDownloadedFile(`${safeName}.json`);
        }

        return { ok: true };
      } catch {
        // Never expose technical errors to the user, per spec.
        setError("Unable to generate your resume. Please try again.");
        return { ok: false };
      } finally {
        setIsDownloading(false);
      }
    },
    [resume]
  );

  const confirmPageOverflow = useCallback(() => {
    if (!pendingPageWarning) return null;
    downloadBlob(pendingPageWarning.blob, pendingPageWarning.filename);
    setLastDownloadedFile(pendingPageWarning.filename);
    const result = {
      filename: pendingPageWarning.filename,
      pageCount: pendingPageWarning.pageCount,
      pageLimit: pendingPageWarning.pageLimit,
    };
    setPendingPageWarning(null);
    return result;
  }, [pendingPageWarning]);

  const dismissPageOverflow = useCallback(() => setPendingPageWarning(null), []);

  return {
    download,
    isDownloading,
    error,
    lastDownloadedFile,
    pendingPageWarning,
    confirmPageOverflow,
    dismissPageOverflow,
    clearError: () => setError(null),
  };
}
