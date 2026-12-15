"use client";

import { AlertTriangle, CheckCircle2, ScanSearch, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";

export function AtsJobDescriptionPanel({
  jobDescription,
  onChange,
  onAnalyze,
  onClear,
  analysis,
  error,
  isStale,
  minLength,
}: {
  jobDescription: string;
  onChange: (value: string) => void;
  onAnalyze: () => void;
  onClear: () => void;
  analysis: boolean;
  error: string | null;
  isStale: boolean;
  minLength: number;
}) {
  const trimmed = jobDescription.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const length = trimmed.length;
  const ready = length >= minLength;
  const progress = minLength > 0 ? Math.min(100, (length / minLength) * 100) : 0;

  return (
    <section className="rounded-card border border-glass-border bg-muted/20 p-4 shadow-[inset_0_1px_0_color-mix(in_srgb,var(--color-glass-highlight)_35%,transparent)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
            Job description
          </h3>
          <p className="mt-0.5 text-[12px] text-foreground-secondary">
            Paste the role&apos;s requirements, responsibilities, or skills.
          </p>
        </div>
        <span className="rounded-chip border border-glass-border bg-popover/50 px-2.5 py-1 text-[11px] tabular-nums text-foreground-secondary">
          {words} {words === 1 ? "word" : "words"}
        </span>
      </div>

      <label htmlFor="ats-job-description" className="sr-only">
        Job description
      </label>
      <textarea
        id="ats-job-description"
        value={jobDescription}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Paste the job description here…"
        className="mt-4 min-h-[190px] w-full resize-y rounded-input border border-glass-border bg-background/35 px-4 py-3 text-[13px] leading-relaxed text-foreground placeholder:text-foreground-secondary/60 transition-[border-color,box-shadow,background-color] duration-200 focus:border-primary focus:bg-background/50 focus:outline-none focus:ring-2 focus:ring-primary/25 lg:min-h-[210px]"
      />

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <ProgressBar value={progress} className="h-1.5 min-w-32 flex-1" />
        <span
          className={`flex items-center gap-1 text-[11px] ${
            ready ? "text-success" : "text-foreground-secondary"
          }`}
        >
          {ready && <CheckCircle2 size={12} />}
          {ready
            ? `${length.toLocaleString()} characters`
            : `${minLength.toLocaleString()} character minimum`}
        </span>
      </div>

      {error && (
        <p className="ats-pop mt-3 flex items-start gap-2 rounded-input border border-error/25 bg-error/10 px-3 py-2 text-[12px] text-error">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      {isStale && !error && (
        <p className="ats-pop mt-3 flex items-start gap-2 rounded-input border border-warning/25 bg-warning/10 px-3 py-2 text-[12px] text-warning">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          The job description changed. Re-analyze to refresh these results.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          onClick={onAnalyze}
          disabled={jobDescription.trim().length === 0}
          className="min-w-36 flex-1 sm:flex-none"
        >
          <ScanSearch size={14} />
          {analysis ? "Re-analyze match" : "Analyze match"}
        </Button>
        {(jobDescription.length > 0 || analysis) && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear job description
          </Button>
        )}
        <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-foreground-secondary sm:flex">
          <ShieldCheck size={12} className="text-success" />
          Stays in this browser
        </span>
      </div>
    </section>
  );
}
