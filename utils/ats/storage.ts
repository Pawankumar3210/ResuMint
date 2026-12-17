import { createId } from "@/lib/id";
import type { AtsCheckpoint } from "@/types/ats";

export interface SavedAtsTarget {
  jobDescription: string;
  savedAt: number;
}

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function validTimestamp(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    !Number.isNaN(new Date(value).getTime())
  );
}

/** Repairs persisted ATS targets without allowing one malformed entry to
 *  hide every other saved job description. */
export function normalizeAtsTargets(loaded: unknown): Record<string, SavedAtsTarget> {
  const record = asRecord(loaded);
  if (!record) return {};

  const targets: Record<string, SavedAtsTarget> = {};
  for (const [resumeId, value] of Object.entries(record)) {
    if (UNSAFE_KEYS.has(resumeId)) continue;
    const target = asRecord(value);
    if (!target || typeof target.jobDescription !== "string") continue;
    const jobDescription = target.jobDescription.trim();
    if (!jobDescription) continue;
    targets[resumeId] = {
      jobDescription,
      savedAt: finiteNumber(target.savedAt),
    };
  }
  return targets;
}

export function normalizeAtsCheckpoint(value: unknown): AtsCheckpoint | null {
  const record = asRecord(value);
  if (!record || !validTimestamp(record.createdAt)) return null;

  const source =
    record.source === "auto" || record.source === "manual"
      ? record.source
      : undefined;
  const missingCritical = Array.isArray(record.missingCritical)
    ? record.missingCritical.filter((label): label is string => typeof label === "string")
    : [];

  return {
    id:
      typeof record.id === "string" && record.id.trim()
        ? record.id
        : createId(),
    createdAt: record.createdAt,
    jobFingerprint: typeof record.jobFingerprint === "string" ? record.jobFingerprint : "",
    source,
    jobMatch: finiteNumber(record.jobMatch),
    readiness: finiteNumber(record.readiness),
    criticalMatched: finiteNumber(record.criticalMatched),
    criticalTotal: finiteNumber(record.criticalTotal),
    matchedKeywords: finiteNumber(record.matchedKeywords),
    totalKeywords: finiteNumber(record.totalKeywords),
    missingCritical,
  };
}

export function normalizeAtsCheckpoints(
  loaded: unknown
): Record<string, AtsCheckpoint> {
  const record = asRecord(loaded);
  if (!record) return {};

  const checkpoints: Record<string, AtsCheckpoint> = {};
  for (const [resumeId, value] of Object.entries(record)) {
    if (UNSAFE_KEYS.has(resumeId)) continue;
    const checkpoint = normalizeAtsCheckpoint(value);
    if (checkpoint) checkpoints[resumeId] = checkpoint;
  }
  return checkpoints;
}
