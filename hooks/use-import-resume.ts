"use client";

import { useCallback, useState } from "react";
import { useResume } from "./use-resume";
import { extractRawText, parseResumeText, type ParsedResumeResult } from "@/utils/resumeParser";
import type { ImportStage, ImportSelection } from "@/types/import";
import type { CustomSection, ReorderableSectionId, SectionId } from "@/types/resume";
import { isNonEmpty } from "@/utils/resumeValidation";
import { importLoadState } from "@/lib/programmatic-load-state";
import {
  hasCustomSectionBody,
  hasCustomSectionContent,
} from "@/utils/customSections";
import { DEFAULT_PHONE_PREFIX, DEFAULT_SECTION_ORDER } from "@/constants/resume-defaults";
import {
  assertImportFileSize,
  assertTextLength,
  getImportErrorMessage,
} from "@/utils/importLimits";

/** Sections the importer attempts to detect and allows the person to select. */
const IMPORTABLE_SECTIONS: SectionId[] = [
  "personal",
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "languages",
  "declaration",
  "custom",
  "custom2",
  "custom3",
];

const REORDERABLE_IMPORT_SECTIONS: ReorderableSectionId[] = [
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "languages",
  "declaration",
  "custom",
  "custom2",
  "custom3",
];

const CUSTOM_SECTION_IDS = ["custom", "custom2", "custom3"] as const;

function isDefaultPhoneValue(value: string): boolean {
  return value.trim() === DEFAULT_PHONE_PREFIX.trim();
}

function isPersonalFieldEmpty(value: string | undefined, key?: string): boolean {
  if (key === "phone" && value) return isDefaultPhoneValue(value);
  return !isNonEmpty(value ?? "");
}

function isCustomSectionEmpty(section: CustomSection): boolean {
  return !hasCustomSectionContent(section);
}

function mergeSectionOrder(order: ReorderableSectionId[]): ReorderableSectionId[] {
  const seen = new Set<ReorderableSectionId>();
  const merged: ReorderableSectionId[] = [];
  for (const id of [...order, ...DEFAULT_SECTION_ORDER]) {
    if (seen.has(id)) continue;
    seen.add(id);
    merged.push(id);
  }
  return merged;
}

function hasCustomisedSectionOrder(resume: ReturnType<typeof useResume>["resume"]): boolean {
  if (resume.sectionOrder.length !== DEFAULT_SECTION_ORDER.length) return true;
  return resume.sectionOrder.some((id, index) => id !== DEFAULT_SECTION_ORDER[index]);
}

function isResumeEffectivelyEmpty(resume: ReturnType<typeof useResume>["resume"]): boolean {
  if (hasCustomisedSectionOrder(resume)) return false;
  if (isNonEmpty(resume.summary.text)) return false;
  if (resume.education.length || resume.experience.length || resume.projects.length) return false;
  if (resume.skills.length || resume.certifications.length || resume.achievements.length) return false;
  if (resume.languages.length) return false;
  if (resume.declaration.text.trim() || resume.declaration.place.trim() || resume.declaration.date.trim()) {
    return false;
  }
  if (CUSTOM_SECTION_IDS.some((id) => resume[id].enabled && hasCustomSectionContent(resume[id]))) {
    return false;
  }
  return true;
}

