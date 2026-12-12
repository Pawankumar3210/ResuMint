"use client";

import { ArrowUpRight, Gauge, ShieldCheck, Target } from "lucide-react";
import type { AtsAnalysis } from "@/types/ats";
import { cn } from "@/lib/utils";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AtsScoreRing, scoreLabel, scoreTextClass } from "./ats-score-ring";

const CARD_BASE =
  "ats-card group relative flex min-h-0 flex-col overflow-hidden rounded-card border border-glass-border bg-gradient-to-br from-muted/45 via-muted/20 to-primary/[0.045] p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:min-h-[150px] sm:p-4";

function CardArrow() {
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-glass-border bg-popover/60 text-foreground-secondary transition-all duration-200 group-hover:border-primary/35 group-hover:bg-primary/10 group-hover:text-primary">
      <ArrowUpRight size={14} />
    </span>
  );
}

export function AtsMatchSummary({
  analysis,
  onOpenKeywords,
  onOpenReadiness,
}: {
  analysis: AtsAnalysis;
  onOpenKeywords: () => void;
  onOpenReadiness: () => void;
}) {
  const { scores } = analysis;
  const passedChecks = analysis.readiness.filter((check) => check.status === "pass").length;

  return (
    <div className="ats-stagger grid gap-3 md:grid-cols-3">
      <button
        type="button"
        onClick={onOpenKeywords}
        className={CARD_BASE}
        aria-label={`Job Match score ${scores.jobMatch} out of 100. View keywords.`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <Target size={14} className="text-primary" />
              Job Match
            </div>
            <p className="mt-1 hidden text-[12px] leading-snug text-foreground-secondary sm:block">
              Weighted keyword coverage
            </p>
          </div>
          <div className="hidden sm:block">
            <AtsScoreRing score={scores.jobMatch} label="Job Match" size="sm" />
          </div>
          <div className="text-right sm:hidden">
            <p className={cn("font-display text-[24px] font-bold leading-none tabular-nums", scoreTextClass(scores.jobMatch))}>
              {scores.jobMatch}
            </p>
            <p className="mt-0.5 text-[9px] text-foreground-secondary">/ 100</p>
          </div>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2 pt-1 sm:mt-auto sm:pt-3">
          <p className={cn("text-[12px] font-semibold", scoreTextClass(scores.jobMatch))}>
            {scoreLabel(scores.jobMatch)}
            <span className="ml-1 font-normal text-foreground-secondary">
              · {scores.matchedKeywords}/{scores.totalKeywords} keywords
            </span>
          </p>
          <CardArrow />
        </div>
      </button>

      <button
        type="button"
        onClick={onOpenReadiness}
        className={CARD_BASE}
        aria-label={`ATS Readiness score ${scores.readiness} out of 100. Review checks.`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <ShieldCheck size={14} className="text-primary" />
              ATS Readiness
            </div>
            <p className="mt-1 hidden text-[12px] leading-snug text-foreground-secondary sm:block">
              Parser-friendly structure
            </p>
          </div>
          <div className="hidden sm:block">
            <AtsScoreRing score={scores.readiness} label="ATS Readiness" size="sm" />
          </div>
          <div className="text-right sm:hidden">
            <p className={cn("font-display text-[24px] font-bold leading-none tabular-nums", scoreTextClass(scores.readiness))}>
              {scores.readiness}
            </p>
            <p className="mt-0.5 text-[9px] text-foreground-secondary">/ 100</p>
          </div>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2 pt-1 sm:mt-auto sm:pt-3">
          <p className={cn("text-[12px] font-semibold", scoreTextClass(scores.readiness))}>
            {scoreLabel(scores.readiness)}
            <span className="ml-1 font-normal text-foreground-secondary">
              · {passedChecks}/{analysis.readiness.length} checks
            </span>
          </p>
          <CardArrow />
        </div>
      </button>

      <button
        type="button"
        onClick={onOpenKeywords}
        className={CARD_BASE}
        aria-label={`Must-have coverage ${scores.criticalMatched} of ${scores.criticalTotal}. View keywords.`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
              <Gauge size={14} className="text-primary" />
              Must-have coverage
            </div>
            <p className="mt-1 hidden text-[12px] leading-snug text-foreground-secondary sm:block">
              Critical terms found
            </p>
          </div>
          <div className="text-right">
            <p
              className={cn(
                "font-display text-[24px] font-bold leading-none tabular-nums sm:text-[27px]",
                scores.criticalTotal > 0
                  ? scoreTextClass(scores.criticalCoverage)
                  : "text-foreground-secondary"
              )}
            >
              {scores.criticalTotal > 0
                ? `${scores.criticalMatched}/${scores.criticalTotal}`
                : "—"}
            </p>
            <p className="mt-1 whitespace-nowrap text-[10px] text-foreground-secondary">
              {scores.criticalTotal > 0
                ? `${scores.criticalCoverage}% covered`
                : "No must-haves found"}
            </p>
          </div>
        </div>
        <ProgressBar value={scores.criticalCoverage} className="mt-2 h-1.5 sm:mt-auto" />
        <div className="flex items-center justify-between gap-2 pt-2">
          <p className="text-[11px] text-foreground-secondary">
            {scores.strongEvidence} backed by experience
          </p>
          <CardArrow />
        </div>
      </button>
    </div>
  );
}
