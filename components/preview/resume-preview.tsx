"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Minus, Plus, Maximize2, Minimize2 } from "lucide-react";
import { useResume } from "@/hooks/use-resume";
import { useDemoResume } from "@/hooks/use-demo-resume";
import { useToast } from "@/hooks/use-toast";
import { useRegisterAppAction } from "@/hooks/use-app-actions";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { preloadA4PreviewAssets } from "@/utils/a4Preview";
import { PreviewToolbar } from "./preview-toolbar";
import { ResumePaper, RESUME_PAPER_WIDTH_PX } from "./resume-paper";
import { PagePreviewDialog } from "./page-preview-dialog";
import { DownloadDialog } from "@/components/dialogs/download-dialog";
import { SuccessDialog } from "@/components/dialogs/success-dialog";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { TailoredDiffDialog } from "@/components/checks/tailored-diff-dialog";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.15;
const PREVIEW_UI_KEY = "resumint:preview-ui:v1";

interface PreviewUiState {
  zoomLevel: number;
  scrollTop: number;
  scrollLeft: number;
}

const EMPTY_PREVIEW_UI: Record<string, PreviewUiState> = {};
const UNSAFE_PREVIEW_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, +value.toFixed(2)));
}

function normalizePreviewUi(loaded: unknown): Record<string, PreviewUiState> {
  if (!loaded || typeof loaded !== "object" || Array.isArray(loaded)) {
    return EMPTY_PREVIEW_UI;
  }

  const normalized: Record<string, PreviewUiState> = {};
  for (const [resumeId, value] of Object.entries(loaded)) {
    if (
      UNSAFE_PREVIEW_KEYS.has(resumeId) ||
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {
      continue;
    }
    const state = value as Partial<PreviewUiState>;
    normalized[resumeId] = {
      zoomLevel:
        typeof state.zoomLevel === "number" && Number.isFinite(state.zoomLevel)
          ? clampZoom(state.zoomLevel)
          : 1,
      scrollTop:
        typeof state.scrollTop === "number" && Number.isFinite(state.scrollTop)
          ? Math.max(0, state.scrollTop)
          : 0,
      scrollLeft:
        typeof state.scrollLeft === "number" && Number.isFinite(state.scrollLeft)
          ? Math.max(0, state.scrollLeft)
          : 0,
    };
  }
  return normalized;
}

/**
 * No debounce, no loading state -- resume comes straight from context and
 * React re-renders ResumePaper on every keystroke made anywhere in the
 * builder. ResumePaper itself always renders the full resume shape
 * (real content where present, muted placeholder examples where not),
 * so there's no jarring swap between "empty state" and "real resume" --
 * filling in one field only ever changes that one field.
 */
export function ResumePreview() {
  const { resume, clearResume, activeResumeId } = useResume();
  const { loadDemoResume } = useDemoResume();
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();
  const {
    value: previewUi,
    setValue: setPreviewUi,
    hydrated: previewUiHydrated,
  } = useLocalStorage<Record<string, PreviewUiState>>(
    PREVIEW_UI_KEY,
    EMPTY_PREVIEW_UI,
    normalizePreviewUi
  );

  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadInitialLayout, setDownloadInitialLayout] = useState<"one" | "two">("one");
  const [successOpen, setSuccessOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [pagePreviewOpen, setPagePreviewOpen] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [downloadedFilename, setDownloadedFilename] = useState<string | null>(null);

  const openDownloadDialog = (initialLayout: "one" | "two") => {
    setDownloadInitialLayout(initialLayout);
    setDownloadOpen(true);
  };

  // Exposes these actions to the Command Palette / keyboard shortcuts.
  useRegisterAppAction("openDownloadDialog", () => openDownloadDialog("one"));
  useRegisterAppAction("requestClearResume", () => setClearConfirmOpen(true));
  useRegisterAppAction("loadDemoResume", () => {
    loadDemoResume().then(() => showToast("Demo Loaded", "success"));
  });

  const availableWidthRef = useRef<HTMLDivElement>(null);
  const paperWrapperRef = useRef<HTMLDivElement>(null);
  const restoredPreviewRef = useRef<string | null>(null);
  const previewScrollTimerRef = useRef<number | null>(null);
  const lastNaturalHeightRef = useRef<{
    resumeId: string;
    height: number;
  } | null>(null);
  const { scale: fitScale, naturalHeight, availableHeight } = useShrinkToFit(
    availableWidthRef,
    paperWrapperRef,
    RESUME_PAPER_WIDTH_PX
  );

  const updatePreviewUi = useCallback(
    (patch: Partial<PreviewUiState>) => {
      if (!activeResumeId || !previewUiHydrated) return;

      setPreviewUi((previous) => {
        const current = previous[activeResumeId] ?? {
          zoomLevel: 1,
          scrollTop: 0,
          scrollLeft: 0,
        };
        const next = { ...current, ...patch };
        if (
          current.zoomLevel === next.zoomLevel &&
          current.scrollTop === next.scrollTop &&
          current.scrollLeft === next.scrollLeft
        ) {
          return previous;
        }
        return { ...previous, [activeResumeId]: next };
      });
    },
    [activeResumeId, previewUiHydrated, setPreviewUi]
  );

  // Calculates the zoom scale factor needed to fit the ENTIRE resume height & width
  // inside the mobile viewport without scrolling.
  const fitPageZoom =
    availableHeight > 0 && naturalHeight > 0 && fitScale > 0
      ? Math.min(1, Math.max(MIN_ZOOM, (availableHeight - 32) / (naturalHeight * fitScale)))
      : 1;

  // Mobile-only manual zoom, layered on top of the automatic fit-to-width
  // scale -- 1 means "fit to width".
  // Resets to 1 whenever the resume's natural size changes.
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isPinching, setIsPinching] = useState(false);
  const [prevNaturalHeight, setPrevNaturalHeight] = useState(naturalHeight);
  if (naturalHeight !== prevNaturalHeight) {
    setPrevNaturalHeight(naturalHeight);
    setZoomLevel(1);
  }

  const zoomLevelRef = useRef(zoomLevel);
  useEffect(() => {
    zoomLevelRef.current = zoomLevel;
  }, [zoomLevel]);

  const applyZoom = useCallback(
    (next: number) => {
      const clamped = clampZoom(next);
      setZoomLevel(clamped);
      updatePreviewUi({ zoomLevel: clamped });
    },
    [updatePreviewUi]
  );

  useEffect(() => {
    if (!previewUiHydrated || naturalHeight <= 0) return;
    if (restoredPreviewRef.current === activeResumeId) return;
    restoredPreviewRef.current = activeResumeId;

    const saved = previewUi[activeResumeId];
    if (!saved) return;

    if (Number.isFinite(saved.zoomLevel)) {
      // Restoring a saved external value is the one-time sync this effect exists for.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setZoomLevel(clampZoom(saved.zoomLevel));
    }

    const top = saved.scrollTop ?? 0;
    const left = saved.scrollLeft ?? 0;
    if (top === 0 && left === 0) return;

    const timer = window.setTimeout(() => {
      availableWidthRef.current?.scrollTo({ top, left, behavior: "auto" });
    }, 360);
    return () => window.clearTimeout(timer);
  }, [activeResumeId, naturalHeight, previewUi, previewUiHydrated]);

  useEffect(() => {
    if (!previewUiHydrated || naturalHeight <= 0 || !activeResumeId) return;

    const last = lastNaturalHeightRef.current;
    if (!last || last.resumeId !== activeResumeId) {
      lastNaturalHeightRef.current = {
        resumeId: activeResumeId,
        height: naturalHeight,
      };
      return;
    }

    if (last.height !== naturalHeight) {
      lastNaturalHeightRef.current = {
        resumeId: activeResumeId,
        height: naturalHeight,
      };
      updatePreviewUi({ zoomLevel: 1 });
    }
  }, [
    activeResumeId,
    naturalHeight,
    previewUiHydrated,
    updatePreviewUi,
  ]);

  useEffect(
    () => () => {
      if (previewScrollTimerRef.current !== null) {
        window.clearTimeout(previewScrollTimerRef.current);
      }
    },
    []
  );

  const handlePreviewScroll = useCallback(() => {
    if (!previewUiHydrated) return;

    const container = availableWidthRef.current;
    if (!container) return;

    const top = container.scrollTop;
    const left = container.scrollLeft;
    if (previewScrollTimerRef.current !== null) {
      window.clearTimeout(previewScrollTimerRef.current);
    }
    previewScrollTimerRef.current = window.setTimeout(() => {
      previewScrollTimerRef.current = null;
      updatePreviewUi({ scrollTop: top, scrollLeft: left });
    }, 180);
  }, [previewUiHydrated, updatePreviewUi]);

  // Touch pinch-to-zoom: scopes pinch gestures to ONLY zoom the resume canvas,
  // preventing the browser from zooming the entire page chrome.
  useEffect(() => {
    const container = availableWidthRef.current;
    if (!container) return;

    let initialDistance = 0;
    let initialZoom = 1;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        setIsPinching(true);
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        initialDistance = Math.hypot(dx, dy);
        initialZoom = zoomLevelRef.current;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && initialDistance > 0) {
        e.preventDefault(); // Prevents zooming the whole browser webpage
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / initialDistance;
        setZoomLevel(clampZoom(initialZoom * ratio));
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        if (initialDistance > 0) {
          updatePreviewUi({ zoomLevel: zoomLevelRef.current });
        }
        initialDistance = 0;
        setIsPinching(false);
      }
    };

    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
    };
  }, [updatePreviewUi]);

  const effectiveScale = fitScale * zoomLevel;
  const scaledWidth = RESUME_PAPER_WIDTH_PX * effectiveScale;
  const scaledHeight = naturalHeight * effectiveScale;

  const isFitPage = Math.abs(zoomLevel - fitPageZoom) < 0.04;
  const isFitWidth = Math.abs(zoomLevel - 1) < 0.04;

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-4 overflow-hidden p-3 sm:p-6">
      <PreviewToolbar
        onDownloadClick={() => openDownloadDialog("one")}
        onClearClick={() => setClearConfirmOpen(true)}
        onPreviewClick={() => setPagePreviewOpen(true)}
        onDiffClick={() => setDiffOpen(true)}
      />

      {/* Two nested wrappers implement "shrink to fit" -- the resume
          paper itself always renders at its fixed natural width
          (RESUME_PAPER_WIDTH_PX) so its own text wrapping and page-break
          math never change with panel size; this wrapper scales the
          whole thing down visually with CSS `transform` when the panel is
          narrower than that.
          Scoping zoom to just this scrollable area keeps everything else
          (navbar, toolbar, tabs) at a normal, tap-friendly scale. */}
      <div
        ref={availableWidthRef}
        onScroll={handlePreviewScroll}
        className="min-h-0 flex-1 overflow-auto overscroll-auto"
        style={{ touchAction: "pan-x pan-y" }}
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="resume-scale-outer mx-auto"
          style={{ width: scaledWidth || undefined, height: scaledHeight || undefined }}
        >
          <div
            ref={paperWrapperRef}
            className="resume-scale-wrapper rounded-card shadow-[0_20px_60px_-15px_rgba(0,0,0,0.4)]"
            style={{
              width: RESUME_PAPER_WIDTH_PX,
              transformOrigin: "top left",
              transform: `scale(${effectiveScale})`,
              transition:
                prefersReducedMotion || isPinching
                  ? "none"
                  : "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)",
              willChange: "transform",
            }}
          >
            <ResumePaper resume={resume} />
          </div>
        </motion.div>
      </div>

      {/* Mobile-only floating zoom control -- allows zooming in/out and snapping
          between "Fit Entire Page" (to see the whole resume at once) and "Fit Width". */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex justify-center lg:hidden">
        <div className="glass-surface pointer-events-auto flex items-center gap-1 rounded-full border border-glass-border p-1 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => applyZoom(zoomLevel - ZOOM_STEP)}
            disabled={zoomLevel <= MIN_ZOOM}
            aria-label="Zoom out resume"
            title="Zoom out"
            className="flex h-8 w-8 items-center justify-center rounded-full text-foreground-secondary transition-all hover:bg-muted hover:text-foreground motion-safe:active:scale-90 disabled:pointer-events-none disabled:opacity-30"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            onClick={() => applyZoom(isFitPage ? 1 : fitPageZoom)}
            aria-label={isFitPage ? "Fit resume to width" : "Fit entire resume on screen"}
            title={isFitPage ? "Fit to Width" : "Fit Entire Resume on Screen"}
            className="flex h-8 min-w-[5rem] items-center justify-center gap-1 rounded-full px-2.5 text-xs font-medium text-foreground transition-all hover:bg-muted motion-safe:active:scale-95"
          >
            {isFitPage ? (
              <span className="flex items-center gap-1 text-[11px] font-semibold text-primary">
                <Minimize2 size={12} /> Fit Page
              </span>
            ) : isFitWidth ? (
              <span className="flex items-center gap-1 text-[11px] text-foreground-secondary hover:text-foreground">
                <Maximize2 size={12} /> Fit Width
              </span>
            ) : (
              <span className="text-[11px] font-medium tabular-nums text-primary">
                {Math.round(zoomLevel * 100)}%
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => applyZoom(zoomLevel + ZOOM_STEP)}
            disabled={zoomLevel >= MAX_ZOOM}
            aria-label="Zoom in resume"
            title="Zoom in"
            className="flex h-8 w-8 items-center justify-center rounded-full text-foreground-secondary transition-all hover:bg-muted hover:text-foreground motion-safe:active:scale-90 disabled:pointer-events-none disabled:opacity-30"
          >
            <Plus size={15} />
          </button>
          <div className="h-4 w-[1px] bg-border/60 mx-0.5" />
          <button
            type="button"
            onClick={() => setPagePreviewOpen(true)}
            onPointerEnter={() => void preloadA4PreviewAssets()}
            onPointerDown={() => void preloadA4PreviewAssets()}
            onFocus={() => void preloadA4PreviewAssets()}
            aria-label="Open A4 preview"
            title="A4 preview"
            className="flex h-8 w-8 items-center justify-center rounded-full text-primary transition-all hover:bg-muted motion-safe:active:scale-90"
          >
            <Maximize2 size={14} />
          </button>
        </div>
      </div>

      <PagePreviewDialog
        open={pagePreviewOpen}
        onClose={() => setPagePreviewOpen(false)}
        onDownloadClick={(layout) => openDownloadDialog(layout)}
        resume={resume}
      />

      <DownloadDialog
        open={downloadOpen}
        initialLayout={downloadInitialLayout}
        onClose={() => setDownloadOpen(false)}
        onDownloaded={(filename) => {
          setDownloadedFilename(filename);
          setDownloadOpen(false);
          setSuccessOpen(true);
          showToast("Resume Downloaded", "success");
        }}
      />
      <TailoredDiffDialog
        open={diffOpen}
        onClose={() => setDiffOpen(false)}
      />
      <SuccessDialog
        open={successOpen}
        onClose={() => setSuccessOpen(false)}
        filename={downloadedFilename}
      />
      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          clearResume();
          showToast("Resume Cleared");
        }}
        title="Clear Resume?"
        description="This removes everything you've entered. This can't be undone."
        confirmLabel="Clear Resume"
      />
    </div>
  );
}

/**
 * Measures `containerRef`'s available width & height and `contentRef`'s natural
 * (unscaled) size, and returns the CSS `transform: scale()` factor that
 * shrinks `contentRef` down to fit within that width, plus dimensions so callers
 * can compute scaled footprints or "fit whole page" scaling factors.
 */
function useShrinkToFit(
  containerRef: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null>,
  naturalWidth: number
): { scale: number; naturalHeight: number; availableHeight: number } {
  const [scale, setScale] = useState(1);
  const [naturalHeight, setNaturalHeight] = useState(0);
  const [availableHeight, setAvailableHeight] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const content = contentRef.current;
    if (!container || !content) return;

    const compute = () => {
      const availableWidth = container.clientWidth;
      const height = container.clientHeight;
      const nextScale = availableWidth > 0 ? Math.min(1, availableWidth / naturalWidth) : 1;
      setScale(nextScale);
      setAvailableHeight(height);
      setNaturalHeight(content.scrollHeight);
    };

    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(container);
    observer.observe(content);
    return () => observer.disconnect();
  }, [containerRef, contentRef, naturalWidth]);

  return { scale, naturalHeight, availableHeight };
}
