"use client";

import { useMemo } from "react";
import { ArrowRight, CheckCircle2, GitCompare, Plus, Minus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { useResume } from "@/hooks/use-resume";
import { cn } from "@/lib/utils";
import { buildResumeDiff, type FieldChange, type ResumeEntryChanges } from "@/utils/resumeDiff";

function formatCreatedAt(value: number): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "when the copy was created";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function EmptyValue() {
  return <span className="italic text-foreground-secondary">Empty</span>;
}

function TextComparison({
  before,
  after,
  label,
}: {
  before: string;
  after: string;
  label?: string;
}) {
  return (
    <div className="rounded-input border border-glass-border bg-muted/20 p-3">
      {label && (
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-secondary">
          {label}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div className="rounded-lg border border-error/20 bg-error/5 px-2.5 py-2 text-xs leading-relaxed text-foreground-secondary">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-error">
            Before
          </span>
          <span className="whitespace-pre-wrap">{before || <EmptyValue />}</span>
        </div>
        <ArrowRight size={14} className="mx-auto hidden text-foreground-secondary sm:mt-6 sm:block" />
        <div className="rounded-lg border border-success/20 bg-success/5 px-2.5 py-2 text-xs leading-relaxed text-foreground">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-success">
            After
          </span>
          <span className="whitespace-pre-wrap">{after || <EmptyValue />}</span>
        </div>
      </div>
    </div>
  );
}

function FieldChangeRow({ field }: { field: FieldChange }) {
  return (
    <li className="rounded-input border border-glass-border bg-muted/15 p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-foreground-secondary">
        {field.label}
      </p>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-start">
        <div className="rounded-lg border border-error/20 bg-error/5 px-2.5 py-2 text-xs leading-relaxed text-foreground-secondary">
          <span className="whitespace-pre-wrap">{field.before || <EmptyValue />}</span>
        </div>
        <ArrowRight size={14} className="mx-auto hidden text-foreground-secondary sm:mt-2 sm:block" />
        <div className="rounded-lg border border-success/20 bg-success/5 px-2.5 py-2 text-xs leading-relaxed text-foreground">
          <span className="whitespace-pre-wrap">{field.after || <EmptyValue />}</span>
        </div>
      </div>
    </li>
  );
}

function EntryChangesCard({ entry }: { entry: ResumeEntryChanges }) {
  const statusLabel =
    entry.status === "added" ? "Added" : entry.status === "removed" ? "Removed" : "Changed";
  const statusClass =
    entry.status === "added"
      ? "border-success/30 bg-success/10 text-success"
      : entry.status === "removed"
        ? "border-error/30 bg-error/10 text-error"
        : "border-primary/30 bg-primary/10 text-primary";

  return (
    <li className="rounded-card border border-glass-border bg-muted/10 p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">{entry.label}</h4>
        <span className={cn("rounded-chip border px-2 py-0.5 text-[10px] font-medium", statusClass)}>
          {statusLabel}
        </span>
      </div>
      <div className="space-y-2.5">
        {entry.fieldChanges.length > 0 && (
          <ul className="space-y-2">
            {entry.fieldChanges.map((field) => (
              <FieldChangeRow key={field.label} field={field} />
            ))}
          </ul>
        )}
        {entry.bullets.rewritten.map((change, index) => (
          <div key={`rewritten-${index}`} className="rounded-input border border-glass-border p-2.5">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-foreground-secondary">
              Rewritten bullet
            </p>
            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-error line-through decoration-error/50">
              <Minus size={12} className="mt-0.5 shrink-0" />
              <span>{change.before}</span>
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-success">
              <Plus size={12} className="mt-0.5 shrink-0" />
              <span>{change.after}</span>
            </p>
          </div>
        ))}
        {entry.bullets.removed.length > 0 && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-error">
              Removed bullet{entry.bullets.removed.length === 1 ? "" : "s"}
            </p>
            <ul className="space-y-1">
              {entry.bullets.removed.map((line, index) => (
                <li
                  key={`removed-${index}`}
                  className="flex items-start gap-1.5 text-xs leading-relaxed text-foreground-secondary"
                >
                  <Minus size={12} className="mt-0.5 shrink-0 text-error" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {entry.bullets.added.length > 0 && (
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-success">
              Added bullet{entry.bullets.added.length === 1 ? "" : "s"}
            </p>
            <ul className="space-y-1">
              {entry.bullets.added.map((line, index) => (
                <li
                  key={`added-${index}`}
                  className="flex items-start gap-1.5 text-xs leading-relaxed text-foreground"
                >
                  <Plus size={12} className="mt-0.5 shrink-0 text-success" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </li>
  );
}

export function TailoredDiffDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { resume, resumes, activeResumeId } = useResume();
  const activeResume = resumes.find((saved) => saved.id === activeResumeId);
  const origin = activeResume?.tailoredFrom;
  const diff = useMemo(
    () => (open && origin ? buildResumeDiff(origin.baseline, resume) : null),
    [open, origin, resume]
  );

  return (
    <Dialog open={open} onClose={onClose} title="Tailored Copy Changes" className="max-w-3xl">
      <div className="pr-10">
        <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
          <GitCompare size={18} className="text-primary" />
          Tailored Copy Changes
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-foreground-secondary">
          {origin
            ? `Content changes compared with “${origin.sourceResumeName}” as it was on ${formatCreatedAt(origin.createdAt)}.`
            : "This resume does not have a saved baseline to compare against."}
        </p>
      </div>

      <div className="mt-4 max-h-[min(62vh,580px)] overflow-y-auto pr-1">
        {!origin || !diff ? (
          <div className="rounded-card border border-dashed border-glass-border px-4 py-10 text-center">
            <p className="text-sm font-medium text-foreground">No baseline available</p>
            <p className="mt-1 text-xs text-foreground-secondary">
              Create a tailored copy from ATS Insights to compare changes against the original.
            </p>
          </div>
        ) : diff.unchanged ? (
          <div className="flex flex-col items-center gap-2 rounded-card border border-success/25 bg-success/5 px-4 py-10 text-center">
            <CheckCircle2 size={24} className="text-success" />
            <p className="text-sm font-medium text-foreground">No content changes yet</p>
            <p className="max-w-md text-xs leading-relaxed text-foreground-secondary">
              This tailored copy still matches “{origin.sourceResumeName}” word for word. Edits you
              make here will appear as a before-and-after comparison.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-foreground-secondary">
              {diff.totalChanges} {diff.totalChanges === 1 ? "change" : "changes"} from the original
              resume.
            </p>

            {diff.summary && (
              <section aria-label="Summary changes">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                  Professional summary
                </h3>
                <TextComparison
                  before={diff.summary.before}
                  after={diff.summary.after}
                />
              </section>
            )}

            {(diff.skills.added.length > 0 || diff.skills.removed.length > 0) && (
              <section aria-label="Skill changes">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                  Skills
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {diff.skills.removed.map((skill) => (
                    <span
                      key={`removed-skill-${skill}`}
                      className="inline-flex items-center gap-1 rounded-chip border border-error/30 bg-error/10 px-2 py-0.5 text-xs text-error"
                    >
                      <Minus size={11} /> {skill}
                    </span>
                  ))}
                  {diff.skills.added.map((skill) => (
                    <span
                      key={`added-skill-${skill}`}
                      className="inline-flex items-center gap-1 rounded-chip border border-success/30 bg-success/10 px-2 py-0.5 text-xs text-success"
                    >
                      <Plus size={11} /> {skill}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {diff.experience.length > 0 && (
              <section aria-label="Experience changes">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                  Experience
                </h3>
                <ul className="space-y-2.5">
                  {diff.experience.map((entry) => (
                    <EntryChangesCard key={entry.id} entry={entry} />
                  ))}
                </ul>
              </section>
            )}

            {diff.projects.length > 0 && (
              <section aria-label="Project changes">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                  Projects
                </h3>
                <ul className="space-y-2.5">
                  {diff.projects.map((entry) => (
                    <EntryChangesCard key={entry.id} entry={entry} />
                  ))}
                </ul>
              </section>
            )}

            {diff.otherChanges.length > 0 && (
              <section aria-label="Other changes">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground-secondary">
                  Other changes
                </h3>
                <ul className="space-y-1.5 rounded-card border border-glass-border bg-muted/10 p-3">
                  {diff.otherChanges.map((change, index) => (
                    <li
                      key={`${change}-${index}`}
                      className="flex items-start gap-2 text-xs leading-relaxed text-foreground"
                    >
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary" />
                      {change}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
