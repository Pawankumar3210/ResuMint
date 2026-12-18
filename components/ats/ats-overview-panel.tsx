"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  Gauge,
  GraduationCap,
  Info,
  Lightbulb,
  ListPlus,
  Minus,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollapsibleReveal } from "@/components/ui/collapsible-reveal";
import type {
  AtsActionStep,
  AtsAnalysis,
  AtsCheckpoint,
  AtsKeyword,
  AtsRequirementCheck,
  AtsSection,
  AtsSuggestion,
} from "@/types/ats";
import type { SkillCategoryConfig, SkillItem } from "@/types/resume";
import { cn } from "@/lib/utils";
import { resolveSkillCategoryForKeyword } from "@/utils/ats/keyword-actions";
import { buildAtsProgressComparison } from "@/utils/ats/progress";
import { AtsConfidenceBadge } from "./ats-confidence-badge";

const CARD_CLASS = "ats-card rounded-card border border-glass-border bg-muted/20 p-4 sm:p-5";

function suggestionToneClass(tone: AtsSuggestion["tone"]): string {
  if (tone === "critical") return "text-error";
  if (tone === "improve") return "text-warning";
  return "text-primary";
}

function SuggestionIcon({ tone }: { tone: AtsSuggestion["tone"] }) {
  if (tone === "critical") return <XCircle size={15} className="text-error" />;
  if (tone === "improve") return <AlertTriangle size={15} className="text-warning" />;
  return <Lightbulb size={15} className="text-primary" />;
}

function RequirementIcon({ check }: { check: AtsRequirementCheck }) {
  if (check.status === "pass") {
    return <CheckCircle2 size={15} className="text-success" />;
  }
  if (check.status === "warning") {
    return <AlertTriangle size={15} className="text-warning" />;
  }
  if (check.status === "fail") {
    return <XCircle size={15} className="text-error" />;
  }
  return <Info size={15} className="text-primary" />;
}

function requirementIconForId(id: string) {
  if (id === "experience-years") return Gauge;
  if (id === "education-degree") return GraduationCap;
  return Award;
}

function sectionLabel(section: AtsSection): string {
  if (section === "experience") return "Open Experience";
  if (section === "skills") return "Open Skills";
  if (section === "summary") return "Open Summary";
  if (section === "projects") return "Open Projects";
  if (section === "education") return "Open Education";
  if (section === "certifications") return "Open Certifications";
  if (section === "achievements") return "Open Achievements";
  if (section === "languages") return "Open Languages";
  return "Open section";
}

function formatCheckpointDate(timestamp: number): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(timestamp) || Number.isNaN(date.getTime())) {
    return "Unknown date";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function summarizeLabels(labels: string[]): string {
  if (labels.length <= 3) return labels.join(", ");
  return `${labels.slice(0, 3).join(", ")} and ${labels.length - 3} more`;
}

function deltaTone(value: number, goodWhenPositive: boolean): string {
  if (value === 0) return "text-foreground-secondary";
  const isGood = goodWhenPositive ? value > 0 : value < 0;
  return isGood ? "text-success" : "text-error";
}

function Delta({ value, goodWhenPositive }: { value: number; goodWhenPositive: boolean }) {
  if (value === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-foreground-secondary">
        <Minus size={11} />
        0
      </span>
    );
  }

  const Icon = value > 0 ? TrendingUp : TrendingDown;

  return (
    <span className={cn("inline-flex items-center gap-0.5", deltaTone(value, goodWhenPositive))}>
      <Icon size={11} />
      {value > 0 ? "+" : ""}
      {value}
    </span>
  );
}

