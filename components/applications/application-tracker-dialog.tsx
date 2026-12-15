"use client";

import { useMemo, useState } from "react";
import {
  Briefcase,
  CalendarClock,
  ChevronLeft,
  Download,
  FileJson,
  Link2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { useApplications } from "@/hooks/use-applications";
import { useAtsTargets } from "@/hooks/use-ats-targets";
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
  applicationStats,
  applicationsFilename,
  applicationsToCsv,
  serializeApplications,
} from "@/utils/applications";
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
  };
}

function ApplicationForm({
  initial,
  activeResumeId,
  onCancel,
  onSave,
}: {
  initial: JobApplication | null;
  activeResumeId: string;
  onCancel: () => void;
  onSave: (draft: JobApplicationDraft) => void;
}) {
  const { resumes } = useResume();
  const { targets } = useAtsTargets();
  const [draft, setDraft] = useState<JobApplicationDraft>(() =>
    initial ? draftFromApplication(initial) : blankDraft(activeResumeId)
  );
  const [companyError, setCompanyError] = useState("");
  const [roleError, setRoleError] = useState("");

  const linkedResumeName =
    resumes.find((resume) => resume.id === draft.resumeId)?.name ??
    initial?.resumeName ??
    "";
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

    onSave({
      ...draft,
      company,
      role,
      resumeName: linkedResumeName,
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
            value={APPLICATION_STAGE_META[draft.stage].label}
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
            The resume name is saved with this application.
          </p>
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
}: {
  open: boolean;
  onClose: () => void;
}) {
  const {
    applications,
    hydrated,
    storageError,
    addApplication,
    updateApplication,
    removeApplication,
  } = useApplications();
  const { activeResumeId } = useResume();
  const { showToast } = useToast();

  const [view, setView] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<ApplicationStage | "all">("all");
  const [deleteTarget, setDeleteTarget] = useState<JobApplication | null>(null);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setView("list");
      setEditingId(null);
      setQuery("");
      setStageFilter("all");
      setDeleteTarget(null);
    }
  }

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
    setView("list");
    setEditingId(null);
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
              key={editingId ?? "new"}
              initial={editing}
              activeResumeId={activeResumeId}
              onCancel={() => {
                setView("list");
                setEditingId(null);
              }}
              onSave={handleSave}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: "Total", value: stats.total },
                  { label: "Active", value: stats.active },
                  { label: "Interviews", value: stats.interviewing },
                  { label: "Offers", value: stats.offers },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-card border border-glass-border bg-muted/20 px-3 py-2.5"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-foreground-secondary">
                      {stat.label}
                    </p>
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
                    onClick={() => {
                      setEditingId(null);
                      setView("form");
                    }}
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
                    <Button size="sm" onClick={() => setView("form")}>
                      <Plus size={14} /> Add application
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="space-y-2.5" aria-label="Job applications">
                  {filtered.map((application) => (
                    <li key={application.id}>
                      <article className="rounded-card border border-glass-border bg-muted/10 p-3.5 sm:p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-[15px] font-semibold text-foreground">
                                {application.company}
                              </h3>
                              <span
                                className={cn(
                                  "rounded-chip border px-2 py-0.5 text-[10px] font-medium",
                                  STAGE_BADGE[application.stage]
                                )}
                              >
                                {APPLICATION_STAGE_META[application.stage].label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-sm text-foreground-secondary">
                              {application.role}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(application.id);
                                setView("form");
                              }}
                              aria-label={`Edit ${application.company} ${application.role}`}
                              className="flex h-8 w-8 items-center justify-center rounded-button text-foreground-secondary transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(application)}
                              aria-label={`Delete ${application.company} ${application.role}`}
                              className="flex h-8 w-8 items-center justify-center rounded-button text-foreground-secondary transition-colors hover:bg-error/10 hover:text-error"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-foreground-secondary">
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
                        </div>

                        {application.notes && (
                          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground-secondary">
                            {application.notes}
                          </p>
                        )}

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
