"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { useRegisterAppAction } from "@/hooks/use-app-actions";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { useResume } from "@/hooks/use-resume";
import { BuilderHeader } from "./builder-header";
import { BuilderSidebar } from "./builder-sidebar";
import { SECTION_IDS, type SectionId } from "@/types/resume";

const BUILDER_UI_KEY = "resumint:builder-ui:v1";

interface BuilderUiState {
  activeSection: string | null;
  scrollTop: number;
}

const EMPTY_BUILDER_UI: Record<string, BuilderUiState> = {};
const VALID_BUILDER_SECTIONS = new Set<string>(SECTION_IDS);
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function normalizeBuilderUi(loaded: unknown): Record<string, BuilderUiState> {
  if (!loaded || typeof loaded !== "object" || Array.isArray(loaded)) {
    return EMPTY_BUILDER_UI;
  }

  const normalized: Record<string, BuilderUiState> = {};
  for (const [resumeId, value] of Object.entries(loaded)) {
    if (UNSAFE_KEYS.has(resumeId) || !value || typeof value !== "object" || Array.isArray(value)) {
      continue;
    }
    const state = value as Partial<BuilderUiState>;
    const activeSection =
      state.activeSection === null ||
      (typeof state.activeSection === "string" && VALID_BUILDER_SECTIONS.has(state.activeSection))
        ? state.activeSection
        : "personal";
    normalized[resumeId] = {
      activeSection,
      scrollTop:
        typeof state.scrollTop === "number" && Number.isFinite(state.scrollTop)
          ? Math.max(0, state.scrollTop)
          : 0,
    };
  }
  return normalized;
}

/**
 * Owns only the "which section is expanded" state. Resume data itself
 * lives in ResumeContext (global, per architecture spec) -- this
 * component is pure layout/orchestration.
 */
export function ResumeBuilder() {
  const { activeResumeId } = useResume();
  const {
    value: builderUi,
    setValue: setBuilderUi,
    hydrated: builderUiHydrated,
  } = useLocalStorage<Record<string, BuilderUiState>>(
    BUILDER_UI_KEY,
    EMPTY_BUILDER_UI,
    normalizeBuilderUi
  );
  const [activeSection, setActiveSection] = useState<string | null>("personal");
  const scrollerRef = useRef<HTMLDivElement>(null);
  const restoredResumeRef = useRef<string | null>(null);
  const scrollSaveTimerRef = useRef<number | null>(null);

  const updateBuilderUi = useCallback(
    (patch: Partial<BuilderUiState>) => {
      if (!activeResumeId || !builderUiHydrated) return;

      setBuilderUi((previous) => {
        const current = previous[activeResumeId] ?? {
          activeSection: "personal",
          scrollTop: 0,
        };
        const next = { ...current, ...patch };
        if (
          current.activeSection === next.activeSection &&
          current.scrollTop === next.scrollTop
        ) {
          return previous;
        }
        return { ...previous, [activeResumeId]: next };
      });
    },
    [activeResumeId, builderUiHydrated, setBuilderUi]
  );

  useEffect(() => {
    if (!builderUiHydrated || restoredResumeRef.current === activeResumeId) {
      return;
    }

    restoredResumeRef.current = activeResumeId;
    const saved = builderUi[activeResumeId];
    setActiveSection(saved?.activeSection ?? "personal");

    const targetScroll = saved?.scrollTop ?? 0;
    if (targetScroll === 0) return;

    const timer = window.setTimeout(() => {
      scrollerRef.current?.scrollTo({ top: targetScroll, behavior: "auto" });
    }, 360);
    return () => window.clearTimeout(timer);
  }, [activeResumeId, builderUi, builderUiHydrated]);

  useEffect(
    () => () => {
      if (scrollSaveTimerRef.current !== null) {
        window.clearTimeout(scrollSaveTimerRef.current);
      }
    },
    []
  );

  const handleActiveSectionChange = useCallback(
    (id: string | null) => {
      setActiveSection(id);
      updateBuilderUi({ activeSection: id });
    },
    [updateBuilderUi]
  );

  const handleBuilderScroll = useCallback(() => {
    if (!builderUiHydrated) return;

    const top = scrollerRef.current?.scrollTop ?? 0;
    if (scrollSaveTimerRef.current !== null) {
      window.clearTimeout(scrollSaveTimerRef.current);
    }
    scrollSaveTimerRef.current = window.setTimeout(() => {
      scrollSaveTimerRef.current = null;
      updateBuilderUi({ scrollTop: top });
    }, 180);
  }, [builderUiHydrated, updateBuilderUi]);

  // Lets the Command Palette and ATS Insights expand AND scroll to a
  // section from anywhere in the app.
  const jumpToSection = useCallback(
    (id: SectionId) => {
      handleActiveSectionChange(id);
      window.setTimeout(() => {
        const trigger = document.getElementById(`accordion-trigger-${id}`);
        if (!trigger) return;

        const scroller = trigger.closest<HTMLElement>("[data-resume-scroll]");
        if (scroller) {
          const top =
            trigger.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top +
            scroller.scrollTop;
          scroller.scrollTo({ top: Math.max(0, top - 8), behavior: "smooth" });
        } else {
          trigger.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        trigger.focus({ preventScroll: true });
      }, 420);
    },
    [handleActiveSectionChange]
  );

  useRegisterAppAction("jumpToSection", jumpToSection);

  return (
    <GlassCard className="glass-panel flex h-full min-h-0 flex-col overflow-hidden">
      <BuilderHeader />
      {/* min-h-0 is required here: a flex item's default min-height is
          "auto" (fit-to-content), which silently defeats flex-1 +
          overflow-y-auto and lets this grow past the card's real height
          instead of scrolling internally. */}
      <div
        ref={scrollerRef}
        data-resume-scroll
        onScroll={handleBuilderScroll}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <BuilderSidebar
          activeSection={activeSection}
          onActiveSectionChange={handleActiveSectionChange}
        />
      </div>
    </GlassCard>
  );
}
