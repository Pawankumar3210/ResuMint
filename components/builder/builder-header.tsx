"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Briefcase,
  CloudOff,
  Download,
  HardDrive,
  RefreshCw,
  ScanSearch,
  Upload,
} from "lucide-react";
import { useCompletion } from "@/hooks/use-completion";
import { useResume } from "@/hooks/use-resume";
import { useRegisterAppAction } from "@/hooks/use-app-actions";
import { useToast } from "@/hooks/use-toast";
import { isProgrammaticLoadActive } from "@/lib/programmatic-load-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ConfettiBurst } from "@/components/ui/confetti-burst";
import { AtsInsightsDialog } from "@/components/ats/ats-insights-dialog";
import { ImportResumeDialog } from "@/components/dialogs/import-resume-dialog";
import { ResumeSwitcher } from "@/components/builder/resume-switcher";
import { ApplicationTrackerDialog } from "@/components/applications/application-tracker-dialog";
import type { JobApplicationDraft } from "@/types/application";

export function BuilderHeader() {
  const { percentage } = useCompletion();
  const {
    hydrated,
    resumes,
    storageError,
    downloadBackup,
    externalResumeUpdate,
    loadExternalResumeUpdate,
    keepLocalResumeVersion,
  } = useResume();
  const [importOpen, setImportOpen] = useState(false);
  const [atsInsightsOpen, setAtsInsightsOpen] = useState(false);
  const [applicationsOpen, setApplicationsOpen] = useState(false);
  const [applicationSeed, setApplicationSeed] =
    useState<Partial<JobApplicationDraft> | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const { showToast } = useToast();
  const previousPercentage = useRef<number | null>(null);

  const openApplicationTracker = (seed: Partial<JobApplicationDraft> | null = null) => {
    setApplicationSeed(seed);
    setApplicationsOpen(true);
  };

  useRegisterAppAction("openImportDialog", () => setImportOpen(true));
  useRegisterAppAction("openAtsInsights", () => setAtsInsightsOpen(true));
  useRegisterAppAction("openApplicationTracker", () => openApplicationTracker());

  const handleBackup = () => {
    try {
      downloadBackup();
      showToast(`Backup of ${resumes.length} ${resumes.length === 1 ? "resume" : "resumes"} downloaded`, "success");
    } catch {
      showToast("Couldn't create the backup. Try again.", "error");
    }
  };

  // Celebrate only a genuine transition into 100% during this session --
  // never on initial mount, even if the resume (e.g. restored from a
  // previous session, or freshly demo-loaded/imported) is already
  // complete when this component first renders. Also never when a demo
  // or imported resume reaches 100% -- see programmatic-load-state's doc
  // comment -- since the person didn't actually finish writing anything
  // themselves.
  useEffect(() => {
    const previous = previousPercentage.current;
    previousPercentage.current = percentage;

    if (previous === null) return; // first observation -- nothing to compare against yet
    if (percentage === 100 && previous < 100 && !isProgrammaticLoadActive()) {
      setShowConfetti(true);
      showToast("Resume Complete! 🎉", "success");
      const timer = setTimeout(() => setShowConfetti(false), 900);
      return () => clearTimeout(timer);
    }
  }, [percentage, showToast]);

  return (
    <div className="flex flex-col gap-4 border-b border-glass-border px-5 py-5">
      <div className="@container flex flex-wrap items-center justify-between gap-x-1 gap-y-3 @min-[512px]:gap-x-3">
        <h2 className="min-w-0 truncate font-mono text-sm font-semibold tracking-tight text-foreground @min-[512px]:text-base">
          <motion.span
            initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.5, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="inline-block"
          >
            Resume Builder
          </motion.span>
        </h2>
        <div className="flex w-full max-w-full flex-wrap items-center justify-end gap-1.5 sm:ml-auto sm:w-auto @min-[420px]:gap-0.5 @min-[500px]:gap-1 @min-[576px]:gap-1.5">
          <button
            type="button"
            onClick={() => setAtsInsightsOpen(true)}
            aria-label="Open ATS Insights"
            title="Compare your resume with a job description"
            className="flex shrink-0 items-center gap-2 rounded-button border border-primary/35 bg-primary/5 px-2 py-2 text-xs font-medium text-foreground transition-all duration-200 hover:border-primary/55 hover:bg-primary/10 hover:text-primary hover:shadow-[0_0_24px_-2px_var(--color-primary)] focus-visible:ring-2 focus-visible:ring-primary/40 motion-safe:active:scale-95 @min-[576px]:px-4 @min-[576px]:text-sm sm:hover:shadow-[0_0_28px_-2px_var(--color-primary)]"
          >
            <ScanSearch
              size={15}
              className="@min-[420px]:hidden @min-[470px]:block sm:h-4 sm:w-4"
            />
            <span className="hidden @min-[390px]:inline">ATS Insights</span>
          </button>
          <button
            type="button"
            onClick={() => openApplicationTracker()}
            aria-label="Open application tracker"
            title="Track job applications and follow-ups"
            className="flex shrink-0 items-center gap-1.5 rounded-button border border-glass-border px-2 py-2 text-xs font-medium text-foreground transition-all duration-200 hover:border-primary/35 hover:bg-primary/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 motion-safe:active:scale-95 @min-[576px]:px-3 @min-[576px]:text-sm"
          >
            <Briefcase size={15} className="@min-[420px]:hidden @min-[470px]:block" />
            <span className="hidden @min-[420px]:inline">Applications</span>
          </button>
          <ResumeSwitcher />
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            aria-label="Import resume"
            className="flex shrink-0 items-center gap-1.5 rounded-button px-3 py-1.5 text-xs font-medium text-foreground transition-all hover:bg-muted hover:text-foreground motion-safe:active:scale-95 @min-[420px]:px-2 @min-[576px]:px-3"
          >
            <Upload size={13} />
            <span className="hidden sm:inline">Import Resume</span>
          </button>
        </div>
      </div>

      <div className="relative flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono text-foreground-secondary">Resume Completion</span>
          <span className="font-medium tabular-nums text-foreground">{percentage}%</span>
        </div>
        <ProgressBar value={percentage} />
        {showConfetti && <ConfettiBurst />}
      </div>

      <div aria-live="polite" className="min-h-4">
        {externalResumeUpdate ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-input border border-warning/35 bg-warning/10 px-3 py-2.5 text-[11px] text-foreground sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex items-start gap-1.5">
              <RefreshCw size={12} className="mt-0.5 shrink-0 text-warning" />
              <span>
                Another tab saved{" "}
                <strong className="font-semibold">
                  {externalResumeUpdate.changedResumes.length > 0
                    ? externalResumeUpdate.changedResumes.map((resume) => resume.name).join(", ")
                    : "your resumes"}
                </strong>. Choose which version to keep before editing again.
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 pl-4 sm:pl-0">
              <button
                type="button"
                onClick={() => {
                  keepLocalResumeVersion();
                  showToast("This tab's version was kept.", "success");
                }}
                className="rounded-button px-2 py-1 font-medium text-foreground-secondary underline underline-offset-2 transition-colors hover:bg-muted hover:text-foreground"
              >
                Keep this tab
              </button>
              <button
                type="button"
                onClick={() => {
                  loadExternalResumeUpdate();
                  showToast("Loaded the other tab's latest changes.", "success");
                }}
                className="rounded-button border border-warning/40 bg-warning/10 px-2 py-1 font-semibold text-warning transition-colors hover:bg-warning/20"
              >
                Load other tab
              </button>
            </span>
          </div>
        ) : storageError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-error"
          >
            <span className="flex items-center gap-1.5">
              <CloudOff size={12} className="shrink-0" />
              Changes aren&apos;t being saved — browser storage is full or unavailable.
            </span>
            <button
              type="button"
              onClick={handleBackup}
              className="flex items-center gap-1 rounded-button px-1.5 py-0.5 font-medium underline underline-offset-2 transition-colors hover:bg-error/10 motion-safe:active:scale-95"
            >
              <Download size={11} /> Back up now
            </button>
          </div>
        ) : hydrated ? (
          <span className="flex items-center gap-1.5 text-[11px] text-foreground-secondary">
            <HardDrive size={12} className="shrink-0" />
            Saved locally on this device
          </span>
        ) : null}
      </div>

      <ImportResumeDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <AtsInsightsDialog
        open={atsInsightsOpen}
        onClose={() => setAtsInsightsOpen(false)}
        onTrackApplication={(draft) => {
          setAtsInsightsOpen(false);
          openApplicationTracker(draft);
        }}
      />
      <ApplicationTrackerDialog
        open={applicationsOpen}
        onClose={() => {
          setApplicationsOpen(false);
          setApplicationSeed(null);
        }}
        initialDraft={applicationSeed}
      />
    </div>
  );
}
