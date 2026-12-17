"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Download, Eye, Loader2, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { DENSITY_OPTIONS } from "@/constants/resume-defaults";
import { useResume } from "@/hooks/use-resume";
import { cn } from "@/lib/utils";
import type { Resume } from "@/types/resume";
import type { PageLayout } from "@/types/export";
import { getPdfWorkerUrl } from "@/utils/a4Preview";

type PreviewStatus = "loading" | "ready" | "error";
type PreviewStage = "generating" | "loading";

const PREVIEW_TIMEOUT_MS = 15_000;
const AUTO_RETRY_DELAY_MS = 350;

export function PagePreviewDialog({
  open,
  onClose,
  onDownloadClick,
  resume,
}: {
  open: boolean;
  onClose: () => void;
  onDownloadClick: (layout: PageLayout) => void;
  resume: Resume;
}) {
  const { setDensity } = useResume();
  const [status, setStatus] = useState<PreviewStatus>("loading");
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<PreviewStage>("generating");
  const [layout, setLayout] = useState<PageLayout>("one");
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPdf(null);
      setNumPages(0);
      setStatus("loading");
      setStage("generating");
      setAttempt(0);
      setLayout("one");
    }
  }

  const handleClose = () => onClose();

  useEffect(() => {
    if (!open) return;

    let disposed = false;
    let activeTask: { destroy: () => Promise<void> } | null = null;
    let retryId: number | undefined;
    let timedOut = false;

    queueMicrotask(() => {
      if (!disposed) {
        setPdf(null);
        setNumPages(0);
        setStatus("loading");
        setStage("generating");
      }
    });

    const load = async () => {
      let timeoutId: number | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => {
          timedOut = true;
          void activeTask?.destroy().catch(() => {});
          reject(new Error("A4 preview timed out"));
        }, PREVIEW_TIMEOUT_MS);
      });

      try {
        const work = (async () => {
          const { generateResumePdf } = await import("@/utils/pdfExport");
          const generated = await generateResumePdf(resume, layout);
          if (disposed || timedOut) return null;

          setStage("loading");
          const pdfjsLib = await import("pdfjs-dist");
          if (disposed || timedOut) return null;

          pdfjsLib.GlobalWorkerOptions.workerSrc = getPdfWorkerUrl(
            pdfjsLib.version,
            attempt
          );
          const data = new Uint8Array(await generated.blob.arrayBuffer());
          if (disposed || timedOut) return null;

          const loadingTask = pdfjsLib.getDocument({ data });
          activeTask = loadingTask;
          const loaded = await loadingTask.promise;
          if (disposed || timedOut) {
            await loadingTask.destroy().catch(() => {});
            return null;
          }
          return loaded;
        })();

        const loaded = await Promise.race([work, timeout]);
        if (!loaded || disposed) return;

        setPdf(loaded);
        setNumPages(loaded.numPages);
        setStatus("ready");
      } catch (error) {
        if (disposed) return;
        console.error("[Resume preview] Failed to generate A4 preview", error);
        if (timedOut) {
          console.error("[Resume preview] Timed out after", PREVIEW_TIMEOUT_MS, "ms");
        }

        // A worker/parser hiccup is usually fixed by a second attempt with
        // a fresh worker URL. Don't retry a full timeout automatically; let
        // the person decide instead of making them wait another 15 seconds.
        if (attempt === 0 && !timedOut) {
          retryId = window.setTimeout(() => {
            if (!disposed) setAttempt(1);
          }, AUTO_RETRY_DELAY_MS);
          return;
        }
        setStatus("error");
      } finally {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      }
    };

    void load();

    return () => {
      disposed = true;
      if (retryId !== undefined) window.clearTimeout(retryId);
      // Let React unmount the page canvases and cancel their render tasks
      // before tearing down the PDF worker. Destroying it immediately
      // makes any in-flight `getPage()` reject with a null transport error.
      const task = activeTask;
      if (task) {
        window.setTimeout(() => {
          void task.destroy().catch(() => {});
        }, 500);
      }
    };
  }, [attempt, layout, open, resume]);

  const pageLabel =
    status === "ready"
      ? `${numPages} A4 ${numPages === 1 ? "page" : "pages"}`
      : status === "error"
        ? "Preview unavailable"
        : "Preparing preview...";

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="Resume A4 preview"
      unstyled
      hideCloseButton
      className="flex h-[min(92vh,980px)] max-w-5xl flex-col overflow-hidden rounded-dialog border border-glass-border bg-popover text-popover-foreground shadow-2xl"
    >
      <div className="relative grid gap-y-2 border-b border-glass-border px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-x-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5 pr-10 sm:pr-0">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
            <Eye size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">Preview</h2>
            <p className="truncate text-[11px] text-foreground-secondary">
              Exact A4 layout ·{" "}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={pageLabel}
                  initial={{ opacity: 0, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -2 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="inline-block"
                >
                  {pageLabel}
                </motion.span>
              </AnimatePresence>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDownloadClick(layout)}
          aria-label="Download resume"
          className="flex items-center gap-1.5 justify-self-center rounded-button bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-all motion-safe:hover:-translate-y-[1px] hover:shadow-[0_0_20px_-4px_var(--color-primary)] motion-safe:active:translate-y-0"
        >
          <Download size={13} />
          <span>Download</span>
        </button>

        <div
          role="radiogroup"
          aria-label="Line density"
          className="flex justify-self-center rounded-full border border-glass-border bg-muted/50 p-0.5 text-[11px] font-medium sm:justify-self-end sm:mr-10"
        >
          {DENSITY_OPTIONS.map((option) => {
            const isActive =
              layout === "one"
                ? option.id === "compact"
                : (resume.density ?? "standard") === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => {
                  setDensity(option.id);
                  if (option.id !== "compact") setLayout("two");
                }}
                title={option.description}
                className={cn(
                  "relative z-10 rounded-full px-2.5 py-1 transition-colors motion-safe:active:scale-95",
                  isActive
                    ? "text-primary-foreground font-semibold"
                    : "text-foreground-secondary hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="a4-density-pill"
                    className="absolute inset-0 rounded-full bg-primary shadow-xs"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10">{option.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close preview"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-button text-foreground-secondary transition-all hover:bg-muted hover:text-foreground motion-safe:active:scale-90 sm:right-4 sm:top-1/2 sm:-translate-y-1/2"
        >
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-zinc-200/70 p-4 dark:bg-black/40 sm:p-6">
        <AnimatePresence mode="wait" initial={false}>
          {status === "loading" && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto flex aspect-[210/297] w-full max-w-[820px] items-center justify-center rounded-sm border border-glass-border bg-muted/40 shadow-[0_16px_45px_-18px_rgba(0,0,0,0.35)]"
            >
              <div className="flex flex-col items-center gap-2 text-sm text-foreground-secondary">
                <Loader2 size={22} className="animate-spin" />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={stage}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: 0.16 }}
                  >
                    {stage === "generating"
                      ? "Building A4 preview..."
                      : "Opening PDF viewer..."}
                  </motion.span>
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {status === "error" && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-card border border-glass-border bg-popover p-6 text-center"
            >
              <p className="text-sm text-foreground-secondary">
                Couldn&apos;t generate the A4 preview. Try again, or download the PDF instead.
              </p>
              <button
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
                className="rounded-button bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-all hover:opacity-90 motion-safe:active:scale-95"
              >
                Try again
              </button>
            </motion.div>
          )}

          {status === "ready" && pdf && (
            <motion.div
              key="ready"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto flex w-full max-w-[820px] flex-col gap-6"
            >
              {Array.from({ length: numPages }, (_, index) => {
                const pageNumber = index + 1;
                return (
                  <div key={pageNumber}>
                    <div className="overflow-hidden rounded-sm bg-white shadow-[0_16px_45px_-18px_rgba(0,0,0,0.55)]">
                      <PdfPageCanvas pdf={pdf} pageNumber={pageNumber} />
                    </div>
                    <p className="mt-2 text-center text-[11px] font-medium text-foreground-secondary">
                      Page {pageNumber} of {numPages}
                    </p>
                  </div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-glass-border px-4 py-2.5 text-[11px] text-foreground-secondary sm:px-5">
        <span className="hidden sm:inline">A4 · 210 × 297 mm</span>
        <div
          role="radiogroup"
          aria-label="Preview page layout"
          className="flex rounded-full border border-glass-border bg-muted/50 p-0.5 font-medium"
        >
          {(["one", "two"] as const).map((option) => {
            const isActive = layout === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setLayout(option)}
                className={cn(
                  "relative z-10 rounded-full px-2.5 py-0.5 transition-colors motion-safe:active:scale-95",
                  isActive
                    ? "text-primary-foreground font-semibold"
                    : "text-foreground-secondary hover:text-foreground"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="a4-layout-pill"
                    className="absolute inset-0 rounded-full bg-primary shadow-xs"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                  />
                )}
                <span className="relative z-10">
                  {option === "one" ? "One page" : "Two pages"}
                </span>
              </button>
            );
          })}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={pageLabel}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -2 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="text-right"
          >
            {pageLabel}
          </motion.span>
        </AnimatePresence>
      </div>
    </Dialog>
  );
}

function PdfPageCanvas({
  pdf,
  pageNumber,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    const render = async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const viewport = page.getViewport({ scale: 2 });
      const canvas = canvasRef.current;
      if (!canvas) return;

      const context = canvas.getContext("2d");
      if (!context) return;

      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);

      renderTask = page.render({ canvas, viewport });
      await renderTask.promise;
    };

    void render().catch((error: unknown) => {
      if (
        !cancelled &&
        !(error instanceof Error && error.name === "RenderingCancelledException")
      ) {
        console.error(error);
      }
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pageNumber, pdf]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`Resume page ${pageNumber}`}
      className="block h-auto w-full"
    />
  );
}
