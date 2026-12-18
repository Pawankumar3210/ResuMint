"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  Briefcase,
  CheckCircle2,
  CopyPlus,
  FileText,
  LayoutDashboard,
  ListFilter,
  Pencil,
  Plus,
  ScanSearch,
  ShieldCheck,
  Target,
  X,
} from "lucide-react";
import { motion } from "framer-motion";
import { useAppActions } from "@/hooks/use-app-actions";
import { useAtsAnalysis } from "@/hooks/use-ats-analysis";
import { useAtsCheckpoints } from "@/hooks/use-ats-checkpoints";
import { useAtsTargets } from "@/hooks/use-ats-targets";
import { useResume } from "@/hooks/use-resume";
import { useToast } from "@/hooks/use-toast";
import { SECTION_META } from "@/constants/resume-defaults";
import { copyText } from "@/lib/clipboard";
import { downloadBlob, suggestedFilename } from "@/lib/download-file";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CollapsibleReveal } from "@/components/ui/collapsible-reveal";
import type { AtsKeyword } from "@/types/ats";
import type { JobApplicationDraft } from "@/types/application";
import type { SectionId, SkillCategory, SkillItem } from "@/types/resume";
import {
  checkpointMatchesJob,
  createAtsCheckpoint,
  jobDescriptionFingerprint,
} from "@/utils/ats/checkpoint";
import { canAddKeywordToSkills, resolveSkillCategoryForKeyword } from "@/utils/ats/keyword-actions";
import { buildAtsReportText } from "@/utils/ats/report";
import {
  createApplicationMatchSnapshot,
  createApplicationSnapshot,
} from "@/utils/applications";
import { cn } from "@/lib/utils";
import { AtsJobDescriptionPanel } from "./ats-job-description-panel";
import { AtsKeywordList } from "./ats-keyword-list";
import { AtsMatchSummary } from "./ats-match-summary";
import { AtsOverviewPanel } from "./ats-overview-panel";
import { AtsReadinessPanel } from "./ats-readiness-panel";
import { AtsTextPreview } from "./ats-text-preview";

type AtsTab = "overview" | "keywords" | "readiness" | "text";

