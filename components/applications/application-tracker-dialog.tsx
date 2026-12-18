"use client";

import { useMemo, useRef, useState } from "react";
import {
  Briefcase,
  CalendarClock,
  ChevronLeft,
  Download,
  Eye,
  FileJson,
  FileText,
  Link2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { useApplications } from "@/hooks/use-applications";
import { useAtsTargets } from "@/hooks/use-ats-targets";
import { MIN_ATS_JOB_DESCRIPTION_LENGTH } from "@/hooks/use-ats-analysis";
import { useResume } from "@/hooks/use-resume";
import { useToast } from "@/hooks/use-toast";
import type {
  ApplicationStage,
  JobApplication,
  JobApplicationDraft,
} from "@/types/application";
import { APPLICATION_STAGES } from "@/types/application";
import { downloadBlob } from "@/lib/download-file";
import {
  APPLICATION_STAGE_META,
  MAX_APPLICATION_IMPORT_BYTES,
  applicationImportKey,
  applicationStats,
  applicationsFilename,
  applicationsToCsv,
  createApplicationMatchSnapshot,
  createApplicationSnapshot,
  isApplicationStage,
  parseApplicationsImport,
  serializeApplications,
} from "@/utils/applications";
import { analyzeResumeAgainstJob } from "@/utils/ats/analyze";
import { buildResumePlainText } from "@/utils/plainTextExport";
import { cn } from "@/lib/utils";

const STAGE_BADGE: Record<ApplicationStage, string> = {
  saved: "border-foreground-secondary/25 bg-muted/40 text-foreground-secondary",
  applied: "border-primary/25 bg-primary/10 text-primary",
  interviewing: "border-warning/25 bg-warning/10 text-warning",
  offer: "border-success/25 bg-success/10 text-success",
  rejected: "border-error/25 bg-error/10 text-error",
  withdrawn: "border-foreground-secondary/25 bg-muted/40 text-foreground-secondary",
};

function stageFromLabel(label: string): ApplicationStage {
  return (
    APPLICATION_STAGES.find(
      (stage) => APPLICATION_STAGE_META[stage].label === label
    ) ?? "saved"
  );
}

function blankDraft(activeResumeId: string): JobApplicationDraft {
  return {
    company: "",
    role: "",
    stage: "saved",
    appliedAt: "",
    location: "",
    source: "",
    jobUrl: "",
    resumeId: activeResumeId,
    resumeName: "",
    jobDescription: "",
    notes: "",
    nextAction: "",
    nextActionDate: "",
  };
}

function draftFromApplication(application: JobApplication): JobApplicationDraft {
  return {
    company: application.company,
    role: application.role,
    stage: application.stage,
    appliedAt: application.appliedAt,
    location: application.location,
    source: application.source,
    jobUrl: application.jobUrl,
    resumeId: application.resumeId,
    resumeName: application.resumeName,
    jobDescription: application.jobDescription,
    notes: application.notes,
    nextAction: application.nextAction,
    nextActionDate: application.nextActionDate,
    ...(application.snapshot ? { snapshot: application.snapshot } : {}),
  };
}

function formatSnapshotTimestamp(value: number): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ApplicationSnapshotDialog({
  application,
  onClose,
}: {
  application: JobApplication | null;
  onClose: () => void;
}) {
  const snapshot = application?.snapshot;
  return (
    <Dialog
      open={application !== null}
      onClose={onClose}
      title="Saved Resume Snapshot"
      overlayClassName="z-[70]"
      className="max-w-2xl"
    >
      {application && snapshot ? (
        <div>
          <div className="flex items-start gap-3 pr-10">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
              <FileText size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Saved resume snapshot
              </h2>
              <p className="mt-0.5 text-sm text-foreground-secondary">
                {application.company} · {application.role}
              </p>
              <p className="mt-0.5 text-xs text-foreground-secondary">
                {snapshot.resumeName} · saved {formatSnapshotTimestamp(snapshot.capturedAt)}
              </p>
            </div>
          </div>

          {snapshot.match ? (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Job match", value: `${snapshot.match.jobMatch}%` },
                { label: "Readiness", value: `${snapshot.match.readiness}%` },
                {
                  label: "Keywords",
                  value: `${snapshot.match.matchedKeywords}/${snapshot.match.totalKeywords}`,
                },
                {
                  label: "Critical",
                  value: `${snapshot.match.criticalMatched}/${snapshot.match.criticalTotal}`,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-card border border-glass-border bg-muted/20 px-3 py-2.5"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-foreground-secondary">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-input border border-glass-border bg-muted/20 px-3 py-2 text-xs text-foreground-secondary">
              No ATS match score was saved with this snapshot.
            </p>
          )}

          <p className="mt-3 text-xs leading-relaxed text-foreground-secondary">
            This is a read-only copy saved when the snapshot was captured. Editing the linked resume
            later does not change it.
          </p>

          <div className="mt-3 max-h-[min(46vh,420px)] overflow-y-auto rounded-card border border-glass-border bg-muted/10 p-4">
            <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-foreground">
              {buildResumePlainText(snapshot.resume)}
            </pre>
          </div>

          {snapshot.jobDescription.trim() && (
            <details className="mt-3 rounded-input border border-glass-border bg-popover/60">
              <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-foreground-secondary">
                Saved job description
              </summary>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words border-t border-glass-border px-3 py-2.5 font-sans text-xs leading-relaxed text-foreground-secondary">
                {snapshot.jobDescription}
              </pre>
            </details>
          )}

          <div className="mt-4 flex justify-end">
            <Button type="button" size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-foreground-secondary">No snapshot is available for this application.</p>
      )}
    </Dialog>
  );
}

function ApplicationForm({
  initial,
  initialDraft,
  activeResumeId,
  onCancel,
  onSave,
}: {
  initial: JobApplication | null;
  initialDraft?: Partial<JobApplicationDraft> | null;
  activeResumeId: string;
  onCancel: () => void;
  onSave: (draft: JobApplicationDraft) => void;
}) {
  const { resumes } = useResume();
  const { targets } = useAtsTargets();
  const [draft, setDraft] = useState<JobApplicationDraft>(() =>
    initial
      ? draftFromApplication(initial)
      : { ...blankDraft(activeResumeId), ...(initialDraft ?? {}) }
  );
  const [companyError, setCompanyError] = useState("");
  const [roleError, setRoleError] = useState("");

  const selectedResume = resumes.find((resume) => resume.id === draft.resumeId);
  const linkedResumeName = selectedResume?.name ?? initial?.resumeName ?? "";
  const savedTarget = draft.resumeId ? targets[draft.resumeId] : undefined;

  const patch = (next: Partial<JobApplicationDraft>) => {
    setDraft((previous) => ({ ...previous, ...next }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const company = draft.company.trim();
    const role = draft.role.trim();
    if (!company) setCompanyError("Add the company name.");
    if (!role) setRoleError("Add the role title.");
    if (!company || !role) return;

    const originalResumeId = initial?.resumeId ?? initialDraft?.resumeId;
    const shouldCapture =
      selectedResume !== undefined &&
      (!draft.snapshot ||
        (originalResumeId !== undefined && originalResumeId !== draft.resumeId));

    let snapshot = draft.snapshot;
    if (shouldCapture && selectedResume) {
      const jobDescription = draft.jobDescription.trim();
      let match;
      if (jobDescription.length >= MIN_ATS_JOB_DESCRIPTION_LENGTH) {
        const analysis = analyzeResumeAgainstJob(selectedResume.data, jobDescription);
        match = createApplicationMatchSnapshot({
          jobMatch: analysis.scores.jobMatch,
          readiness: analysis.scores.readiness,
          matchedKeywords: analysis.scores.matchedKeywords,
          totalKeywords: analysis.scores.totalKeywords,
          criticalMatched: analysis.scores.criticalMatched,
          criticalTotal: analysis.scores.criticalTotal,
          roleTitle: analysis.roleTitle ?? role,
        });
      }
      snapshot = createApplicationSnapshot({
        resume: selectedResume.data,
        resumeName: linkedResumeName,
        jobDescription,
        match,
      });
    }

    onSave({
      ...draft,
      company,
      role,
      stage: isApplicationStage(draft.stage) ? draft.stage : "saved",
      resumeName: linkedResumeName,
      ...(snapshot ? { snapshot } : { snapshot: undefined }),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1 rounded-button px-2 py-1 text-xs font-medium text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
        >
          <ChevronLeft size={14} /> Applications
        </button>
        <span className="text-foreground-secondary">/</span>
        <h3 className="text-sm font-semibold text-foreground">
          {initial ? "Edit application" : "New application"}
        </h3>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Company"
          required
          value={draft.company}
          error={companyError}
          onChange={(event) => {
            patch({ company: event.target.value });
            if (companyError) setCompanyError("");
          }}
          placeholder="Acme Inc."
        />
        <Input
          label="Role"
          required
          value={draft.role}
          error={roleError}
          onChange={(event) => {
            patch({ role: event.target.value });
            if (roleError) setRoleError("");
          }}
          placeholder="Frontend Engineer"
        />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="application-stage"
            className="font-mono text-sm font-medium text-foreground"
          >
            Stage
          </label>
          <select
            id="application-stage"
            value={(APPLICATION_STAGE_META[draft.stage] ?? APPLICATION_STAGE_META.saved).label}
            onChange={(event) =>
              patch({ stage: stageFromLabel(event.target.value) })
            }
            className="h-11 w-full rounded-input border border-glass-border glass-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            {APPLICATION_STAGES.map((stage) => (
              <option
                key={stage}
                value={APPLICATION_STAGE_META[stage].label}
                className="bg-popover text-popover-foreground"
              >
                {APPLICATION_STAGE_META[stage].label} —{" "}
                {APPLICATION_STAGE_META[stage].description}
              </option>
            ))}
          </select>
        </div>
        <Input
          label="Applied date"
          optional
          type="date"
          value={draft.appliedAt}
          onChange={(event) => patch({ appliedAt: event.target.value })}
        />
        <Input
          label="Location"
          optional
          value={draft.location}
          onChange={(event) => patch({ location: event.target.value })}
          placeholder="Remote / Bengaluru"
        />
        <Input
          label="Source"
          optional
          value={draft.source}
          onChange={(event) => patch({ source: event.target.value })}
          placeholder="LinkedIn, referral, company site"
        />
        <Input
          label="Job URL"
          optional
          inputMode="url"
          value={draft.jobUrl}
          onChange={(event) => patch({ jobUrl: event.target.value })}
          placeholder="https://…"
        />
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="application-resume"
            className="font-mono text-sm font-medium text-foreground"
          >
            Linked resume
            <span className="ml-1.5 font-normal text-foreground-secondary">
              (optional)
            </span>
          </label>
          <select
            id="application-resume"
            value={draft.resumeId}
            onChange={(event) => patch({ resumeId: event.target.value })}
            className="h-11 w-full rounded-input border border-glass-border glass-surface px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
          >
            <option value="" className="bg-popover text-popover-foreground">
              No resume linked
            </option>
            {resumes.map((resume) => (
              <option
                key={resume.id}
                value={resume.id}
                className="bg-popover text-popover-foreground"
              >
                {resume.name}
              </option>
            ))}
            {draft.resumeId &&
              !resumes.some((resume) => resume.id === draft.resumeId) && (
                <option
                  value={draft.resumeId}
                  className="bg-popover text-popover-foreground"
                >
                  {initial?.resumeName || "Deleted resume"}
                </option>
              )}
          </select>
          <p className="text-xs text-foreground-secondary">
            The resume name and a read-only snapshot are saved with this application.
          </p>
          {draft.snapshot ? (
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-input border border-success/25 bg-success/10 px-2.5 py-1.5 text-[11px] text-foreground-secondary">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-success" />
                Snapshot saved {formatSnapshotTimestamp(draft.snapshot.capturedAt)}
              </span>
              <button
                type="button"
                onClick={() => patch({ snapshot: undefined })}
                className="font-medium text-primary underline-offset-2 hover:underline"
                title="Capture the current resume and job description again when this form is saved"
              >
                Recapture on save
              </button>
            </div>
          ) : (
            selectedResume && (
              <p className="text-[11px] text-foreground-secondary">
                A resume snapshot will be saved with this application.
              </p>
            )
          )}
        </div>
        <Input
          label="Next action"
          optional
          value={draft.nextAction}
          onChange={(event) => patch({ nextAction: event.target.value })}
          placeholder="Follow up with recruiter"
        />
        <Input
          label="Next action date"
          optional
          type="date"
          value={draft.nextActionDate}
          onChange={(event) => patch({ nextActionDate: event.target.value })}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Textarea
          label="Job description"
          optional
          rows={5}
          value={draft.jobDescription}
          onChange={(event) => patch({ jobDescription: event.target.value })}
          placeholder="Paste the job description to keep it with this application."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!savedTarget?.jobDescription}
            onClick={() =>
              savedTarget?.jobDescription &&
              patch({ jobDescription: savedTarget.jobDescription })
            }
            title={
              savedTarget?.jobDescription
                ? "Use the job description saved for this resume in ATS Insights"
                : "Save a target in ATS Insights first"
            }
          >
            <Link2 size={13} /> Use saved ATS target
          </Button>
          <span className="text-[11px] text-foreground-secondary">
            {savedTarget?.jobDescription
              ? "The selected resume has a saved job target."
              : "No saved target for the selected resume yet."}
          </span>
        </div>
      </div>

      <Textarea
        label="Notes"
        optional
        rows={3}
        value={draft.notes}
        onChange={(event) => patch({ notes: event.target.value })}
        placeholder="Interview notes, contacts, salary range, reminders…"
      />

      <div className="flex justify-end gap-2 border-t border-glass-border pt-4">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          {initial ? "Save changes" : "Add application"}
        </Button>
      </div>
    </form>
  );
}

export function ApplicationTrackerDialog({
  open,
  onClose,
  initialDraft,
}: {
  open: boolean;
  onClose: () => void;
  initialDraft?: Partial<JobApplicationDraft> | null;
}) {
  const {
    applications,
    hydrated,
    storageError,
    addApplication,
    addApplications,
    updateApplication,
    removeApplication,
  } = useApplications();
  const { activeResumeId } = useResume();
  const { showToast } = useToast();
  const importInputRef = useRef<HTMLInputElement>(null);

  const [view, setView] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [seed, setSeed] = useState<Partial<JobApplicationDraft> | null>(
    initialDraft ?? null
  );
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<ApplicationStage | "all">("all");
  const [deleteTarget, setDeleteTarget] = useState<JobApplication | null>(null);
  const [snapshotTarget, setSnapshotTarget] = useState<JobApplication | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setView(initialDraft ? "form" : "list");
      setEditingId(null);
      setSeed(initialDraft ?? null);
      setQuery("");
      setStageFilter("all");
      setDeleteTarget(null);
      setSnapshotTarget(null);
    } else {
      setSeed(null);
    }
  }

  const startEditing = (application: JobApplication) => {
    setEditingId(application.id);
    setSeed(null);
    setView("form");
  };

  const startNew = (nextSeed: Partial<JobApplicationDraft> | null = null) => {
    setEditingId(null);
    setSeed(nextSeed);
    setView("form");
  };

  const finishForm = () => {
    setView("list");
    setEditingId(null);
    setSeed(null);
  };

  const editing =
    applications.find((application) => application.id === editingId) ?? null;
  const stats = useMemo(() => applicationStats(applications), [applications]);
  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return applications.filter((application) => {
      if (stageFilter !== "all" && application.stage !== stageFilter) return false;
      if (!search) return true;
      return [
        application.company,
        application.role,
        application.location,
        application.source,
        application.resumeName,
        application.notes,
        application.nextAction,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);
    });
  }, [applications, query, stageFilter]);

  const handleSave = (draft: JobApplicationDraft) => {
    if (editingId) {
      updateApplication(editingId, draft);
      showToast("Application updated.", "success");
    } else {
      addApplication(draft);
      showToast("Application added to your tracker.", "success");
    }
    finishForm();
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (file.size > MAX_APPLICATION_IMPORT_BYTES) {
      showToast("That import file is too large. Use a file under 2 MB.", "error");
      return;
    }

    try {
      const drafts = parseApplicationsImport(await file.text(), file.name);
      const seen = new Set(applications.map(applicationImportKey));
      const fresh = drafts.filter((draft) => {
        const key = applicationImportKey(draft);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      if (fresh.length === 0) {
        showToast("Those applications are already in your tracker.", "error");
        return;
      }

      addApplications(fresh);
      const skipped = drafts.length - fresh.length;
      const importedLabel = fresh.length === 1 ? "application" : "applications";
      showToast(
        skipped > 0
          ? `Imported ${fresh.length} ${importedLabel} and skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}.`
          : `Imported ${fresh.length} ${importedLabel}.`,
        "success"
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Couldn't import that file.",
        "error"
      );
    }
  };

  const handleExportCsv = () => {
    if (applications.length === 0) return;
    downloadBlob(
      new Blob(["\uFEFF", applicationsToCsv(applications)], {
        type: "text/csv;charset=utf-8",
      }),
      applicationsFilename("csv")
    );
    showToast(`Exported ${applications.length} applications as CSV.`, "success");
  };

  const handleExportJson = () => {
    if (applications.length === 0) return;
    downloadBlob(
      new Blob([serializeApplications(applications)], {
        type: "application/json;charset=utf-8",
      }),
      applicationsFilename("json")
    );
    showToast(`Exported ${applications.length} applications as JSON.`, "success");
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title="Application Tracker"
        unstyled
        hideCloseButton
        className="flex h-[min(92vh,860px)] max-w-[1120px] flex-col overflow-hidden rounded-dialog border border-glass-border bg-popover p-0 text-popover-foreground shadow-2xl"
      >
        <header className="relative flex shrink-0 items-center gap-3 border-b border-glass-border px-4 py-3.5 pr-14 sm:px-6">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
            <Briefcase size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
                Application Tracker
              </h2>
              <span className="hidden items-center gap-1 rounded-chip border border-success/25 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success sm:inline-flex">
                <ShieldCheck size={11} />
                Local only
              </span>
            </div>
            <p className="truncate text-[12px] text-foreground-secondary">
              Keep every role, follow-up, and linked resume in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application tracker"
            className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-button text-foreground-secondary transition-[color,background-color,transform] duration-200 hover:bg-muted hover:text-foreground motion-safe:active:scale-95 sm:right-4"
          >
            <X size={17} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {view === "form" ? (
            <ApplicationForm
              key={editingId ?? (seed ? "new-seeded" : "new")}
              initial={editing}
              initialDraft={seed}
              activeResumeId={activeResumeId}
              onCancel={finishForm}
              onSave={handleSave}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Total", value: stats.total, badge: undefined },
                  {
                    label: "Active",
                    value: stats.active,
                    badge:
                      stats.followUpsDue > 0
                        ? `${stats.followUpsDue} due`
                        : undefined,
                  },
                  { label: "Interviews", value: stats.interviewing, badge: undefined },
                  { label: "Offers", value: stats.offers, badge: undefined },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-card border border-glass-border bg-muted/20 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-foreground-secondary">
                        {stat.label}
                      </p>
                      {stat.badge && (
                        <span className="rounded-chip border border-warning/25 bg-warning/10 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-warning">
                          {stat.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xl font-semibold tabular-nums text-foreground">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {storageError && (
                <p className="rounded-input border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                  Application changes aren&apos;t being saved. Browser storage is full
                  or unavailable.
                </p>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary"
                  />
                  <input
                    type="search"
                    aria-label="Search applications"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search company, role, notes…"
                    className="h-10 w-full rounded-input border border-glass-border glass-surface pl-9 pr-3 text-sm text-foreground placeholder:text-foreground-secondary/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,.csv,application/json,text/csv"
                    aria-label="Import applications file"
                    className="hidden"
                    onChange={handleImportFile}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => importInputRef.current?.click()}
                    title="Import applications from a ResuMint JSON or CSV export"
                  >
                    <Upload size={13} /> Import
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={applications.length === 0}
                    onClick={handleExportCsv}
                    title="Export all applications as CSV"
                  >
                    <Download size={13} /> CSV
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={applications.length === 0}
                    onClick={handleExportJson}
                    title="Export all applications as JSON"
                  >
                    <FileJson size={13} /> JSON
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => startNew()}
                  >
                    <Plus size={14} /> Add application
                  </Button>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setStageFilter("all")}
                  className={cn(
                    "shrink-0 rounded-chip border px-2.5 py-1 text-[11px] font-medium transition-colors",
                    stageFilter === "all"
                      ? "border-primary/35 bg-primary/10 text-primary"
                      : "border-glass-border text-foreground-secondary hover:text-foreground"
                  )}
                >
                  All ({applications.length})
                </button>
                {APPLICATION_STAGES.map((stage) => {
                  const count = applications.filter(
                    (application) => application.stage === stage
                  ).length;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setStageFilter(stage)}
                      className={cn(
                        "shrink-0 rounded-chip border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        stageFilter === stage
                          ? STAGE_BADGE[stage]
                          : "border-glass-border text-foreground-secondary hover:text-foreground"
                      )}
                    >
                      {APPLICATION_STAGE_META[stage].label} ({count})
                    </button>
                  );
                })}
              </div>

              {stats.followUpsDue > 0 && (
                <p className="flex items-start gap-2 rounded-input border border-warning/25 bg-warning/10 px-3 py-2 text-xs text-warning">
                  <CalendarClock size={13} className="mt-0.5 shrink-0" />
                  {stats.followUpsDue}{" "}
                  {stats.followUpsDue === 1 ? "follow-up is" : "follow-ups are"} due
                  today or earlier.
                </p>
              )}

              {!hydrated ? (
                <p className="py-12 text-center text-sm text-foreground-secondary">
                  Loading applications…
                </p>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-glass-border px-4 py-14 text-center">
                  <Briefcase size={24} className="text-foreground-secondary" />
                  <p className="text-sm font-medium text-foreground">
                    {applications.length === 0
                      ? "No applications yet"
                      : "No applications match this filter"}
                  </p>
                  <p className="max-w-sm text-xs leading-relaxed text-foreground-secondary">
                    {applications.length === 0
                      ? "Add the first role you saved or applied to. It stays on this device."
                      : "Try another stage or clear the search."}
                  </p>
                  {applications.length === 0 && (
                    <Button size="sm" onClick={() => startNew()}>
                      <Plus size={14} /> Add application
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2.5" aria-label="Job applications">
                  {filtered.map((application) => (
                    <li key={application.id}>
                      <article className="rounded-card border border-glass-border bg-muted/10 p-3.5 sm:p-4">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(application)}
                            aria-label={`Edit ${application.company} ${application.role}`}
                            className="group flex min-w-0 flex-1 items-start justify-between gap-3 rounded-button text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <span className="block min-w-0">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-[15px] font-semibold text-foreground transition-colors group-hover:text-primary">
                                  {application.company}
                                </span>
                                <span
                                  className={cn(
                                    "rounded-chip border px-2 py-0.5 text-[10px] font-medium",
                                    STAGE_BADGE[application.stage] ?? STAGE_BADGE.saved
                                  )}
                                >
                                  {(APPLICATION_STAGE_META[application.stage] ?? APPLICATION_STAGE_META.saved).label}
                                </span>
                              </span>
                              <span className="mt-0.5 block text-sm text-foreground-secondary">
                                {application.role}
                              </span>
                              <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-foreground-secondary">
                                {application.appliedAt && (
                                  <span>Applied {application.appliedAt}</span>
                                )}
                                {application.source && <span>{application.source}</span>}
                                {application.location && <span>{application.location}</span>}
                                {application.resumeName && (
                                  <span className="inline-flex items-center gap-1">
                                    <Link2 size={10} /> {application.resumeName}
                                  </span>
                                )}
                                {application.nextActionDate && (
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 font-medium",
                                      application.nextActionDate <=
                                        new Date().toISOString().slice(0, 10) &&
                                        (application.stage === "saved" ||
                                          application.stage === "applied" ||
                                          application.stage === "interviewing")
                                        ? "text-warning"
                                        : ""
                                    )}
                                  >
                                    <CalendarClock size={10} />
                                    {application.nextAction || "Follow up"} ·{" "}
                                    {application.nextActionDate}
                                  </span>
                                )}
                              </span>
                              {application.notes && (
                                <span className="mt-2 line-clamp-2 block text-xs leading-relaxed text-foreground-secondary">
                                  {application.notes}
                                </span>
                              )}
                            </span>
                            <span
                              aria-hidden="true"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-foreground-secondary transition-colors group-hover:bg-muted group-hover:text-foreground"
                            >
                              <Pencil size={14} />
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(application)}
                            aria-label={`Delete ${application.company} ${application.role}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-button text-foreground-secondary transition-colors hover:bg-error/10 hover:text-error"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <label
                            htmlFor={`stage-${application.id}`}
                            className="text-[10px] font-semibold uppercase tracking-widest text-foreground-secondary"
                          >
                            Stage
                          </label>
                          <select
                            id={`stage-${application.id}`}
                            value={application.stage}
                            onChange={(event) =>
                              updateApplication(application.id, {
                                stage: event.target.value as ApplicationStage,
                              })
                            }
                            className="h-7 rounded-button border border-glass-border bg-transparent px-2 text-[11px] font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                          >
                            {APPLICATION_STAGES.map((stage) => (
                              <option
                                key={stage}
                                value={stage}
                                className="bg-popover text-popover-foreground"
                              >
                                {APPLICATION_STAGE_META[stage].label}
                              </option>
                            ))}
                          </select>
                          {application.jobUrl && (
                            <a
                              href={application.jobUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-primary underline-offset-2 hover:underline"
                            >
                              <Link2 size={10} /> Job posting
                            </a>
                          )}
                          {application.snapshot && (
                            <button
                              type="button"
                              onClick={() => setSnapshotTarget(application)}
                              aria-label={`View saved resume snapshot for ${application.company} ${application.role}`}
                              className="inline-flex items-center gap-1 rounded-button border border-glass-border px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/5"
                            >
                              <Eye size={11} /> View snapshot
                              {application.snapshot.match
                                ? ` · ${application.snapshot.match.jobMatch}% match`
                                : ""}
                            </button>
                          )}
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </Dialog>

      <ApplicationSnapshotDialog
        application={snapshotTarget}
        onClose={() => setSnapshotTarget(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          removeApplication(deleteTarget.id);
          showToast("Application removed.", "success");
          setDeleteTarget(null);
        }}
        overlayClassName="z-[70]"
        title="Delete this application?"
        description={
          deleteTarget
            ? `${deleteTarget.company} — ${deleteTarget.role} will be removed from your tracker. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete Application"
      />
    </>
  );
}
