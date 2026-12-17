"use client";

import { useCallback } from "react";
import { useLocalStorage } from "./use-local-storage";
import {
  normalizeAtsTargets,
  type SavedAtsTarget,
} from "@/utils/ats/storage";

export type { SavedAtsTarget } from "@/utils/ats/storage";

const STORAGE_KEY = "resumint:ats-targets:v1";
const EMPTY_TARGETS: Record<string, SavedAtsTarget> = {};

/**
 * Keeps the pasted job description attached to the resume it was analyzed
 * against. Keys are resume IDs so switching or duplicating resumes never
 * leaks one role's target into another.
 */
export function useAtsTargets() {
  const { value: targets, setValue, hydrated } = useLocalStorage<
    Record<string, SavedAtsTarget>
  >(STORAGE_KEY, EMPTY_TARGETS, normalizeAtsTargets);

  const saveTarget = useCallback(
    (resumeId: string, jobDescription: string) => {
      if (typeof resumeId !== "string" || typeof jobDescription !== "string") return;
      const text = jobDescription.trim();
      if (!resumeId || !text) return;

      setValue((previous) => ({
        ...previous,
        [resumeId]: { jobDescription: text, savedAt: Date.now() },
      }));
    },
    [setValue]
  );

  const clearTarget = useCallback(
    (resumeId: string) => {
      setValue((previous) => {
        if (!previous[resumeId]) return previous;
        const next = { ...previous };
        delete next[resumeId];
        return next;
      });
    },
    [setValue]
  );

  return { targets, hydrated, saveTarget, clearTarget };
}
