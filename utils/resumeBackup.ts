import type { ResumeStore } from "@/types/resume-store";
import { normalizeResumeStore } from "@/constants/resume-defaults";
import { downloadBlob } from "@/lib/download-file";

export const RESUME_BACKUP_FORMAT = "resumint-backup";
export const RESUME_BACKUP_VERSION = 1;
export const MAX_RESUME_BACKUP_BYTES = 10 * 1024 * 1024;

export interface ResumeBackup {
  app: "ResuMint";
  format: typeof RESUME_BACKUP_FORMAT;
  version: typeof RESUME_BACKUP_VERSION;
  exportedAt: string;
  resumeCount: number;
  store: ResumeStore;
}

export function createResumeBackup(store: ResumeStore): ResumeBackup {
  return {
    app: "ResuMint",
    format: RESUME_BACKUP_FORMAT,
    version: RESUME_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    resumeCount: store.resumes.length,
    store,
  };
}

export function serializeResumeBackup(store: ResumeStore): string {
  return JSON.stringify(createResumeBackup(store), null, 2);
}

export function resumeBackupFilename(date = new Date()): string {
  return `ResuMint_Backup_${date.toISOString().slice(0, 10)}.json`;
}

export function downloadResumeBackup(store: ResumeStore): string {
  const filename = resumeBackupFilename();
  downloadBlob(new Blob([serializeResumeBackup(store)], { type: "application/json" }), filename);
  return filename;
}

export function parseResumeBackup(text: string): ResumeStore {
  if (!text.trim()) throw new Error("This backup file is empty.");
  if (text.length > MAX_RESUME_BACKUP_BYTES) throw new Error("This backup file is too large.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("This file isn't a ResuMint backup.");
  }

  const candidate = parsed as Record<string, unknown>;
  let storeCandidate: unknown = candidate;

  if ("format" in candidate) {
    if (candidate.format !== RESUME_BACKUP_FORMAT) {
      throw new Error("This file isn't a ResuMint backup.");
    }
    if (candidate.version !== RESUME_BACKUP_VERSION) {
      throw new Error("This backup was created by a newer version of ResuMint.");
    }
    storeCandidate = candidate.store;
  }

  const store = normalizeResumeStore(storeCandidate);
  if (!store) throw new Error("The backup doesn't contain any valid resumes.");
  return store;
}
