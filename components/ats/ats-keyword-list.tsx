"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ListPlus,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  ATS_CATEGORY_LABELS,
  ATS_CONFIDENCE_DESCRIPTIONS,
} from "@/constants/ats-taxonomy";
import { SECTION_META } from "@/constants/resume-defaults";
import { Button } from "@/components/ui/button";
import type { AtsActionStep, AtsKeyword, AtsPriority, AtsSection } from "@/types/ats";
import type { SkillItem } from "@/types/resume";
import { cn } from "@/lib/utils";
import { AtsConfidenceBadge } from "./ats-confidence-badge";

type KeywordFilter = "all" | "critical" | "preferred" | "missing" | "skills";

const FILTERS: { value: KeywordFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "critical", label: "Must-have" },
  { value: "preferred", label: "Preferred" },
  { value: "missing", label: "Missing" },
  { value: "skills", label: "Skills only" },
];

const PRIORITY_CLASSES: Record<AtsPriority, string> = {
  critical: "border-error/25 bg-error/10 text-error",
  preferred: "border-warning/25 bg-warning/10 text-warning",
  standard: "border-glass-border bg-muted/60 text-foreground-secondary",
};

const PRIORITY_LABELS: Record<AtsPriority, string> = {
  critical: "Must-have",
  preferred: "Preferred",
  standard: "Other",
};

function coverageLabel(keyword: AtsKeyword): string {
  if (keyword.coverage === "strong") return "Experience / projects";
  if (keyword.coverage === "supporting") return "Supporting sections";
  if (keyword.coverage === "skills") return "Skills only";
  return "Not found";
}

function KeywordStatusIcon({ keyword }: { keyword: AtsKeyword }) {
  if (keyword.coverage === "strong") {
    return <CheckCircle2 size={15} className="text-success" aria-label="Used in context" />;
  }
  if (keyword.coverage === "supporting") {
    return <CheckCircle2 size={15} className="text-primary" aria-label="Found in a supporting section" />;
  }
  if (keyword.coverage === "skills") {
    return <AlertTriangle size={15} className="text-warning" aria-label="Listed only as a skill" />;
  }
  return <XCircle size={15} className="text-error" aria-label="Missing" />;
}

function matchesFilter(keyword: AtsKeyword, filter: KeywordFilter): boolean {
  if (filter === "critical") return keyword.priority === "critical";
  if (filter === "preferred") return keyword.priority === "preferred";
  if (filter === "missing") return keyword.coverage === "none";
  if (filter === "skills") return keyword.coverage === "skills";
  return true;
}

function fixSectionLabel(section: AtsSection): string {
  return `Fix in ${SECTION_META[section].label}`;
}

