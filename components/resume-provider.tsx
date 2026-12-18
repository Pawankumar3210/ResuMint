"use client";

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Resume,
  PersonalDetails,
  ProfessionalSummary,
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  CertificationEntry,
  AchievementEntry,
  Declaration,
  CustomSection,
  ReorderableSectionId,
  SkillItem,
  SkillCategory,
  SkillCategoryConfig,
  ResumeTemplate,
  ClassicFont,
  ModernFont,
  ResumeDensity,
} from "@/types/resume";
import { ExperienceType } from "@/types/resume";
import type { SavedResume, ResumeStore, TailoredResumeOrigin } from "@/types/resume-store";
import {
  EMPTY_RESUME,
  DEFAULT_RESUME_STORE,
  mergeResumeWithDefaults,
  migrateResumeStore,
  normalizeResumeStore,
  normalizeTailoredResumeOrigin,
} from "@/constants/resume-defaults";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { createId } from "@/lib/id";
import { buildUniqueResumeName } from "@/utils/resumeNames";
import { downloadResumeBackup } from "@/utils/resumeBackup";

export interface ExternalResumeUpdate {
  store: ResumeStore;
  changedResumes: { id: string; name: string }[];
  receivedAt: number;
}

export interface ResumeContextValue {
  resume: Resume;
  hydrated: boolean;

  // Multi-resume list management -- see ResumeSwitcher. `resume` above
  // always reflects `activeResumeId`'s data, and every method below it
  // only ever reads/writes that one resume, so switching resumes can
  // never mix one resume's content into another.
  resumes: SavedResume[];
  activeResumeId: string;
  switchResume: (id: string) => void;
  createResume: (name?: string) => void;
  createResumeFrom: (
    data: Resume,
    name?: string,
    origin?: TailoredResumeOrigin
  ) => string;
  duplicateResume: (id: string) => void;
  renameResume: (id: string, name: string) => void;
  deleteResume: (id: string) => void;
  downloadBackup: () => string;
  restoreBackup: (store: ResumeStore) => void;
  storageError: boolean;

  /** Set when another tab writes the shared resume store. Resolving it
   *  explicitly prevents two tabs from silently overwriting each other. */
  externalResumeUpdate: ExternalResumeUpdate | null;
  loadExternalResumeUpdate: () => void;
  keepLocalResumeVersion: () => void;

  updatePersonal: (patch: Partial<PersonalDetails>) => void;
  updateSummary: (patch: Partial<ProfessionalSummary>) => void;
  setSummaryEnabled: (enabled: boolean) => void;

