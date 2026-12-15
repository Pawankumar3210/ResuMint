"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Wrench, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SECTION_META } from "@/constants/resume-defaults";
import type { AtsReadinessCheck, AtsReadinessStatus } from "@/types/ats";
import type { SectionId } from "@/types/resume";
import { cn } from "@/lib/utils";
import { AtsScoreRing, scoreLabel, scoreTextClass } from "./ats-score-ring";

type ReadinessFilter = "all" | "attention";

const STATUS_LABELS: Record<AtsReadinessStatus, string> = {
  pass: "Pass",
  warning: "Review",
  fail: "Fix",
};

const STATUS_CLASSES: Record<AtsReadinessStatus, string> = {
  pass: "border-success/25 bg-success/10 text-success",
  warning: "border-warning/25 bg-warning/10 text-warning",
  fail: "border-error/25 bg-error/10 text-error",
};

function StatusIcon({ status }: { status: AtsReadinessStatus }) {
  if (status === "pass") {
    return <CheckCircle2 size={16} className="text-success" aria-label="Pass" />;
  }
  if (status === "warning") {
    return <AlertTriangle size={16} className="text-warning" aria-label="Review" />;
  }
  return <XCircle size={16} className="text-error" aria-label="Fix" />;
}

function fixSectionLabel(section: SectionId): string {
  return `Fix in ${SECTION_META[section].label}`;
}

export function AtsReadinessPanel({
  checks,
  score,
  onJumpToSection,
  onUseClassicLayout,
}: {
  checks: AtsReadinessCheck[];
  score: number;
  onJumpToSection: (section: SectionId) => void;
  onUseClassicLayout: () => void;
}) {
  const [filter, setFilter] = useState<ReadinessFilter>("all");
  const passed = checks.filter((check) => check.status === "pass").length;
  const attention = checks.filter((check) => check.status !== "pass");
  const visible = filter === "attention" ? attention : checks;

  return (
    <div className="ats-stagger space-y-4">
      <div className="ats-card rounded-card border border-glass-border bg-gradient-to-br from-muted/45 via-muted/20 to-primary/[0.045] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-foreground">ATS Readiness</h3>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-foreground-secondary">
              Parser-friendly structure and resume hygiene. This is separate from your Job
              Match score.
            </p>
            <p className={cn("mt-3 text-[13px] font-semibold", scoreTextClass(score))}>
              {scoreLabel(score)}
              <span className="ml-1 font-normal text-foreground-secondary">
                · {passed} of {checks.length} checks passing
              </span>
            </p>
            <ProgressBar value={score} className="mt-3 h-1.5 max-w-md" />
          </div>
          <AtsScoreRing score={score} label="ATS Readiness" size="md" />
        </div>
      </div>

      {attention.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-card border border-primary/20 bg-primary/5 px-3.5 py-3">
          <Wrench size={14} className="mt-0.5 shrink-0 text-primary" />
          <p className="text-[12px] leading-relaxed text-foreground-secondary">
            Use <span className="font-semibold text-foreground">Fix in …</span> under an
            issue to open the exact builder section. ATS Insights never changes your
            resume on its own.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" aria-label="Readiness filters">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={cn(
              "rounded-chip border px-2.5 py-1 text-[11px] font-medium transition-[color,background-color,border-color,transform] duration-200 motion-safe:active:scale-95",
              filter === "all"
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-glass-border text-foreground-secondary hover:border-primary/30 hover:text-foreground"
            )}
          >
            All checks ({checks.length})
          </button>
          <button
            type="button"
            aria-pressed={filter === "attention"}
            onClick={() => setFilter("attention")}
            className={cn(
              "rounded-chip border px-2.5 py-1 text-[11px] font-medium transition-[color,background-color,border-color,transform] duration-200 motion-safe:active:scale-95",
              filter === "attention"
                ? "border-warning/40 bg-warning/15 text-warning"
                : "border-glass-border text-foreground-secondary hover:border-warning/30 hover:text-foreground"
            )}
          >
            Needs attention ({attention.length})
          </button>
        </div>
        <p aria-live="polite" className="text-[11px] text-foreground-secondary">
          Showing {visible.length} of {checks.length}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="ats-pop flex items-start gap-2 rounded-card border border-success/25 bg-success/10 px-4 py-6">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-success" />
          <div>
            <p className="text-[13px] font-semibold text-foreground">
              Every check is passing
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
              Your resume structure looks clean and easy for a simple parser to read.
            </p>
          </div>
        </div>
      ) : (
        <ul
          key={filter}
          className="ats-stagger overflow-hidden rounded-card border border-glass-border"
        >
          {visible.map((check) => (
            <li key={check.id} className="border-b border-glass-border last:border-b-0">
              <div
                className={cn(
                  "flex items-start gap-3 px-3.5 py-3.5 transition-colors duration-200 hover:bg-muted/25 sm:px-4",
                  check.status !== "pass" && "bg-warning/[0.035]"
                )}
              >
                <span className="mt-0.5 shrink-0">
                  <StatusIcon status={check.status} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-foreground">
                      {check.label}
                    </span>
                    <span
                      className={cn(
                        "rounded-chip border px-1.5 py-0.5 text-[10px] font-medium",
                        STATUS_CLASSES[check.status]
                      )}
                    >
                      {STATUS_LABELS[check.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
                    {check.detail}
                  </p>
                  {check.suggestion && (
                    <p className="mt-1.5 text-[12px] leading-relaxed text-foreground">
                      {check.suggestion}
                    </p>
                  )}
                  {check.status !== "pass" &&
                    (check.targetSection || check.id === "layout") && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {check.targetSection && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onJumpToSection(check.targetSection!)}
                          >
                            {fixSectionLabel(check.targetSection)}
                            <ArrowRight size={12} />
                          </Button>
                        )}
                        {check.id === "layout" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={onUseClassicLayout}
                          >
                            Switch to Classic
                            <ArrowRight size={12} />
                          </Button>
                        )}
                      </div>
                    )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="text-[11px] leading-relaxed text-foreground-secondary">
        ATS software varies by employer. Treat this checklist as guidance, not a guarantee of
        passing any specific system.
      </p>
    </div>
  );
}