function ActionPlanSection({
  steps,
  keywords,
  canAddSkill,
  onAddSkill,
  addableGaps,
  onUpdateAddedSkillCategory,
  onRemoveAddedSkills,
  addedSkills,
  onAddedSkillsChange,
  skillCategories,
  isModernLayout,
  onApplySafeFixes,
  onJumpToSection,
}: {
  steps: AtsActionStep[];
  keywords: AtsKeyword[];
  canAddSkill: (keyword: AtsKeyword) => boolean;
  onAddSkill: (keyword: AtsKeyword) => SkillItem | null;
  addableGaps: AtsKeyword[];
  onUpdateAddedSkillCategory: (id: string, category: string) => void;
  onRemoveAddedSkills: (ids: string[]) => void;
  addedSkills: SkillItem[];
  onAddedSkillsChange: (skills: SkillItem[]) => void;
  skillCategories: SkillCategoryConfig[];
  isModernLayout: boolean;
  onApplySafeFixes: (changes: {
    keywords: AtsKeyword[];
    useClassicLayout: boolean;
  }) => SkillItem[];
  onJumpToSection: (section: AtsSection) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [safeFixesOpen, setSafeFixesOpen] = useState(false);
  const [unselectedFixes, setUnselectedFixes] = useState<Record<string, boolean>>({});
  const reviewRef = useRef<HTMLDivElement>(null);
  const previousAddedCountRef = useRef(0);
  const lastAdded = addedSkills;
  const keywordByLabel = new Map(
    keywords.map((keyword) => [keyword.label.trim().toLowerCase(), keyword])
  );

  useEffect(() => {
    if (lastAdded.length > 0 && previousAddedCountRef.current === 0) {
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      reviewRef.current?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
    previousAddedCountRef.current = lastAdded.length;
  }, [lastAdded.length]);

  const handleConfirmAdd = (keyword: AtsKeyword) => {
    const added = onAddSkill(keyword);
    setConfirmingId(null);
    if (added) {
      onAddedSkillsChange([
        ...lastAdded.filter((skill) => skill.id !== added.id),
        added,
      ]);
    }
  };

  const safeFixes = [
    ...addableGaps.map((keyword) => ({
      id: `skill:${keyword.id}`,
      kind: "skill" as const,
      keyword,
    })),
    ...(isModernLayout
      ? [{ id: "layout:classic", kind: "layout" as const }]
      : []),
  ];
  const selectedSafeFixes = safeFixes.filter(
    (fix) => unselectedFixes[fix.id] !== true
  );
  const selectedKeywords = selectedSafeFixes.flatMap((fix) =>
    fix.kind === "skill" ? [fix.keyword] : []
  );
  const selectedClassicLayout = selectedSafeFixes.some(
    (fix) => fix.kind === "layout"
  );

  const toggleSafeFix = (id: string) => {
    setUnselectedFixes((current) => ({
      ...current,
      [id]: current[id] !== true,
    }));
  };

  const handleApplySafeFixes = () => {
    if (selectedSafeFixes.length === 0) return;
    const added = onApplySafeFixes({
      keywords: selectedKeywords,
      useClassicLayout: selectedClassicLayout,
    });
    setSafeFixesOpen(false);
    setConfirmingId(null);
    setUnselectedFixes({});
    if (added.length > 0) {
      const addedIds = new Set(added.map((skill) => skill.id));
      onAddedSkillsChange([
        ...lastAdded.filter((skill) => !addedIds.has(skill.id)),
        ...added,
      ]);
    }
  };

  const handleRemoveAddedSkill = (id: string) => {
    onRemoveAddedSkills([id]);
    onAddedSkillsChange(lastAdded.filter((skill) => skill.id !== id));
  };

  const handleRemoveAllAddedSkills = () => {
    if (lastAdded.length === 0) return;
    onRemoveAddedSkills(lastAdded.map((skill) => skill.id));
    onAddedSkillsChange([]);
  };

  const handleChangeAddedSkillCategory = (id: string, category: string) => {
    onUpdateAddedSkillCategory(id, category);
    onAddedSkillsChange(
      lastAdded.map((skill) =>
        skill.id === id ? { ...skill, category } : skill
      )
    );
  };

  const renderStep = (step: AtsActionStep, index: number) => {
    const keyword = keywordByLabel.get(step.keywordLabel.trim().toLowerCase());
    const canAdd = keyword ? canAddSkill(keyword) : false;
    const isConfirming = confirmingId === step.id;

    return (
      <li
        key={step.id}
        className="rounded-input border border-glass-border bg-popover/60 px-3.5 py-3.5 transition-[border-color,background-color] duration-200 hover:border-primary/25 hover:bg-popover/75"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-glass-border bg-muted/60">
            <SuggestionIcon tone={step.tone} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-foreground-secondary">
                Step {index + 1}
              </span>
              <p className="text-[13px] font-semibold text-foreground">{step.title}</p>
              <span
                className={cn(
                  "rounded-chip border px-1.5 py-0.5 text-[10px] font-medium",
                  step.priority === "critical"
                    ? "border-error/25 bg-error/10 text-error"
                    : "border-warning/25 bg-warning/10 text-warning"
                )}
              >
                {step.priority === "critical" ? "Must-have" : "Preferred"}
              </span>
              <AtsConfidenceBadge confidence={step.confidence} />
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-foreground-secondary">
              {step.detail}
            </p>
            <p className="mt-1.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-foreground">
              <span className="shrink-0 font-semibold">Where:</span>
              <span>{step.targetLabel}</span>
            </p>
            {step.existingEvidence && step.coverage !== "skills" && (
              <p className="mt-1 text-[11px] leading-relaxed text-foreground-secondary">
                <span className="font-semibold text-foreground">
                  {step.coverage === "none" ? "Related evidence: " : "Existing evidence: "}
                </span>
                “{step.existingEvidence}”
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 pl-11">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onJumpToSection(step.targetSection)}
          >
            {sectionLabel(step.targetSection)}
            <ArrowRight size={12} />
          </Button>
          {canAdd && keyword && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConfirmingId(isConfirming ? null : step.id);
              }}
              aria-expanded={isConfirming}
            >
              <ListPlus size={12} />
              Add to Skills
            </Button>
          )}
          <details className="group w-full sm:w-auto">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-button px-2 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35">
              Draft structure
              <ChevronDown
                size={12}
                className="transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <div className="ats-detail mt-2 w-full rounded-input border border-primary/20 bg-primary/5 px-3 py-2.5">
              <p className="text-[12px] leading-relaxed text-foreground">{step.draft}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-secondary">
                Use this only as a sentence structure. Replace every bracket with a real,
                specific contribution — never add experience you do not have.
              </p>
            </div>
          </details>
        </div>

        {isConfirming && keyword && (
          <div className="ats-pop ml-11 mt-2 rounded-input border border-primary/25 bg-primary/5 px-3 py-2.5">
            <p className="text-[12px] leading-relaxed text-foreground-secondary">
              Add <span className="font-semibold text-foreground">{keyword.label}</span> to
              your Skills list? Only confirm if you can genuinely discuss it. This can be
              undone.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => handleConfirmAdd(keyword)}>
                Add skill
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmingId(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <section id="ats-action-plan" className={cn(CARD_CLASS, "scroll-mt-28")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
            <span className="flex h-8 w-8 items-center justify-center rounded-button bg-primary/10 text-primary">
              <Lightbulb size={15} />
            </span>
            Fix plan
          </h3>
          <p className="mt-1.5 max-w-2xl text-[12px] leading-relaxed text-foreground-secondary">
            Start with these prioritized improvements. Drafts are structures only — use real
            work and results, or skip anything that does not apply.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {steps.length > 0 && (
            <span className="rounded-chip border border-glass-border px-2.5 py-1 text-[11px] text-foreground-secondary">
              {steps.length} action{steps.length === 1 ? "" : "s"}
            </span>
          )}
          {safeFixes.length > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setConfirmingId(null);
                setSafeFixesOpen((current) => !current);
              }}
              aria-expanded={safeFixesOpen}
              aria-controls={safeFixesOpen ? "ats-safe-fixes-preview" : undefined}
            >
              <Sparkles size={13} />
              {safeFixesOpen ? "Hide safe fixes" : `Review safe fixes (${safeFixes.length})`}
            </Button>
          )}
        </div>
      </div>

      {safeFixesOpen && safeFixes.length > 0 && (
        <div
          id="ats-safe-fixes-preview"
          role="region"
          aria-label="Safe ATS fixes preview"
          className="ats-pop mt-3 rounded-input border border-primary/25 bg-primary/5 px-3 py-3"
        >
          <div className="flex items-start gap-2">
            <Sparkles size={14} className="mt-0.5 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-foreground">
                Preview safe fixes
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-foreground-secondary">
                These changes only add missing must-have skills or adjust the template
                structure. No summary or experience text is rewritten. Nothing is applied
                until you confirm.
              </p>
            </div>
          </div>

          <fieldset className="mt-2.5">
            <legend className="sr-only">Choose safe fixes to apply</legend>
            <ul className="space-y-1.5">
              {safeFixes.map((fix) => {
                const checked = unselectedFixes[fix.id] !== true;
                if (fix.kind === "layout") {
                  return (
                    <li key={fix.id}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-input border border-glass-border bg-popover/70 px-2.5 py-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSafeFix(fix.id)}
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary"
                        />
                        <span className="min-w-0">
                          <span className="block text-[12px] font-medium text-foreground">
                            Switch layout from Modern to Classic
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-relaxed text-foreground-secondary">
                            Single-column Classic is easier for older ATS parsers to read.
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                }

                const resolvedCategory = resolveSkillCategoryForKeyword(
                  fix.keyword.category,
                  skillCategories
                );
                const categoryLabel =
                  skillCategories.find((category) => category.id === resolvedCategory)
                    ?.label ?? resolvedCategory;

                return (
                  <li key={fix.id}>
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-input border border-glass-border bg-popover/70 px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSafeFix(fix.id)}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary"
                      />
                      <span className="min-w-0">
                        <span className="block text-[12px] font-medium text-foreground">
                          Add {fix.keyword.label} to Skills
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-foreground-secondary">
                          Category: {categoryLabel ?? "Skills"}. Only include this if you
                          can genuinely discuss it.
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <div
            aria-live="polite"
            className="mt-2.5 rounded-input border border-glass-border bg-popover/70 px-2.5 py-2 text-[11px] leading-relaxed text-foreground-secondary"
          >
            <span className="font-semibold text-foreground">
              What will change ({selectedSafeFixes.length}):
            </span>{" "}
            {selectedSafeFixes.length === 0 ? (
              "Nothing selected."
            ) : (
              <>
                {selectedKeywords.length > 0 && (
                  <span>
                    Skills: add{" "}
                    {summarizeLabels(selectedKeywords.map((keyword) => keyword.label))}
                    {selectedClassicLayout ? ". " : "."}
                  </span>
                )}
                {selectedClassicLayout && <span>Layout: Modern → Classic.</span>}
              </>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={handleApplySafeFixes}
              disabled={selectedSafeFixes.length === 0}
            >
              <Sparkles size={12} />
              Apply {selectedSafeFixes.length} safe{" "}
              {selectedSafeFixes.length === 1 ? "fix" : "fixes"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSafeFixesOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {lastAdded.length > 0 && (
        <div
          ref={reviewRef}
          id="ats-added-skills-review"
          role="region"
          aria-label="Review added skills"
          aria-live="polite"
          className="ats-pop mt-3 rounded-input border border-success/25 bg-success/10 px-3 py-3"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-success" />
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-foreground">
                {lastAdded.length === 1
                  ? "Review the added skill"
                  : `Review ${lastAdded.length} added skills`}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-foreground-secondary">
                Confirm the category, or remove anything that does not belong. These changes
                are saved to your resume.
              </p>
            </div>
          </div>

          <ul className="ats-skill-review ats-stagger mt-2.5 space-y-1.5">
            {lastAdded.map((skill) => (
              <li
                key={skill.id}
                className="ats-skill-review-row rounded-input border border-glass-border bg-popover/70 px-2.5 py-2"
              >
                <span className="ats-skill-review-label text-[12px] font-medium text-foreground">
                  {skill.label}
                </span>
                <label
                  htmlFor={`ats-added-skill-category-${skill.id}`}
                  className="sr-only"
                >
                  Category for {skill.label}
                </label>
                <select
                  id={`ats-added-skill-category-${skill.id}`}
                  value={skill.category}
                  onChange={(event) =>
                    handleChangeAddedSkillCategory(skill.id, event.target.value)
                  }
                  className="ats-skill-review-select h-9 rounded-input border border-glass-border bg-popover px-2 text-[12px] text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                >
                  {skillCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleRemoveAddedSkill(skill.id)}
                  className="ats-skill-review-remove inline-flex h-9 items-center justify-center gap-1 rounded-button px-2 text-[11px] font-semibold text-error transition-colors hover:bg-error/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/35"
                  aria-label={`Remove ${skill.label} from Skills`}
                >
                  <Trash2 size={11} />
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-3 grid gap-2 border-t border-success/20 pt-2.5 sm:flex sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleRemoveAllAddedSkills}
              className="w-full justify-self-start rounded-button px-2 py-1 text-left text-[11px] font-semibold text-error underline-offset-2 transition-colors hover:bg-error/5 hover:underline sm:w-auto"
            >
              Undo all
            </button>
            <button
              type="button"
              onClick={() => onAddedSkillsChange([])}
              className="w-full justify-self-end rounded-button border border-glass-border px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted/50 sm:w-auto"
            >
              Done reviewing
            </button>
          </div>
        </div>
      )}

      {steps.length === 0 ? (
        <div className="mt-4 flex items-start gap-2 rounded-input border border-success/25 bg-success/10 px-3 py-3">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-success" />
          <p className="text-[12px] leading-relaxed text-foreground">
            No must-have or preferred gaps need a fix right now. Keep your strongest evidence
            specific and easy to scan.
          </p>
        </div>
      ) : (
        <>
          <ul className="ats-stagger mt-4 space-y-3">
            {steps.slice(0, 3).map((step, index) => renderStep(step, index))}
          </ul>
          {steps.length > 3 && (
            <CollapsibleReveal show={showAll} gap="gap-0">
              <ul className="space-y-3 pt-3">
                {steps.slice(3).map((step, index) => renderStep(step, index + 3))}
              </ul>
            </CollapsibleReveal>
          )}
          {steps.length > 3 && (
            <div className="mt-3 flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAll((current) => !current)}
                aria-expanded={showAll}
              >
                {showAll ? "Show fewer actions" : `Show all ${steps.length} actions`}
                <ChevronDown
                  size={13}
                  className={cn(
                    "transition-transform duration-300",
                    showAll && "rotate-180"
                  )}
                />
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

interface AtsOverviewPanelProps {
  analysis: AtsAnalysis;
  checkpoint?: AtsCheckpoint;
  checkpointMatchesJob: boolean;
  canAddSkill: (keyword: AtsKeyword) => boolean;
  onAddSkill: (keyword: AtsKeyword) => SkillItem | null;
  onUpdateAddedSkillCategory: (id: string, category: string) => void;
  onRemoveAddedSkills: (ids: string[]) => void;
  addedSkills: SkillItem[];
  onAddedSkillsChange: (skills: SkillItem[]) => void;
  skillCategories: SkillCategoryConfig[];
  isModernLayout: boolean;
  onApplySafeFixes: (changes: {
    keywords: AtsKeyword[];
    useClassicLayout: boolean;
  }) => SkillItem[];
  onJumpToSection: (section: AtsSection) => void;
  onSaveCheckpoint: () => void;
  onClearCheckpoint: () => void;
  onExportReport: () => void;
  onCopyReport: () => void;
}

export function AtsOverviewPanel({
  analysis,
  checkpoint,
  checkpointMatchesJob,
  canAddSkill,
  onAddSkill,
  onUpdateAddedSkillCategory,
  onRemoveAddedSkills,
  addedSkills,
  onAddedSkillsChange,
  skillCategories,
  isModernLayout,
  onApplySafeFixes,
  onJumpToSection,
  onSaveCheckpoint,
  onClearCheckpoint,
  onExportReport,
  onCopyReport,
}: AtsOverviewPanelProps) {
  const { scores, priority, keywords, suggestions } = analysis;
  const actionLabels = new Set(
    analysis.actionPlan.map((step) => step.keywordLabel)
  );
  const additionalSuggestions = suggestions.filter(
    (suggestion) =>
      !suggestion.keywordLabel || !actionLabels.has(suggestion.keywordLabel)
  );
  const criticalKeywords = keywords.filter((keyword) => keyword.priority === "critical");
  const addableGaps = criticalKeywords.filter(canAddSkill);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const priorityRows = [
    {
      id: "critical" as const,
      label: "Must-have",
      data: priority.critical,
      barClass: "bg-error",
    },
    {
      id: "preferred" as const,
      label: "Preferred",
      data: priority.preferred,
      barClass: "bg-warning",
    },
    {
      id: "standard" as const,
      label: "Other",
      data: priority.standard,
      barClass: "bg-primary",
    },
  ];

  const currentMissingCount = criticalKeywords.filter(
    (keyword) => keyword.coverage === "none"
  ).length;
  const previousMissingCount = checkpoint?.missingCritical.length ?? 0;
  const missingChange = checkpointMatchesJob
    ? currentMissingCount - previousMissingCount
    : 0;
  const progress = checkpointMatchesJob && checkpoint
    ? buildAtsProgressComparison(checkpoint, analysis)
    : null;
  const passedRequirements = analysis.requirements.filter(
    (check) => check.status === "pass"
  ).length;

  return (
    <div className="ats-stagger space-y-4">
      <ActionPlanSection
        steps={analysis.actionPlan}
        keywords={keywords}
        canAddSkill={canAddSkill}
        onAddSkill={onAddSkill}
        addableGaps={addableGaps}
        onUpdateAddedSkillCategory={onUpdateAddedSkillCategory}
        onRemoveAddedSkills={onRemoveAddedSkills}
        addedSkills={addedSkills}
        onAddedSkillsChange={onAddedSkillsChange}
        skillCategories={skillCategories}
        isModernLayout={isModernLayout}
        onApplySafeFixes={onApplySafeFixes}
        onJumpToSection={onJumpToSection}
      />

      <section className={CARD_CLASS}>
        <button
          type="button"
          onClick={() => setDetailsOpen((current) => !current)}
          aria-expanded={detailsOpen}
          aria-controls="ats-more-details"
          className="flex w-full items-start justify-between gap-3 rounded-input text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
        >
          <span className="flex min-w-0 items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
              <Info size={15} />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold text-foreground">
                More details
              </span>
              <span className="mt-0.5 block text-[12px] leading-relaxed text-foreground-secondary">
                Requirements, score breakdown, progress, report, and extra suggestions.
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {analysis.requirements.length > 0 && (
              <span className="hidden rounded-chip border border-glass-border px-2 py-0.5 text-[10px] text-foreground-secondary sm:inline-flex">
                {analysis.requirements.length} requirement
                {analysis.requirements.length === 1 ? "" : "s"}
              </span>
            )}
            <ChevronDown
              size={16}
              className={cn(
                "text-foreground-secondary transition-transform duration-300",
                detailsOpen && "rotate-180"
              )}
            />
          </span>
        </button>

        <CollapsibleReveal show={detailsOpen} gap="gap-0">
          <div
            id="ats-more-details"
            className="mt-4 space-y-6 border-t border-glass-border pt-5"
          >
            {analysis.requirements.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Job requirements
                  </h4>
                  <span className="text-[11px] text-foreground-secondary">
                    {passedRequirements} of {analysis.requirements.length} met
                  </span>
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-foreground-secondary">
                  Clear requirements found in the job description, checked against your
                  resume.
                </p>
                <ul className="ats-stagger mt-3 grid gap-2 sm:grid-cols-2">
                  {analysis.requirements.map((check) => {
                    const RequirementHeadingIcon = requirementIconForId(check.id);
                    return (
                      <li
                        key={check.id}
                        className="flex items-start gap-2.5 rounded-input border border-glass-border bg-popover/60 px-3 py-2.5"
                      >
                        <span className="mt-0.5 shrink-0">
                          <RequirementIcon check={check} />
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
                            <RequirementHeadingIcon
                              size={12}
                              className="text-foreground-secondary"
                            />
                            {check.label}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-foreground-secondary">
                            {check.detail}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div>
              <h4 className="text-[13px] font-semibold text-foreground">
                Score breakdown
              </h4>
              <div className="mt-3 space-y-3">
                {priorityRows.map((row) => {
                  const percent = row.data.total
                    ? Math.round((row.data.matched / row.data.total) * 100)
                    : 0;
                  return (
                    <div key={row.id}>
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-medium text-foreground">{row.label}</span>
                        <span className="tabular-nums text-foreground-secondary">
                          {row.data.matched}/{row.data.total}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-chip bg-muted">
                        <div
                          className={cn(
                            "h-full rounded-chip transition-[width] duration-500",
                            row.barClass
                          )}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-foreground-secondary">
                {scores.strongEvidence} keyword
                {scores.strongEvidence === 1 ? "" : "s"} backed by experience or projects.
                Must-have terms come from requirements, qualifications, or skills sections.
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Progress & report
                  </h4>
                  <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-foreground-secondary">
                    Save a baseline, make edits, then return to see what improved.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={onSaveCheckpoint}>
                  <BookmarkPlus size={13} />
                  {checkpoint ? "Update checkpoint" : "Save checkpoint"}
                </Button>
              </div>

              {checkpoint && (
                <div className="ats-pop mt-3 rounded-input border border-glass-border bg-popover/60 px-3 py-3">
                  {!checkpointMatchesJob ? (
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warning" />
                      <p className="text-[11px] leading-relaxed text-foreground-secondary">
                        This checkpoint belongs to a different job description, so it is not
                        compared. Save a new checkpoint for this role.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[10px] uppercase tracking-widest text-foreground-secondary">
                          Compared with {formatCheckpointDate(checkpoint.createdAt)}
                        </p>
                        <span className="rounded-chip border border-glass-border px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-foreground-secondary">
                          {checkpoint.source === "auto" ? "Auto baseline" : "Manual checkpoint"}
                        </span>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        <div className="rounded-input bg-muted/40 px-2.5 py-2">
                          <p className="text-[10px] text-foreground-secondary">Job Match</p>
                          <p className="mt-0.5 flex items-baseline gap-1.5 text-[13px] font-semibold tabular-nums text-foreground">
                            {scores.jobMatch}
                            <Delta
                              value={scores.jobMatch - checkpoint.jobMatch}
                              goodWhenPositive
                            />
                          </p>
                        </div>
                        <div className="rounded-input bg-muted/40 px-2.5 py-2">
                          <p className="text-[10px] text-foreground-secondary">
                            ATS Readiness
                          </p>
                          <p className="mt-0.5 flex items-baseline gap-1.5 text-[13px] font-semibold tabular-nums text-foreground">
                            {scores.readiness}
                            <Delta
                              value={scores.readiness - checkpoint.readiness}
                              goodWhenPositive
                            />
                          </p>
                        </div>
                        <div className="rounded-input bg-muted/40 px-2.5 py-2">
                          <p className="text-[10px] text-foreground-secondary">
                            Missing must-haves
                          </p>
                          <p className="mt-0.5 flex items-baseline gap-1.5 text-[13px] font-semibold tabular-nums text-foreground">
                            {currentMissingCount}
                            <Delta value={missingChange} goodWhenPositive={false} />
                          </p>
                        </div>
                      </div>

                      {progress && (
                        <div className="mt-3 rounded-input border border-glass-border bg-muted/30 px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-semibold text-foreground">
                              Must-have progress
                            </p>
                            <span className="text-[10px] tabular-nums text-foreground-secondary">
                              {progress.fixed.length} resolved ·{" "}
                              {progress.remaining.length} still missing
                            </span>
                          </div>

                          {progress.fixed.length === 0 &&
                          progress.remaining.length === 0 &&
                          progress.newlyMissing.length === 0 ? (
                            <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-secondary">
                              No must-have gaps have changed yet. Keep editing, then re-check
                              this baseline to see progress.
                            </p>
                          ) : (
                            <div className="ats-stagger mt-2 flex flex-wrap gap-1.5">
                              {progress.fixed.map((label) => (
                                <span
                                  key={`fixed-${label}`}
                                  className="rounded-chip border border-success/25 bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success"
                                >
                                  Resolved: {label}
                                </span>
                              ))}
                              {progress.remaining.map((label) => (
                                <span
                                  key={`remaining-${label}`}
                                  className="rounded-chip border border-warning/25 bg-warning/10 px-1.5 py-0.5 text-[10px] font-medium text-warning"
                                >
                                  Still missing: {label}
                                </span>
                              ))}
                              {progress.newlyMissing.map((label) => (
                                <span
                                  key={`new-${label}`}
                                  className="rounded-chip border border-error/25 bg-error/10 px-1.5 py-0.5 text-[10px] font-medium text-error"
                                >
                                  Newly missing: {label}
                                </span>
                              ))}
                            </div>
                          )}

                          <p className="mt-2 text-[10px] leading-relaxed text-foreground-secondary">
                            Resolved means the term now appears somewhere in the resume.
                            Contextual evidence in experience or projects still matters more
                            than a skills-only mention.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-glass-border pt-3">
                <Button variant="secondary" size="sm" onClick={onExportReport}>
                  <Download size={13} />
                  Download report
                </Button>
                <Button variant="ghost" size="sm" onClick={onCopyReport}>
                  <Copy size={13} />
                  Copy report
                </Button>
                {checkpoint && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClearCheckpoint}
                    className="ml-auto text-error hover:text-error"
                  >
                    <Trash2 size={13} />
                    Clear checkpoint
                  </Button>
                )}
              </div>
            </div>

            {additionalSuggestions.length > 0 && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-[13px] font-semibold text-foreground">
                    Other improvements
                  </h4>
                  <span className="text-[11px] text-foreground-secondary">
                    {additionalSuggestions.length > 5
                      ? `Top 5 of ${additionalSuggestions.length}`
                      : `${additionalSuggestions.length} action${
                          additionalSuggestions.length === 1 ? "" : "s"
                        }`}
                  </span>
                </div>

                <ul className="ats-stagger mt-3 space-y-2.5">
                  {additionalSuggestions.slice(0, 5).map((suggestion) => (
                    <li key={suggestion.id} className="flex items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">
                        <SuggestionIcon tone={suggestion.tone} />
                      </span>
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-[12px] font-semibold",
                            suggestionToneClass(suggestion.tone)
                          )}
                        >
                          {suggestion.title}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-secondary">
                          {suggestion.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CollapsibleReveal>
      </section>

      <p className="text-[11px] leading-relaxed text-foreground-secondary">
        Job Match is a deterministic estimate based on visible wording and prioritized job
        requirements. It does not predict a hiring decision or guarantee an ATS result.
      </p>
    </div>
  );
}