  addEducation: () => void;
  updateEducation: (id: string, patch: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;
  moveEducation: (id: string, direction: "up" | "down") => void;
  duplicateEducation: (id: string) => void;
  setEducationEnabled: (enabled: boolean) => void;

  setExperienceTitle: (title: string) => void;
  addExperience: () => void;
  updateExperience: (id: string, patch: Partial<ExperienceEntry>) => void;
  removeExperience: (id: string) => void;
  moveExperience: (id: string, direction: "up" | "down") => void;
  duplicateExperience: (id: string) => void;
  setExperienceEnabled: (enabled: boolean) => void;

  setProjectsTitle: (title: string) => void;
  addProject: () => void;
  updateProject: (id: string, patch: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;
  moveProject: (id: string, direction: "up" | "down") => void;
  duplicateProject: (id: string) => void;
  setProjectsEnabled: (enabled: boolean) => void;

  addSkill: (label: string, category: SkillCategory) => string | null;
  setSkillsTitle: (title: string) => void;
  setSkillsEnabled: (enabled: boolean) => void;
  addSkills: (skills: { label: string; category: SkillCategory }[]) => SkillItem[];
  updateSkill: (id: string, patch: Partial<SkillItem>) => void;
  removeSkill: (id: string) => void;
  removeSkills: (ids: string[]) => void;

  /** Skill category CRUD -- allows users to rename, reorder, add, and
   *  delete categories beyond (or instead of) the four defaults. */
  addSkillCategory: (label: string) => void;
  removeSkillCategory: (id: string) => void;
  updateSkillCategory: (id: string, label: string) => void;
  moveSkillCategory: (id: string, direction: "up" | "down") => void;

  setCertificationsTitle: (title: string) => void;
  addCertification: () => void;
  updateCertification: (id: string, patch: Partial<CertificationEntry>) => void;
  removeCertification: (id: string) => void;
  moveCertification: (id: string, direction: "up" | "down") => void;
  duplicateCertification: (id: string) => void;
  setCertificationsEnabled: (enabled: boolean) => void;

  setAchievementsTitle: (title: string) => void;
  addAchievement: (text: string) => void;
  updateAchievement: (id: string, patch: Partial<AchievementEntry>) => void;
  removeAchievement: (id: string) => void;
  moveAchievement: (id: string, direction: "up" | "down") => void;
  setAchievementsEnabled: (enabled: boolean) => void;

  setLanguagesTitle: (title: string) => void;
  addLanguage: (label: string) => void;
  removeLanguage: (id: string) => void;
  setLanguagesEnabled: (enabled: boolean) => void;

  setDeclarationTitle: (title: string) => void;
  updateDeclaration: (patch: Partial<Declaration>) => void;

  updateCustomSection: (patch: Partial<CustomSection>) => void;
  updateCustomSection2: (patch: Partial<CustomSection>) => void;
  updateCustomSection3: (patch: Partial<CustomSection>) => void;

  /** Swaps a section with its immediate neighbor in resume.sectionOrder
   *  -- a no-op if it's already at that end, same convention as
   *  moveEntry. "personal" is never passed here; it's pinned first and
   *  isn't part of sectionOrder at all (see types/resume.ts). */
  moveSection: (id: ReorderableSectionId, direction: "up" | "down") => void;

  setOnePageFit: (enabled: boolean) => void;
  setTemplate: (template: ResumeTemplate) => void;
  setClassicFont: (font: ClassicFont) => void;
  setModernFont: (font: ModernFont) => void;
  setDensity: (density: ResumeDensity) => void;

  setResume: (resume: Resume) => void;
  clearResume: () => void;
  undo: () => void;
  redo: () => void;
}

export const ResumeContext = createContext<ResumeContextValue | null>(null);

const STORAGE_KEY = "resumint:resume-store";

interface History {
  past: Resume[];
  future: Resume[];
}

export function ResumeProvider({ children }: { children: React.ReactNode }) {
  const { value: store, setValue: setStoreRaw, hydrated, storageError } = useLocalStorage<ResumeStore>(
    STORAGE_KEY,
    DEFAULT_RESUME_STORE,
    migrateResumeStore
  );

  const activeResumeId = store.activeId;
  const resume = useMemo(
    () => store.resumes.find((r) => r.id === activeResumeId)?.data ?? EMPTY_RESUME,
    [store, activeResumeId]
  );

  const [externalResumeUpdate, setExternalResumeUpdate] =
    useState<ExternalResumeUpdate | null>(null);
  const storeRef = useRef(store);

  useEffect(() => {
    storeRef.current = store;
  }, [store]);

  // Cross-tab writes to the resume store are held as a conflict until the
  // person explicitly chooses which tab's version to keep. Applying them
  // automatically would silently discard typing in this tab.
  useEffect(() => {
    if (!hydrated) return;

    function handleStorage(event: StorageEvent) {
      if (event.storageArea !== window.localStorage || event.key !== STORAGE_KEY) {
        return;
      }
      if (!event.newValue) return;

      const incoming = normalizeResumeStore(
        (() => {
          try {
            return JSON.parse(event.newValue);
          } catch {
            return null;
          }
        })()
      );
      if (!incoming) return;
      if (JSON.stringify(incoming) === JSON.stringify(storeRef.current)) return;

      const currentById = new Map(
        storeRef.current.resumes.map((saved) => [saved.id, saved])
      );
      const changedResumes = incoming.resumes
        .filter((saved) => {
          const current = currentById.get(saved.id);
          return (
            !current ||
            current.name !== saved.name ||
            JSON.stringify(current.data) !== JSON.stringify(saved.data)
          );
        })
        .map((saved) => ({ id: saved.id, name: saved.name }));

      if (
        changedResumes.length === 0 &&
        incoming.activeId === storeRef.current.activeId
      ) {
        return;
      }

      setExternalResumeUpdate({
        store: incoming,
        changedResumes,
        receivedAt: Date.now(),
      });
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [hydrated]);

  // Session-only undo/redo history (not persisted -- a fresh page load
  // starts with a clean history, which matches how most editors behave),
  // kept PER RESUME so switching resumes can't let Ctrl+Z on one
  // accidentally undo an edit made on a different one -- each resume's
  // history is independent and preserved while you're away from it.
  // Refs rather than state: history bookkeeping doesn't need to trigger
  // re-renders on its own, only the resume value itself does.
  const historyRef = useRef<Map<string, History>>(new Map());
  const lastPushRef = useRef<Map<string, number>>(new Map());
  const HISTORY_LIMIT = 50;
  const COALESCE_MS = 800;

  const getHistory = useCallback((id: string): History => {
    let h = historyRef.current.get(id);
    if (!h) {
      h = { past: [], future: [] };
      historyRef.current.set(id, h);
    }
    return h;
  }, []);

  /**
   * Every resume mutation funnels through here, always reading and
   * writing only the CURRENTLY ACTIVE resume's data -- every other saved
   * resume in the list is left completely untouched by an edit, which is
   * what makes switching between resumes safe from ever mixing one
   * resume's content into another.
   *
   * Rapid-fire changes (i.e. typing) within COALESCE_MS of each other
   * collapse into a single history entry, so Ctrl+Z undoes "that edit"
   * rather than one keystroke at a time. Structural changes (add/remove
   * entry, clear, demo/import) always push immediately via
   * `discrete: true`.
   */
  const commit = useCallback(
    (updater: (prev: Resume) => Resume, opts?: { discrete?: boolean }) => {
      setStoreRaw((prevStore) => {
        const id = prevStore.activeId;
        const current = prevStore.resumes.find((r) => r.id === id);
        if (!current) return prevStore;

        const history = getHistory(id);
        const now = Date.now();
        const lastPush = lastPushRef.current.get(id) ?? 0;
        if (opts?.discrete || now - lastPush > COALESCE_MS) {
          history.past = [...history.past.slice(-(HISTORY_LIMIT - 1)), current.data];
        }
        lastPushRef.current.set(id, now);
        history.future = [];

        const nextData = updater(current.data);
        return {
          ...prevStore,
          resumes: prevStore.resumes.map((r) =>
            r.id === id ? { ...r, data: nextData, updatedAt: now } : r
          ),
        };
      });
    },
    [setStoreRaw, getHistory]
  );

  const undo = useCallback(() => {
    setStoreRaw((prevStore) => {
      const id = prevStore.activeId;
      const history = getHistory(id);
      const previous = history.past.pop();
      if (!previous) return prevStore;
      const current = prevStore.resumes.find((r) => r.id === id);
      if (!current) return prevStore;
      history.future = [...history.future, current.data];
      return {
        ...prevStore,
        resumes: prevStore.resumes.map((r) => (r.id === id ? { ...r, data: previous } : r)),
      };
    });
  }, [setStoreRaw, getHistory]);

  const redo = useCallback(() => {
    setStoreRaw((prevStore) => {
      const id = prevStore.activeId;
      const history = getHistory(id);
      const next = history.future.pop();
      if (!next) return prevStore;
      const current = prevStore.resumes.find((r) => r.id === id);
      if (!current) return prevStore;
      history.past = [...history.past, current.data];
      return {
        ...prevStore,
        resumes: prevStore.resumes.map((r) => (r.id === id ? { ...r, data: next } : r)),
      };
    });
  }, [setStoreRaw, getHistory]);

  // Generic patcher for the top-level "one object" sections (personal, summary, declaration, custom).
  const patchField = useCallback(
    <K extends "personal" | "summary" | "declaration" | "custom" | "custom2" | "custom3">(
      key: K,
      patch: Partial<Resume[K]>
    ) => {
      commit((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    },
    [commit]
  );

  /** Swaps two adjacent entries in resume.sectionOrder -- mirrors
   *  moveEntry's swap-with-neighbor logic, but on a flat array of ids
   *  rather than an array of {id}-keyed objects. */
  const moveSection = useCallback(
    (id: ReorderableSectionId, direction: "up" | "down") => {
      commit(
        (prev) => {
          const order = prev.sectionOrder;
          const index = order.indexOf(id);
          const targetIndex = direction === "up" ? index - 1 : index + 1;
          if (index === -1 || targetIndex < 0 || targetIndex >= order.length) return prev;
          const next = [...order];
          [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
          return { ...prev, sectionOrder: next };
        },
        { discrete: true }
      );
    },
    [commit]
  );

  // Generic helpers for the repeatable-entry sections (education, experience, ...).
  const addEntry = useCallback(
    <K extends keyof Resume>(key: K, entry: Resume[K] extends Array<infer E> ? E : never) => {
      commit(
        (prev) => ({ ...prev, [key]: [...(prev[key] as unknown[]), entry] } as Resume),
        { discrete: true }
      );
    },
    [commit]
  );

  const updateEntry = useCallback(
    <K extends keyof Resume>(
      key: K,
      id: string,
      patch: Resume[K] extends Array<infer E> ? Partial<E> : never
    ) => {
      commit((prev) => ({
        ...prev,
        [key]: (prev[key] as Array<{ id: string }>).map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      } as Resume));
    },
    [commit]
  );

  const removeEntry = useCallback(
    <K extends keyof Resume>(key: K, id: string) => {
      commit(
        (prev) => ({
          ...prev,
          [key]: (prev[key] as Array<{ id: string }>).filter((item) => item.id !== id),
        } as Resume),
        { discrete: true }
      );
    },
    [commit]
  );

  /** Swaps an entry with its immediate neighbor -- a no-op (returns prev
   *  unchanged) if it's already at that end of the list, so callers don't
   *  need to guard the call themselves. */
  const moveEntry = useCallback(
    <K extends keyof Resume>(key: K, id: string, direction: "up" | "down") => {
      commit(
        (prev) => {
          const list = prev[key] as Array<{ id: string }>;
          const index = list.findIndex((item) => item.id === id);
          const targetIndex = direction === "up" ? index - 1 : index + 1;
          if (index === -1 || targetIndex < 0 || targetIndex >= list.length) return prev;
          const next = [...list];
          [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
          return { ...prev, [key]: next } as Resume;
        },
        { discrete: true }
      );
    },
    [commit]
  );

  /** Clones an entry with a fresh id, inserted directly after the
   *  original -- never the same id as the source, so editing the copy
   *  can never affect the original entry. */
  const duplicateEntry = useCallback(
    <K extends keyof Resume>(key: K, id: string) => {
      commit(
        (prev) => {
          const list = prev[key] as Array<{ id: string }>;
          const index = list.findIndex((item) => item.id === id);
          if (index === -1) return prev;
          const clone = { ...list[index], id: createId() };
          const next = [...list];
          next.splice(index + 1, 0, clone);
          return { ...prev, [key]: next } as Resume;
        },
        { discrete: true }
      );
    },
    [commit]
  );

  // Resume-list management -----------------------------------------

  const switchResume = useCallback(
    (id: string) => {
      setStoreRaw((prevStore) => {
        if (prevStore.activeId === id || !prevStore.resumes.some((r) => r.id === id)) return prevStore;
        return { ...prevStore, activeId: id };
      });
    },
    [setStoreRaw]
  );

  const createResume = useCallback(
    (name?: string) => {
      const id = createId();
      setStoreRaw((prevStore) => ({
        ...prevStore,
        resumes: [
          ...prevStore.resumes,
          {
            id,
            name: name?.trim() || `Resume ${prevStore.resumes.length + 1}`,
            data: EMPTY_RESUME,
            updatedAt: Date.now(),
          },
        ],
        activeId: id,
      }));
    },
    [setStoreRaw]
  );

  const createResumeFrom = useCallback(
    (data: Resume, name?: string, origin?: TailoredResumeOrigin) => {
      const id = createId();
      const safeData = mergeResumeWithDefaults(data, EMPTY_RESUME);
      const tailoredFrom = normalizeTailoredResumeOrigin(origin);
      setStoreRaw((prevStore) => {
        const desiredName =
          name?.trim() || safeData.personal.fullName.trim() || `Resume ${prevStore.resumes.length + 1}`;
        const uniqueName = buildUniqueResumeName(
          prevStore.resumes.map((resume) => resume.name),
          desiredName
        );
        return {
          ...prevStore,
          resumes: [
            ...prevStore.resumes,
            {
              id,
              name: uniqueName,
              data: safeData,
              updatedAt: Date.now(),
              ...(tailoredFrom ? { tailoredFrom } : {}),
            },
          ],
          activeId: id,
        };
      });
      return id;
    },
    [setStoreRaw]
  );

  const duplicateResume = useCallback(
    (id: string) => {
      const newId = createId();
      setStoreRaw((prevStore) => {
        const source = prevStore.resumes.find((r) => r.id === id);
        if (!source) return prevStore;
        return {
          ...prevStore,
          resumes: [
            ...prevStore.resumes,
            {
              id: newId,
              name: `${source.name} (Copy)`,
              data: source.data,
              updatedAt: Date.now(),
              ...(source.tailoredFrom ? { tailoredFrom: source.tailoredFrom } : {}),
            },
          ],
          activeId: newId,
        };
      });
    },
    [setStoreRaw]
  );

  const renameResume = useCallback(
    (id: string, name: string) => {
      if (typeof name !== "string") return;
      const trimmed = name.trim();
      if (!trimmed) return;
      setStoreRaw((prevStore) => ({
        ...prevStore,
        resumes: prevStore.resumes.map((r) => (r.id === id ? { ...r, name: trimmed } : r)),
      }));
    },
    [setStoreRaw]
  );

  const deleteResume = useCallback(
    (id: string) => {
      setStoreRaw((prevStore) => {
        if (prevStore.resumes.length <= 1) return prevStore; // always keep at least one
        const remaining = prevStore.resumes.filter((r) => r.id !== id);
        if (remaining.length === 0) return prevStore;
        const activeId = prevStore.activeId === id ? remaining[0].id : prevStore.activeId;
        historyRef.current.delete(id);
        lastPushRef.current.delete(id);
        return { ...prevStore, resumes: remaining, activeId };
      });
    },
    [setStoreRaw]
  );

  const downloadBackup = useCallback(() => downloadResumeBackup(store), [store]);

  const restoreBackup = useCallback(
    (nextStore: ResumeStore) => {
      const normalized = normalizeResumeStore(nextStore);
      if (!normalized) return;
      historyRef.current.clear();
      lastPushRef.current.clear();
      setExternalResumeUpdate(null);
      setStoreRaw(normalized);
    },
    [setStoreRaw]
  );

  const loadExternalResumeUpdate = useCallback(() => {
    if (!externalResumeUpdate) return;
    setStoreRaw(externalResumeUpdate.store);
    setExternalResumeUpdate(null);
  }, [externalResumeUpdate, setStoreRaw]);

  const keepLocalResumeVersion = useCallback(() => {
    if (!externalResumeUpdate) return;

    // Rewrite this tab's store so the other tab sees this choice rather
    // than continuing to think its version is the saved one.
    setStoreRaw((previous) => ({
      ...previous,
      resumes: previous.resumes.map((saved) => ({ ...saved })),
      activeId: previous.activeId,
    }));
    setExternalResumeUpdate(null);
  }, [externalResumeUpdate, setStoreRaw]);

  const value = useMemo<ResumeContextValue>(
    () => ({
      resume,
      hydrated,

      resumes: store.resumes,
      activeResumeId,
      switchResume,
      createResume,
      createResumeFrom,
      duplicateResume,
      renameResume,
      deleteResume,
      downloadBackup,
      restoreBackup,
      storageError,

      externalResumeUpdate,
      loadExternalResumeUpdate,
      keepLocalResumeVersion,

      updatePersonal: (patch) => patchField("personal", patch),
      updateSummary: (patch) => patchField("summary", patch),
      setSummaryEnabled: (enabled) => commit((prev) => ({ ...prev, summaryEnabled: enabled })),

      addEducation: () =>
        addEntry("education", {
          id: createId(),
          institution: "",
          degree: "",
          branch: "",
          grade: "",
          location: "",
          startMonth: "",
          startYear: "",
          endMonth: "",
          endYear: "",
        }),
      updateEducation: (id, patch) => updateEntry("education", id, patch),
      removeEducation: (id) => removeEntry("education", id),
      moveEducation: (id, direction) => moveEntry("education", id, direction),
      duplicateEducation: (id) => duplicateEntry("education", id),
      setEducationEnabled: (enabled) => commit((prev) => ({ ...prev, educationEnabled: enabled })),

      setExperienceTitle: (title) => commit((prev) => ({ ...prev, experienceTitle: title })),
      addExperience: () =>
        addEntry("experience", {
          id: createId(),
          type: ExperienceType.Internship,
          organization: "",
          role: "",
          location: "",
          description: "",
          bullets: true,
          startMonth: "",
          startYear: "",
          endMonth: "",
          endYear: "",
          current: false,
        }),
      updateExperience: (id, patch) => updateEntry("experience", id, patch),
      removeExperience: (id) => removeEntry("experience", id),
      moveExperience: (id, direction) => moveEntry("experience", id, direction),
      duplicateExperience: (id) => duplicateEntry("experience", id),
      setExperienceEnabled: (enabled) => commit((prev) => ({ ...prev, experienceEnabled: enabled })),

      setProjectsTitle: (title) => commit((prev) => ({ ...prev, projectsTitle: title })),
      addProject: () =>
        addEntry("projects", {
          id: createId(),
          name: "",
          description: "",
          bullets: true,
          techStack: "",
          githubUrl: "",
          liveUrl: "",
          showDates: false,
          startMonth: "",
          startYear: "",
          endMonth: "",
          endYear: "",
          current: false,
        }),
      updateProject: (id, patch) => updateEntry("projects", id, patch),
      removeProject: (id) => removeEntry("projects", id),
      moveProject: (id, direction) => moveEntry("projects", id, direction),
      duplicateProject: (id) => duplicateEntry("projects", id),
      setProjectsEnabled: (enabled) => commit((prev) => ({ ...prev, projectsEnabled: enabled })),

      setSkillsTitle: (title) => commit((prev) => ({ ...prev, skillsTitle: title })),
      setSkillsEnabled: (enabled) => commit((prev) => ({ ...prev, skillsEnabled: enabled })),

      addSkill: (label, category) => {
        const trimmed = label.trim();
        if (!trimmed) return null;
        const entry = { id: createId(), label: trimmed, category };
        addEntry("skills", entry);
        return entry.id;
      },
      addSkills: (skills) => {
        const existing = new Set(
          resume.skills.map((skill) => skill.label.trim().replace(/\s+/g, " ").toLowerCase())
        );
        const additions: SkillItem[] = [];

        for (const skill of skills) {
          const label = skill.label.trim().replace(/\s+/g, " ");
          const key = label.toLowerCase();
          if (!label || existing.has(key)) continue;
          existing.add(key);
          additions.push({ id: createId(), label, category: skill.category });
        }

        if (additions.length === 0) return [];

        commit((prev) => {
          const prevLabels = new Set(
            prev.skills.map((skill) => skill.label.trim().replace(/\s+/g, " ").toLowerCase())
          );
          const finalAdditions = additions.filter(
            (skill) => !prevLabels.has(skill.label.toLowerCase())
          );
          if (finalAdditions.length === 0) return prev;
          return { ...prev, skills: [...prev.skills, ...finalAdditions] };
        }, { discrete: true });

        return additions;
      },
      updateSkill: (id, patch) => updateEntry("skills", id, patch),
      removeSkill: (id) => removeEntry("skills", id),
      removeSkills: (ids) => {
        if (ids.length === 0) return;
        const targetIds = new Set(ids);
        commit((prev) => ({
          ...prev,
          skills: prev.skills.filter((skill) => !targetIds.has(skill.id)),
        }), { discrete: true });
      },

      addSkillCategory: (label) => {
        const trimmed = label.trim();
        if (!trimmed) return;
        commit((prev) => ({
          ...prev,
          skillCategories: [
            ...(prev.skillCategories ?? []),
            { id: createId(), label: trimmed } satisfies SkillCategoryConfig,
          ],
        }));
      },
      removeSkillCategory: (id) => {
        commit((prev) => ({
          ...prev,
          skillCategories: (prev.skillCategories ?? []).filter((c) => c.id !== id),
          // Also remove all skills that belonged to this category so they
          // don't become orphaned entries with no visible home.
          skills: prev.skills.filter((s) => s.category !== id),
        }));
      },
      updateSkillCategory: (id, label) => {
        const trimmed = label.trim();
        if (!trimmed) return;
        commit((prev) => ({
          ...prev,
          skillCategories: (prev.skillCategories ?? []).map((c) =>
            c.id === id ? { ...c, label: trimmed } : c
          ),
        }));
      },
      moveSkillCategory: (id, direction) => {
        commit((prev) => {
          const cats = [...(prev.skillCategories ?? [])];
          const idx = cats.findIndex((c) => c.id === id);
          if (idx === -1) return prev;
          const target = direction === "up" ? idx - 1 : idx + 1;
          if (target < 0 || target >= cats.length) return prev;
          [cats[idx], cats[target]] = [cats[target], cats[idx]];
          return { ...prev, skillCategories: cats };
        }, { discrete: true });
      },

      setCertificationsTitle: (title) => commit((prev) => ({ ...prev, certificationsTitle: title })),
      addCertification: () =>
        addEntry("certifications", {
          id: createId(),
          name: "",
          organization: "",
          month: "",
          year: "",
        }),
      updateCertification: (id, patch) => updateEntry("certifications", id, patch),
      removeCertification: (id) => removeEntry("certifications", id),
      moveCertification: (id, direction) => moveEntry("certifications", id, direction),
      duplicateCertification: (id) => duplicateEntry("certifications", id),
      setCertificationsEnabled: (enabled) => commit((prev) => ({ ...prev, certificationsEnabled: enabled })),

      setAchievementsTitle: (title) => commit((prev) => ({ ...prev, achievementsTitle: title })),
      addAchievement: (text) => {
        if (!text.trim()) return;
        addEntry("achievements", { id: createId(), text: text.trim() });
      },
      updateAchievement: (id, patch) => updateEntry("achievements", id, patch),
      removeAchievement: (id) => removeEntry("achievements", id),
      moveAchievement: (id, direction) => moveEntry("achievements", id, direction),
      setAchievementsEnabled: (enabled) => commit((prev) => ({ ...prev, achievementsEnabled: enabled })),

      setLanguagesTitle: (title) => commit((prev) => ({ ...prev, languagesTitle: title })),
      addLanguage: (label) => {
        if (!label.trim()) return;
        addEntry("languages", { id: createId(), label: label.trim() });
      },
      removeLanguage: (id) => removeEntry("languages", id),
      setLanguagesEnabled: (enabled) => commit((prev) => ({ ...prev, languagesEnabled: enabled })),

      setDeclarationTitle: (title) => commit((prev) => ({ ...prev, declarationTitle: title })),
      updateDeclaration: (patch) => patchField("declaration", patch),

      updateCustomSection: (patch) => patchField("custom", patch),
      updateCustomSection2: (patch) => patchField("custom2", patch),
      updateCustomSection3: (patch) => patchField("custom3", patch),
      moveSection,

      setOnePageFit: (enabled) => commit((prev) => ({ ...prev, onePageFit: enabled })),
      setTemplate: (template) => commit((prev) => ({ ...prev, template })),
      setClassicFont: (font) => commit((prev) => ({ ...prev, classicFont: font })),
      setModernFont: (font) => commit((prev) => ({ ...prev, modernFont: font })),
      setDensity: (density) => commit((prev) => ({ ...prev, density })),

      setResume: (next) => commit(() => next, { discrete: true }),
      clearResume: () =>
        commit((prev) => ({
          ...EMPTY_RESUME,
          template: prev.template,
          onePageFit: prev.onePageFit,
          classicFont: prev.classicFont,
          modernFont: prev.modernFont,
          density: prev.density,
        }), { discrete: true }),
      undo,
      redo,
    }),
    [
      resume,
      hydrated,
      store,
      activeResumeId,
      switchResume,
      createResume,
      createResumeFrom,
      duplicateResume,
      renameResume,
      deleteResume,
      downloadBackup,
      restoreBackup,
      storageError,
      externalResumeUpdate,
      loadExternalResumeUpdate,
      keepLocalResumeVersion,
      patchField,
      addEntry,
      updateEntry,
      removeEntry,
      moveEntry,
      duplicateEntry,
      moveSection,
      commit,
      undo,
      redo,
    ]
  );

  return <ResumeContext.Provider value={value}>{children}</ResumeContext.Provider>;
}