export function AtsInsightsDialog({
  open,
  onClose,
  onTrackApplication,
}: {
  open: boolean;
  onClose: () => void;
  onTrackApplication: (draft: Partial<JobApplicationDraft>) => void;
}) {
  const {
    resume,
    resumes,
    activeResumeId,
    createResumeFrom,
    addSkill,
    addSkills,
    updateSkill,
    removeSkills,
    setTemplate,
  } = useResume();
  const { checkpoint, saveCheckpoint, clearCheckpoint } =
    useAtsCheckpoints(activeResumeId);
  const { targets, hydrated: targetsHydrated, saveTarget, clearTarget } =
    useAtsTargets();
  const getActions = useAppActions();
  const { showToast } = useToast();

  const {
    jobDescription,
    submittedJobDescription,
    setJobDescription,
    analysis,
    analyze,
    loadSavedTarget,
    clear,
    error,
    isStale,
    minJobDescriptionLength,
  } = useAtsAnalysis(resume, open);

  const [activeTab, setActiveTab] = useState<AtsTab>("overview");
  const [editorExpanded, setEditorExpanded] = useState(false);
  const [addedSkills, setAddedSkills] = useState<SkillItem[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  const tabPanelRef = useRef<HTMLDivElement>(null);
  const autoBaselineFingerprintRef = useRef<string | null>(null);
  const skippedAutoBaselineFingerprintRef = useRef<string | null>(null);
  const restoredTargetResumeRef = useRef<string | null>(null);
  const focusJobDescriptionRef = useRef(false);

  const resumeName =
    resumes.find((saved) => saved.id === activeResumeId)?.name ?? "My Resume";
  const savedTarget = targets[activeResumeId];
  const checkpointMatchesCurrentJob = Boolean(
    checkpoint &&
      submittedJobDescription &&
      checkpointMatchesJob(checkpoint, submittedJobDescription)
  );

  useEffect(() => {
    if (!open || !targetsHydrated || !activeResumeId) return;
    if (restoredTargetResumeRef.current === activeResumeId) return;
    restoredTargetResumeRef.current = activeResumeId;

    if (savedTarget?.jobDescription) {
      loadSavedTarget(savedTarget.jobDescription);
    } else {
      clear();
    }
  }, [
    activeResumeId,
    clear,
    loadSavedTarget,
    open,
    savedTarget,
    targetsHydrated,
  ]);

  useEffect(() => {
    if (!open) {
      focusJobDescriptionRef.current = false;
      return;
    }
    if (analysis || !focusJobDescriptionRef.current) return;

    focusJobDescriptionRef.current = false;
    const frame = requestAnimationFrame(() => {
      document.getElementById("ats-job-description")?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [analysis, open]);

  useEffect(() => {
    if (!open || !analysis || !submittedJobDescription) return;

    const fingerprint = jobDescriptionFingerprint(submittedJobDescription);
    if (checkpoint && checkpointMatchesJob(checkpoint, submittedJobDescription)) {
      return;
    }
    if (checkpoint && checkpoint.source !== "auto") return;
    if (
      autoBaselineFingerprintRef.current === fingerprint ||
      skippedAutoBaselineFingerprintRef.current === fingerprint
    ) {
      return;
    }

    autoBaselineFingerprintRef.current = fingerprint;
    saveCheckpoint(
      createAtsCheckpoint(analysis, submittedJobDescription, "auto")
    );
  }, [analysis, checkpoint, open, saveCheckpoint, submittedJobDescription]);

  const handleAnalyze = () => {
    const ok = analyze();
    if (!ok) return;

    saveTarget(activeResumeId, jobDescription);
    setEditorExpanded(false);
    setActiveTab("overview");
    window.setTimeout(() => {
      if (window.innerWidth < 1024) {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 80);
  };

  const handleClear = () => {
    clear();
    clearTarget(activeResumeId);
    setEditorExpanded(false);
    setActiveTab("overview");
  };

  const handleStartNewTarget = useCallback(() => {
    clear();
    clearTarget(activeResumeId);
    clearCheckpoint();
    setAddedSkills([]);
    setEditorExpanded(false);
    setActiveTab("overview");
    autoBaselineFingerprintRef.current = null;
    skippedAutoBaselineFingerprintRef.current = null;
    focusJobDescriptionRef.current = true;
    showToast(
      "Job description cleared. Paste a new one to check a different role.",
      "success"
    );
  }, [activeResumeId, clear, clearCheckpoint, clearTarget, showToast]);

  const handleClose = useCallback(() => {
    setEditorExpanded(false);
    onClose();
  }, [onClose]);

  const handleJumpToSection = useCallback(
    (section: SectionId) => {
      onClose();
      showToast(
        `Opened ${SECTION_META[section].label}. Reopen ATS Insights to see the updated result.`,
        "success"
      );
      requestAnimationFrame(() => {
        getActions().jumpToSection?.(section);
      });
    },
    [getActions, onClose, showToast]
  );

  const handleUseClassicLayout = useCallback(() => {
    setTemplate("classic");
    showToast("Switched to the Classic layout for easier ATS parsing.", "success");
  }, [setTemplate, showToast]);

  const handleCreateTailoredCopy = useCallback(() => {
    if (!analysis || !submittedJobDescription) return;

    const role = analysis.roleTitle?.trim();
    const copyName = role ? `${resumeName} — ${role}` : `${resumeName} — Tailored`;
    const newResumeId = createResumeFrom(resume, copyName, {
      sourceResumeId: activeResumeId,
      sourceResumeName: resumeName,
      createdAt: Date.now(),
      baseline: resume,
    });
    saveTarget(newResumeId, submittedJobDescription);
    handleClose();
    showToast(
      role
        ? `Tailored copy created for ${role}. Your original resume is unchanged.`
        : "Tailored copy created. Your original resume is unchanged.",
      "success"
    );
  }, [
    activeResumeId,
    analysis,
    createResumeFrom,
    handleClose,
    resume,
    resumeName,
    saveTarget,
    showToast,
    submittedJobDescription,
  ]);

  const handleTrackApplication = useCallback(() => {
    if (!analysis || !submittedJobDescription) return;
    const match = createApplicationMatchSnapshot({
      jobMatch: analysis.scores.jobMatch,
      readiness: analysis.scores.readiness,
      matchedKeywords: analysis.scores.matchedKeywords,
      totalKeywords: analysis.scores.totalKeywords,
      criticalMatched: analysis.scores.criticalMatched,
      criticalTotal: analysis.scores.criticalTotal,
      roleTitle: analysis.roleTitle,
    });
    const snapshot = createApplicationSnapshot({
      resume,
      resumeName,
      jobDescription: submittedJobDescription,
      match,
    });
    handleClose();
    onTrackApplication({
      role: analysis.roleTitle?.trim() ?? "",
      jobDescription: submittedJobDescription,
      resumeId: activeResumeId,
      resumeName,
      snapshot,
    });
  }, [
    activeResumeId,
    analysis,
    handleClose,
    onTrackApplication,
    resume,
    resumeName,
    submittedJobDescription,
  ]);

  const canAddSkill = useCallback(
    (keyword: AtsKeyword) => canAddKeywordToSkills(keyword, resume),
    [resume]
  );

  const handleAddSkill = useCallback(
    (keyword: AtsKeyword): SkillItem | null => {
      if (!canAddKeywordToSkills(keyword, resume)) return null;
      const category = resolveSkillCategoryForKeyword(
        keyword.category,
        resume.skillCategories ?? []
      );
      if (!category) return null;

      const label = keyword.label.trim();
      const id = addSkill(label, category);
      if (!id) return null;
      return { id, label, category };
    },
    [addSkill, resume]
  );

  const handleKeywordQuickAdd = useCallback(
    (keyword: AtsKeyword) => {
      const added = handleAddSkill(keyword);
      if (added) {
        showToast(`${added.label} added to Skills.`, "success");
      }
      return added;
    },
    [handleAddSkill, showToast]
  );

  const handleAddSkills = useCallback(
    (keywords: AtsKeyword[]): SkillItem[] => {
      const additions: { label: string; category: SkillCategory }[] = [];
      const seen = new Set(
        resume.skills.map((skill) => skill.label.trim().replace(/\s+/g, " ").toLowerCase())
      );

      for (const keyword of keywords) {
        if (!canAddKeywordToSkills(keyword, resume)) continue;
        const category = resolveSkillCategoryForKeyword(
          keyword.category,
          resume.skillCategories ?? []
        );
        if (!category) continue;

        const label = keyword.label.trim().replace(/\s+/g, " ");
        const key = label.toLowerCase();
        if (!label || seen.has(key)) continue;

        seen.add(key);
        additions.push({ label, category });
      }

      if (additions.length === 0) return [];
      return addSkills(additions);
    },
    [addSkills, resume]
  );

  const handleApplySafeFixes = useCallback(
    ({
      keywords,
      useClassicLayout,
    }: {
      keywords: AtsKeyword[];
      useClassicLayout: boolean;
    }): SkillItem[] => {
      const added = keywords.length > 0 ? handleAddSkills(keywords) : [];
      if (useClassicLayout) {
        setTemplate("classic");
      }
      if (useClassicLayout && added.length > 0) {
        showToast(
          `Added ${added.length} must-have ${added.length === 1 ? "skill" : "skills"} and switched to the Classic layout.`,
          "success"
        );
      } else if (useClassicLayout) {
        showToast("Switched to the Classic layout for easier ATS parsing.", "success");
      } else if (added.length > 0) {
        showToast(
          `Added ${added.length} must-have ${added.length === 1 ? "skill" : "skills"} to Skills.`,
          "success"
        );
      }
      return added;
    },
    [handleAddSkills, setTemplate, showToast]
  );

  const handleUpdateAddedSkillCategory = useCallback(
    (id: string, category: string) => {
      updateSkill(id, { category });
    },
    [updateSkill]
  );

  const handleRemoveAddedSkills = useCallback(
    (ids: string[]) => {
      removeSkills(ids);
    },
    [removeSkills]
  );

  const handleSaveCheckpoint = useCallback(() => {
    if (!analysis || !submittedJobDescription) return;
    saveCheckpoint(createAtsCheckpoint(analysis, submittedJobDescription));
    showToast("Checkpoint saved. Make changes, then compare your progress.", "success");
  }, [analysis, saveCheckpoint, showToast, submittedJobDescription]);

  const handleClearCheckpoint = useCallback(() => {
    if (submittedJobDescription) {
      skippedAutoBaselineFingerprintRef.current =
        jobDescriptionFingerprint(submittedJobDescription);
    }
    clearCheckpoint();
    showToast("Checkpoint cleared");
  }, [clearCheckpoint, showToast, submittedJobDescription]);

  const buildCurrentReport = useCallback(() => {
    if (!analysis || !submittedJobDescription) return null;

    return buildAtsReportText({
      analysis,
      resumeName,
      candidateName: resume.personal.fullName.trim() || undefined,
      checkpoint,
      checkpointMatchesJob: checkpointMatchesCurrentJob,
    });
  }, [
    analysis,
    checkpoint,
    checkpointMatchesCurrentJob,
    resume.personal.fullName,
    resumeName,
    submittedJobDescription,
  ]);

  const handleExportReport = useCallback(() => {
    const report = buildCurrentReport();
    if (!report) return;

    downloadBlob(
      new Blob([report], { type: "text/plain;charset=utf-8" }),
      `${suggestedFilename(resumeName)}_ATS_Report.txt`
    );
    showToast("ATS report downloaded", "success");
  }, [buildCurrentReport, resumeName, showToast]);

  const handleCopyReport = useCallback(async () => {
    const report = buildCurrentReport();
    if (!report) return;

    const copied = await copyText(report);
    showToast(
      copied ? "ATS report copied" : "Couldn't copy the report. Try downloading it instead.",
      copied ? "success" : "error"
    );
  }, [buildCurrentReport, showToast]);

  const tabs: {
    id: AtsTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "keywords", label: "Keywords", icon: ListFilter, count: analysis?.keywords.length },
    { id: "readiness", label: "ATS Checks", icon: ShieldCheck },
    { id: "text", label: "Plain Text", icon: FileText },
  ];

  const showEditor = !analysis || editorExpanded;
  const readinessIssues =
    analysis?.readiness.filter((check) => check.status !== "pass").length ?? 0;

  const scrollToTabContent = useCallback(() => {
    const container = scrollContainerRef.current;
    const tabs = tabListRef.current;
    const panel = tabPanelRef.current;
    if (!container || !tabs || !panel) return;

    const containerRect = container.getBoundingClientRect();
    const tabsRect = tabs.getBoundingClientRect();
    if (tabsRect.top > containerRect.top + 1) return;

    const offset =
      panel.getBoundingClientRect().top -
      (containerRect.top + tabsRect.height + 8);
    if (Math.abs(offset) < 1) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    container.scrollBy({
      top: offset,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, []);

  const activateTab = useCallback(
    (tab: AtsTab) => {
      if (tab === activeTab) return;
      setActiveTab(tab);
      window.requestAnimationFrame(scrollToTabContent);
    },
    [activeTab, scrollToTabContent]
  );

  const handleTabKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    activateTab(tabs[nextIndex].id);
    window.requestAnimationFrame(() => {
      tabListRef.current
        ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
        [nextIndex]?.focus();
    });
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      title="ATS Insights"
      unstyled
      hideCloseButton
      className={cn(
        "flex max-w-[1120px] flex-col overflow-hidden rounded-dialog border border-glass-border bg-popover p-0 text-popover-foreground shadow-2xl",
        analysis ? "h-[min(92vh,940px)]" : "max-h-[min(92vh,940px)]"
      )}
    >
      <header className="relative flex shrink-0 items-center gap-3 border-b border-glass-border px-4 py-3.5 pr-14 sm:px-6">
        <span className="ats-icon-glow flex h-10 w-10 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
          <ScanSearch size={18} />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              ATS Insights
            </h2>
            <span className="hidden items-center gap-1 rounded-chip border border-success/25 bg-success/10 px-2 py-0.5 text-[11px] font-medium text-success sm:inline-flex">
              <ShieldCheck size={11} />
              Local only
            </span>
          </div>
          <p className="truncate text-[12px] text-foreground-secondary">
            {analysis?.roleTitle
              ? `Tailoring for ${analysis.roleTitle}`
              : "Compare your resume with a job description — privately in your browser."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close ATS Insights"
          className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-button text-foreground-secondary transition-[color,background-color,transform] duration-200 hover:bg-muted hover:text-foreground motion-safe:active:scale-95 sm:right-4"
        >
          <X size={17} />
        </button>
      </header>

      <div
        ref={scrollContainerRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {!analysis ? (
          <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-6">
            <div className="ats-enter">
              <AtsJobDescriptionPanel
                jobDescription={jobDescription}
                onChange={setJobDescription}
                onAnalyze={handleAnalyze}
                onClear={handleClear}
                analysis={false}
                error={error}
                isStale={isStale}
                minLength={minJobDescriptionLength}
              />
            </div>

            <aside className="ats-enter rounded-card border border-dashed border-glass-border bg-muted/10 p-5 sm:p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-card bg-primary/10 text-primary">
                <Target size={20} />
              </span>
              <h3 className="mt-4 font-display text-[20px] font-semibold leading-tight tracking-tight text-foreground">
                See what the job asks for — and what your resume proves.
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-foreground-secondary">
                Get two separate signals: how well your resume matches the role, and whether
                its structure is easy for an ATS to read.
              </p>

              <ol className="ats-stagger mt-5 space-y-2.5">
                <li className="flex gap-3 rounded-input border border-glass-border bg-popover/55 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-bold text-primary">
                    1
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-foreground">Paste the role</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-secondary">
                      Requirements, responsibilities, or the skills section all work.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 rounded-input border border-glass-border bg-popover/55 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-bold text-primary">
                    2
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-foreground">
                      Review your match
                    </p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-secondary">
                      See which terms you prove in context, and which are only listed.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 rounded-input border border-glass-border bg-popover/55 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[12px] font-bold text-primary">
                    3
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-foreground">Fix what matters</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-foreground-secondary">
                      Follow a short, prioritized plan using only your real experience.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="mt-4 flex items-start gap-2 rounded-input border border-primary/20 bg-primary/5 px-3 py-2.5">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-primary" />
                <p className="text-[12px] leading-relaxed text-foreground-secondary">
                  Local and deterministic. No uploads, no account, and no invented experience.
                </p>
              </div>
            </aside>
          </div>
        ) : (
          <div ref={resultsRef} className="space-y-4 p-4 sm:p-6">
            <div className="ats-enter flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {isStale ? (
                    <span className="inline-flex items-center gap-1 rounded-chip border border-warning/25 bg-warning/10 px-2.5 py-1 text-[11px] font-medium text-warning">
                      <AlertTriangle size={11} />
                      Needs refresh
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-chip border border-success/25 bg-success/10 px-2.5 py-1 text-[11px] font-medium text-success">
                      <CheckCircle2 size={11} />
                      Match ready
                    </span>
                  )}
                  {savedTarget && !isStale && (
                    <span
                      title="This job description is saved locally for this resume."
                      className="inline-flex items-center gap-1 rounded-chip border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary"
                    >
                      <BookmarkCheck size={11} />
                      Target saved
                    </span>
                  )}
                </div>
                <h3 className="mt-2 font-display text-[20px] font-semibold leading-tight tracking-tight text-foreground">
                  {analysis.roleTitle ?? "Job match snapshot"}
                </h3>
                <p className="mt-1 text-[12px] text-foreground-secondary">
                  {analysis.jdWordCount} job-description words · {analysis.keywords.length}{" "}
                  keywords extracted
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isStale && !showEditor && (
                  <Button size="sm" onClick={handleAnalyze}>
                    <ScanSearch size={13} />
                    Re-analyze
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditorExpanded((current) => !current)}
                  aria-expanded={showEditor}
                  aria-controls={showEditor ? "ats-jd-editor" : undefined}
                >
                  <Pencil size={13} />
                  {showEditor ? "Hide job description" : "Edit job description"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleStartNewTarget}
                  title="Clear this job description and start over with a different role."
                >
                  <Plus size={13} />
                  New target
                </Button>
              </div>
            </div>

            <CollapsibleReveal show={showEditor} gap="gap-0">
              <div id="ats-jd-editor">
                <AtsJobDescriptionPanel
                  jobDescription={jobDescription}
                  onChange={setJobDescription}
                  onAnalyze={handleAnalyze}
                  onClear={handleClear}
                  analysis
                  error={error}
                  isStale={isStale}
                  minLength={minJobDescriptionLength}
                />
              </div>
            </CollapsibleReveal>

            <AtsMatchSummary
              analysis={analysis}
              onOpenKeywords={() => activateTab("keywords")}
              onOpenReadiness={() => activateTab("readiness")}
            />

            <section
              aria-labelledby="ats-tailored-copy-heading"
              className="ats-card flex flex-col gap-3 rounded-card border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/[0.045] to-transparent p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-button bg-primary/10 text-primary">
                  <CopyPlus size={17} />
                </span>
                <div className="min-w-0">
                  <h3
                    id="ats-tailored-copy-heading"
                    className="text-[14px] font-semibold text-foreground"
                  >
                    Keep a copy for this role
                  </h3>
                  <p className="mt-0.5 max-w-2xl text-[12px] leading-relaxed text-foreground-secondary">
                    {isStale
                      ? "Re-analyze the updated job description before creating a copy so the new resume keeps the right target. "
                      : analysis.roleTitle
                        ? `Create a separate resume for ${analysis.roleTitle} and keep this target attached to it. `
                        : "Create a separate resume for this job and keep the target attached to it. "}
                    Your current resume stays unchanged.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleTrackApplication}
                  disabled={isStale}
                  title={
                    isStale
                      ? "Re-analyze the updated job description first."
                      : "Open a new tracker entry with this role, job description, and resume filled in."
                  }
                >
                  <Briefcase size={13} />
                  Track application
                </Button>
                <Button
                  size="sm"
                  onClick={handleCreateTailoredCopy}
                  disabled={isStale}
                  title={
                    isStale
                      ? "Re-analyze the updated job description first."
                      : undefined
                  }
                >
                  <CopyPlus size={13} />
                  Create tailored copy
                </Button>
              </div>
            </section>

            <div
              ref={tabListRef}
              role="tablist"
              aria-label="ATS Insights sections"
              className="sticky top-0 z-20 grid grid-cols-2 gap-1 rounded-card border border-glass-border bg-popover/95 p-1.5 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-popover/85 sm:grid-cols-4"
            >
              {tabs.map((tab, index) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    id={`ats-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`ats-panel-${tab.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => activateTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={cn(
                      "relative flex min-w-0 items-center justify-center gap-1.5 rounded-button px-3 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                      isActive
                        ? "text-primary-foreground"
                        : "text-foreground-secondary hover:bg-muted/60 hover:text-foreground"
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="ats-active-tab"
                        aria-hidden="true"
                        className="absolute inset-0 rounded-button bg-primary shadow-sm"
                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                      />
                    )}
                    <span className="relative z-10 flex min-w-0 items-center gap-1.5">
                      <Icon size={14} className="shrink-0" />
                      <span className="truncate">{tab.label}</span>
                      {typeof tab.count === "number" && (
                        <span
                          className={cn(
                            "rounded-chip px-1.5 py-0.5 text-[10px] tabular-nums",
                            isActive
                              ? "bg-primary-foreground/15 text-primary-foreground/80"
                              : "bg-muted/70 text-foreground-secondary"
                          )}
                        >
                          {tab.count}
                        </span>
                      )}
                      {tab.id === "readiness" && readinessIssues > 0 && (
                        <span
                          aria-hidden="true"
                          title={`${readinessIssues} check${readinessIssues === 1 ? "" : "s"} need attention`}
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            isActive ? "bg-primary-foreground/80" : "bg-warning"
                          )}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              ref={tabPanelRef}
              key={activeTab}
              id={`ats-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`ats-tab-${activeTab}`}
              tabIndex={0}
              className="ats-tab-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            >
              {activeTab === "overview" && (
                <AtsOverviewPanel
                  analysis={analysis}
                  checkpoint={checkpoint}
                  checkpointMatchesJob={checkpointMatchesCurrentJob}
                  canAddSkill={canAddSkill}
                  onAddSkill={handleAddSkill}
                  onUpdateAddedSkillCategory={handleUpdateAddedSkillCategory}
                  onRemoveAddedSkills={handleRemoveAddedSkills}
                  addedSkills={addedSkills}
                  onAddedSkillsChange={setAddedSkills}
                  skillCategories={resume.skillCategories ?? []}
                  isModernLayout={resume.template === "modern"}
                  onApplySafeFixes={handleApplySafeFixes}
                  onJumpToSection={handleJumpToSection}
                  onSaveCheckpoint={handleSaveCheckpoint}
                  onClearCheckpoint={handleClearCheckpoint}
                  onExportReport={handleExportReport}
                  onCopyReport={handleCopyReport}
                />
              )}
              {activeTab === "keywords" && (
                <AtsKeywordList
                  keywords={analysis.keywords}
                  actionPlan={analysis.actionPlan}
                  canAddSkill={canAddSkill}
                  onAddSkill={handleKeywordQuickAdd}
                  onJumpToSection={handleJumpToSection}
                />
              )}
              {activeTab === "readiness" && (
                <AtsReadinessPanel
                  checks={analysis.readiness}
                  score={analysis.scores.readiness}
                  onJumpToSection={handleJumpToSection}
                  onUseClassicLayout={handleUseClassicLayout}
                />
              )}
              {activeTab === "text" && <AtsTextPreview resume={resume} />}
            </div>
          </div>
        )}
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-glass-border px-4 py-2.5 text-[11px] text-foreground-secondary sm:px-6">
        <span className="flex items-center gap-1.5">
          <ShieldCheck size={12} className="text-success" />
          Private, local analysis
        </span>
        <span>No AI · No uploads · Not a guarantee of ATS results</span>
      </footer>
    </Dialog>
  );
}