export function AtsKeywordList({
  keywords,
  actionPlan,
  canAddSkill,
  onAddSkill,
  onJumpToSection,
}: {
  keywords: AtsKeyword[];
  actionPlan: AtsActionStep[];
  canAddSkill: (keyword: AtsKeyword) => boolean;
  onAddSkill: (keyword: AtsKeyword) => SkillItem | null;
  onJumpToSection: (section: AtsSection) => void;
}) {
  const [filter, setFilter] = useState<KeywordFilter>("all");
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmingAddId, setConfirmingAddId] = useState<string | null>(null);

  const actionByKeyword = useMemo(
    () =>
      new Map(
        actionPlan.map((step) => [
          step.keywordLabel.trim().toLowerCase(),
          step,
        ])
      ),
    [actionPlan]
  );

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return keywords.filter((keyword) => {
      if (!matchesFilter(keyword, filter)) return false;
      if (!search) return true;
      return (
        keyword.label.toLowerCase().includes(search) ||
        ATS_CATEGORY_LABELS[keyword.category].toLowerCase().includes(search) ||
        keyword.relatedSkills?.some((skill) => skill.toLowerCase().includes(search))
      );
    });
  }, [filter, keywords, query]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2.5">
        <label className="relative block">
          <span className="sr-only">Search job keywords</span>
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground-secondary"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search keywords..."
            className="h-[42px] w-full rounded-input border border-glass-border bg-transparent pl-9 pr-3 text-[13px] text-foreground transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-foreground-secondary/60 focus:border-primary focus:bg-popover/40 focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </label>

        <div className="flex flex-wrap gap-1.5" aria-label="Keyword filters">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                "rounded-chip border px-2.5 py-1.5 text-[12px] font-medium transition-[color,background-color,border-color,transform] duration-200 motion-safe:active:scale-95",
                filter === option.value
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-glass-border text-foreground-secondary hover:border-primary/30 hover:text-foreground"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <p aria-live="polite" className="text-[12px] text-foreground-secondary">
          {filtered.length} of {keywords.length} keywords
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-card border border-primary/20 bg-primary/5 px-3 py-2.5">
        <Wrench size={13} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[11px] leading-relaxed text-foreground-secondary">
          Expand a keyword to see its evidence and actions.{" "}
          <span className="font-semibold text-foreground">Fix in …</span> opens the
          builder, while <span className="font-semibold text-foreground">Add to Skills</span>{" "}
          asks for confirmation before changing your resume.
        </p>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {filtered.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="rounded-card border border-glass-border bg-muted/20 px-4 py-8 text-center text-[13px] text-foreground-secondary"
          >
            No keywords match this filter.
          </motion.div>
        ) : (
          <motion.ul
            key="list"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden rounded-card border border-glass-border"
          >
            <AnimatePresence initial={false}>
              {filtered.map((keyword, index) => {
                const isExpanded = expandedId === keyword.id;
                const actionStep = actionByKeyword.get(keyword.label.trim().toLowerCase());
                const canAdd = canAddSkill(keyword);
                const canExpand =
                  keyword.locations.length > 0 ||
                  !!keyword.jdSnippet ||
                  !!actionStep ||
                  canAdd;
                const isConfirmingAdd = confirmingAddId === keyword.id;
                const panelId = `ats-keyword-details-${keyword.id.replace(/[^a-z0-9-]/gi, "-")}`;

                return (
                  <motion.li
                    key={keyword.id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{
                      duration: 0.18,
                      delay: Math.min(index * 0.02, 0.1),
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="overflow-hidden border-b border-glass-border last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : keyword.id)}
                      aria-expanded={canExpand ? isExpanded : undefined}
                      aria-controls={canExpand ? panelId : undefined}
                      aria-label={`${isExpanded ? "Hide" : "Show"} details for ${keyword.label}`}
                      disabled={!canExpand}
                      className={cn(
                        "group flex w-full items-start gap-3 px-3.5 py-3.5 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/35 active:bg-muted/50 sm:px-4",
                        canExpand && "cursor-pointer hover:bg-muted/30",
                        !canExpand && "cursor-default"
                      )}
                    >
                      <span className="mt-0.5 shrink-0">
                        <KeywordStatusIcon keyword={keyword} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[13px] font-semibold text-foreground">
                            {keyword.label}
                          </span>
                          <span
                            className={cn(
                              "rounded-chip border px-1.5 py-0.5 text-[10px] font-medium",
                              PRIORITY_CLASSES[keyword.priority]
                            )}
                          >
                            {PRIORITY_LABELS[keyword.priority]}
                          </span>
                          <AtsConfidenceBadge confidence={keyword.confidence} />
                          <span className="text-[10px] text-foreground-secondary">
                            {keyword.frequency} {keyword.frequency === 1 ? "mention" : "mentions"}
                          </span>
                        </span>

                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-foreground-secondary">
                          <span>{ATS_CATEGORY_LABELS[keyword.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={cn(
                              keyword.coverage === "strong" && "text-success",
                              keyword.coverage === "supporting" && "text-primary",
                              keyword.coverage === "skills" && "text-warning",
                              keyword.coverage === "none" && "text-error"
                            )}
                          >
                            {coverageLabel(keyword)}
                          </span>
                          {keyword.match === "related" && keyword.matchedAlias && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Related: {keyword.matchedAlias}</span>
                            </>
                          )}
                          {keyword.relatedSkills && keyword.relatedSkills.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-primary">
                                Related in resume: {keyword.relatedSkills.join(", ")}
                              </span>
                            </>
                          )}
                        </span>
                      </span>

                      {canExpand && (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-button text-foreground-secondary transition-colors group-hover:bg-muted group-hover:text-foreground">
                          <ChevronDown
                            size={15}
                            className={cn("transition-transform duration-200", isExpanded && "rotate-180")}
                          />
                        </span>
                      )}
                    </button>

            <AnimatePresence initial={false} mode="popLayout">
                      {isExpanded && canExpand && (
                        <motion.div
                          key="details"
                          id={panelId}
                          role="region"
                          aria-label={`${keyword.label} details`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden border-t border-glass-border bg-muted/20"
                        >
                          <div className="px-3.5 py-3 sm:px-4">
                            {keyword.jdSnippet && (
                              <p className="text-[12px] leading-relaxed text-foreground-secondary">
                                <span className="font-semibold text-foreground">Job description: </span>
                                “{keyword.jdSnippet}”
                              </p>
                            )}

                            <p className="mt-2 text-[12px] leading-relaxed text-foreground-secondary">
                              <span className="font-semibold text-foreground">Evidence confidence: </span>
                              {ATS_CONFIDENCE_DESCRIPTIONS[keyword.confidence]}
                            </p>

                            {keyword.locations.length > 0 && (
                              <ul className="mt-3 space-y-2">
                                {keyword.locations.map((location, index) => (
                                  <li
                                    key={`${keyword.id}-${location.section}-${index}`}
                                    className="rounded-input border border-glass-border bg-popover/60 px-2.5 py-2"
                                  >
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
                                      <span className="font-semibold text-foreground">
                                        {location.sectionLabel}
                                      </span>
                                      {location.entryLabel && (
                                        <>
                                          <span aria-hidden="true" className="text-foreground-secondary">
                                            ·
                                          </span>
                                          <span className="text-foreground-secondary">
                                            {location.entryLabel}
                                          </span>
                                        </>
                                      )}
                                      <span className="text-foreground-secondary">
                                        {location.match === "exact" ? "Exact wording" : "Related wording"}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
                                      {location.snippet}
                                    </p>
                                  </li>
                                ))}
                              </ul>
                            )}

                            {keyword.locations.length === 0 && (
                              <p className="mt-2 text-[12px] leading-relaxed text-foreground-secondary">
                                This keyword was not found anywhere in your resume.
                                {keyword.relatedSkills && keyword.relatedSkills.length > 0
                                  ? ` Your resume does mention related skills: ${keyword.relatedSkills.join(", ")}. Only add ${keyword.label} if you have real experience with it.`
                                  : ""}
                              </p>
                            )}

                            {(actionStep || canAdd) && (
                              <div className="mt-3 flex flex-wrap gap-2 border-t border-glass-border pt-3">
                                {actionStep && (
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => onJumpToSection(actionStep.targetSection)}
                                  >
                                    {fixSectionLabel(actionStep.targetSection)}
                                    <ArrowRight size={12} />
                                  </Button>
                                )}
                                {canAdd && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmingAddId(keyword.id)}
                                    aria-expanded={isConfirmingAdd}
                                  >
                                    <ListPlus size={12} />
                                    Add to Skills
                                  </Button>
                                )}
                              </div>
                            )}

                            {isConfirmingAdd && (
                              <div className="ats-pop mt-2 rounded-input border border-primary/25 bg-primary/5 px-3 py-2.5">
                                <p className="text-[12px] leading-relaxed text-foreground-secondary">
                                  Add{" "}
                                  <span className="font-semibold text-foreground">
                                    {keyword.label}
                                  </span>{" "}
                                  to your Skills list? Only confirm if you can genuinely
                                  discuss it.
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <Button
                                    size="sm"
                                    onClick={() => {
                                      onAddSkill(keyword);
                                      setConfirmingAddId(null);
                                    }}
                                  >
                                    Add skill
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmingAddId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