export function useImportResume() {
  const { resume, setResume } = useResume();
  const [stage, setStage] = useState<ImportStage>("idle");
  const [result, setResult] = useState<ParsedResumeResult | null>(null);
  const [selection, setSelection] = useState<ImportSelection>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSectionEmpty = useCallback(
    (id: SectionId): boolean => {
      if (id === "personal") {
        return Object.entries(resume.personal).every(([key, value]) => {
          if (key === "phone" && isDefaultPhoneValue(value)) return true;
          return !isNonEmpty(value);
        });
      }
      if (id === "summary") return !isNonEmpty(resume.summary.text);
      if (id === "custom" || id === "custom2" || id === "custom3") {
        return isCustomSectionEmpty(resume[id]);
      }
      if (id === "declaration") {
        return !(
          isNonEmpty(resume.declaration.text) ||
          isNonEmpty(resume.declaration.place) ||
          isNonEmpty(resume.declaration.date)
        );
      }
      const value = resume[id];
      return Array.isArray(value) ? value.length === 0 : true;
    },
    [resume]
  );

  const handleFile = useCallback(
    async (file: File) => {
      setStage("parsing");
      setErrorMessage(null);
      try {
        assertImportFileSize(file);
        let parsed;
        if (file.name.toLowerCase().endsWith(".json")) {
          // JSON Resume import -- dynamically imported, same lazy-loading
          // pattern as PDF/DOCX to keep it out of the initial bundle.
          const { parseJsonResume } = await import("@/utils/jsonResume");
          const text = await file.text();
          assertTextLength(text.length);
          parsed = parseJsonResume(text);
        } else {
          const text = await extractRawText(file);
          assertTextLength(text.length);
          parsed = parseResumeText(text);
        }
        setResult(parsed);

        // Default-check only sections that (a) were actually detected and
        // (b) are currently empty in the resume -- never pre-select an
        // overwrite of something the person already wrote themselves.
        const defaults: ImportSelection = {};
        for (const id of IMPORTABLE_SECTIONS) {
          const detected =
            id === "personal"
              ? Object.entries(parsed.data.personal ?? {}).some(
                  ([key, value]) => typeof value === "string" && isPersonalFieldEmpty(value, key) === false
                )
              : id === "summary"
                ? !!parsed.data.summary?.text
                : id === "declaration"
                  ? !!(
                      parsed.data.declaration?.text ||
                      parsed.data.declaration?.place ||
                      parsed.data.declaration?.date
                    )
                  : id === "custom" || id === "custom2" || id === "custom3"
                    ? hasCustomSectionBody(parsed.data[id])
                    : Array.isArray(parsed.data[id]) && (parsed.data[id] as unknown[]).length > 0;
          defaults[id] = detected && isSectionEmpty(id);
        }
        setSelection(defaults);
        setStage("preview");
      } catch (error) {
        setErrorMessage(getImportErrorMessage(error));
        setStage("error");
      }
    },
    [isSectionEmpty]
  );

  const toggleSelection = useCallback((id: SectionId) => {
    setSelection((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const reset = useCallback(() => {
    setStage("idle");
    setResult(null);
    setSelection({});
    setErrorMessage(null);
  }, []);

  const confirmImport = useCallback(() => {
    if (!result) return;

    const resumeWasEmpty = isResumeEffectivelyEmpty(resume);
    const next = { ...resume };
    const imported = new Set<ReorderableSectionId>();

    if (selection.personal && result.data.personal) {
      next.personal = { ...resume.personal };
      for (const [key, value] of Object.entries(result.data.personal)) {
        const k = key as keyof typeof next.personal;
        if (isPersonalFieldEmpty(next.personal[k], key) && isNonEmpty(value ?? "")) {
          next.personal[k] = value as string;
        }
      }
    }
    if (selection.summary && result.data.summary) {
      next.summary = result.data.summary;
      next.summaryEnabled = true;
      imported.add("summary");
    }
    if (selection.education && result.data.education) {
      next.education = result.data.education;
      next.educationEnabled = true;
      imported.add("education");
    }
    if (selection.experience && result.data.experience) {
      next.experience = result.data.experience;
      next.experienceEnabled = true;
      if (result.data.experienceTitle) next.experienceTitle = result.data.experienceTitle;
      imported.add("experience");
    }
    if (selection.projects && result.data.projects) {
      next.projects = result.data.projects;
      next.projectsEnabled = true;
      if (result.data.projectsTitle) next.projectsTitle = result.data.projectsTitle;
      imported.add("projects");
    }
    if (selection.skills && result.data.skills) {
      next.skills = result.data.skills;
      next.skillsEnabled = true;
      if (result.data.skillCategories?.length) next.skillCategories = result.data.skillCategories;
      if (result.data.skillsTitle) next.skillsTitle = result.data.skillsTitle;
      imported.add("skills");
    }
    if (selection.certifications && result.data.certifications) {
      next.certifications = result.data.certifications;
      next.certificationsEnabled = true;
      if (result.data.certificationsTitle) {
        next.certificationsTitle = result.data.certificationsTitle;
      }
      imported.add("certifications");
    }
    if (selection.achievements && result.data.achievements) {
      next.achievements = result.data.achievements;
      next.achievementsEnabled = true;
      if (result.data.achievementsTitle) next.achievementsTitle = result.data.achievementsTitle;
      imported.add("achievements");
    }
    if (selection.languages && result.data.languages) {
      next.languages = result.data.languages;
      next.languagesEnabled = true;
      if (result.data.languagesTitle) next.languagesTitle = result.data.languagesTitle;
      imported.add("languages");
    }
    if (selection.declaration && result.data.declaration) {
      next.declaration = { ...result.data.declaration, enabled: true };
      if (result.data.declarationTitle) next.declarationTitle = result.data.declarationTitle;
      imported.add("declaration");
    }
    for (const id of CUSTOM_SECTION_IDS) {
      if (selection[id] && result.data[id]) {
        next[id] = { ...result.data[id]!, enabled: true, column: result.data[id]!.column ?? "right" };
        imported.add(id);
      }
    }

    if (resumeWasEmpty) {
      const detectedOrder = (result.sectionOrder ?? []).filter(
        (id) => REORDERABLE_IMPORT_SECTIONS.includes(id) && imported.has(id)
      );
      next.sectionOrder =
        detectedOrder.length > 0
          ? mergeSectionOrder(detectedOrder)
          : DEFAULT_SECTION_ORDER;

      // The empty resume starts with optional sections enabled so the person
      // can opt into them. After an import, only sections that actually
      // received content should stay on -- otherwise empty Summary,
      // Achievements, etc. appear as placeholder sections after the real data.
      next.summaryEnabled = isNonEmpty(next.summary.text);
      next.educationEnabled = next.education.length > 0;
      next.experienceEnabled = next.experience.length > 0;
      next.projectsEnabled = next.projects.length > 0;
      next.skillsEnabled = next.skills.length > 0;
      next.certificationsEnabled = next.certifications.length > 0;
      next.achievementsEnabled = next.achievements.length > 0;
      next.languagesEnabled = next.languages.length > 0;
      for (const id of CUSTOM_SECTION_IDS) {
        next[id] = {
          ...next[id],
          enabled: next[id].enabled && (!isCustomSectionEmpty(next[id]) || imported.has(id)),
        };
        if (!hasCustomSectionBody(next[id])) next[id] = { ...next[id], enabled: false };
      }
    } else {
      next.sectionOrder = mergeSectionOrder(resume.sectionOrder);
    }

    next.hideEmptySections = true;

    importLoadState.active = true;
    setResume(next);
    reset();
    setTimeout(() => {
      importLoadState.active = false;
    }, 150);
  }, [result, selection, resume, setResume, reset]);

  return {
    stage,
    result,
    selection,
    errorMessage,
    handleFile,
    toggleSelection,
    confirmImport,
    reset,
    isSectionEmpty,
  };
}
