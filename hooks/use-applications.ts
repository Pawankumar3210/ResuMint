"use client";

import { useCallback } from "react";
import type {
  ApplicationStore,
  JobApplication,
  JobApplicationDraft,
} from "@/types/application";
import { createId } from "@/lib/id";
import {
  APPLICATION_STORAGE_KEY,
  createApplicationRecord,
  migrateApplicationStore,
} from "@/utils/applications";
import { useLocalStorage } from "./use-local-storage";

const EMPTY_APPLICATIONS: ApplicationStore = { version: 1, applications: [] };

function sortApplications(applications: JobApplication[]): JobApplication[] {
  return [...applications].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function useApplications() {
  const {
    value,
    setValue,
    hydrated,
    storageError,
  } = useLocalStorage<ApplicationStore>(
    APPLICATION_STORAGE_KEY,
    EMPTY_APPLICATIONS,
    migrateApplicationStore
  );

  const addApplication = useCallback(
    (draft: JobApplicationDraft) => {
      const application = createApplicationRecord(draft, createId());
      setValue((previous) => ({
        version: 1,
        applications: sortApplications([
          application,
          ...previous.applications,
        ]),
      }));
      return application;
    },
    [setValue]
  );

  const addApplications = useCallback(
    (drafts: JobApplicationDraft[]) => {
      if (drafts.length === 0) return [];
      const now = Date.now();
      const applications = drafts.map((draft) =>
        createApplicationRecord(draft, createId(), now)
      );
      setValue((previous) => ({
        version: 1,
        applications: sortApplications([
          ...applications,
          ...previous.applications,
        ]),
      }));
      return applications;
    },
    [setValue]
  );

  const updateApplication = useCallback(
    (id: string, patch: Partial<JobApplicationDraft>) => {
      setValue((previous) => ({
        version: 1,
        applications: sortApplications(
          previous.applications.map((application) =>
            application.id === id
              ? {
                  ...application,
                  ...patch,
                  company:
                    patch.company !== undefined
                      ? patch.company.trim()
                      : application.company,
                  role:
                    patch.role !== undefined
                      ? patch.role.trim()
                      : application.role,
                  updatedAt: Date.now(),
                }
              : application
          )
        ),
      }));
    },
    [setValue]
  );

  const removeApplication = useCallback(
    (id: string) => {
      setValue((previous) => ({
        version: 1,
        applications: previous.applications.filter(
          (application) => application.id !== id
        ),
      }));
    },
    [setValue]
  );

  return {
    applications: value.applications,
    hydrated,
    storageError,
    addApplication,
    addApplications,
    updateApplication,
    removeApplication,
  } as const;
}
