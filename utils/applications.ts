import type {
  ApplicationStage,
  ApplicationStore,
  JobApplication,
  JobApplicationDraft,
} from "@/types/application";
import { APPLICATION_STAGES } from "@/types/application";

export const APPLICATION_STORAGE_KEY = "resumint:applications:v1";

export const APPLICATION_STAGE_META: Record<
  ApplicationStage,
  { label: string; description: string }
> = {
  saved: { label: "Saved", description: "Found it, not applied yet" },
  applied: { label: "Applied", description: "Application submitted" },
  interviewing: { label: "Interviewing", description: "In the interview process" },
  offer: { label: "Offer", description: "Offer received" },
  rejected: { label: "Rejected", description: "Closed by the company" },
  withdrawn: { label: "Withdrawn", description: "You stepped away" },
};

export const APPLICATION_STAGE_LABELS = APPLICATION_STAGES.map(
  (stage) => APPLICATION_STAGE_META[stage].label
);

const EMPTY_STORE: ApplicationStore = { version: 1, applications: [] };

export function isApplicationStage(value: unknown): value is ApplicationStage {
  return (
    typeof value === "string" &&
    (APPLICATION_STAGES as readonly string[]).includes(value)
  );
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizedStage(value: unknown): ApplicationStage {
  return isApplicationStage(value) ? value : "saved";
}

function normalizeApplication(loaded: unknown): JobApplication | null {
  if (!loaded || typeof loaded !== "object") return null;
  const candidate = loaded as Partial<JobApplication>;
  if (typeof candidate.id !== "string" || !candidate.id) return null;

  const company = text(candidate.company).trim();
  const role = text(candidate.role).trim();
  if (!company || !role) return null;

  const now = Date.now();
  return {
    id: candidate.id,
    company,
    role,
    stage: normalizedStage(candidate.stage),
    appliedAt: text(candidate.appliedAt),
    location: text(candidate.location),
    source: text(candidate.source),
    jobUrl: text(candidate.jobUrl),
    resumeId: text(candidate.resumeId),
    resumeName: text(candidate.resumeName),
    jobDescription: text(candidate.jobDescription),
    notes: text(candidate.notes),
    nextAction: text(candidate.nextAction),
    nextActionDate: text(candidate.nextActionDate),
    createdAt:
      typeof candidate.createdAt === "number" ? candidate.createdAt : now,
    updatedAt:
      typeof candidate.updatedAt === "number" ? candidate.updatedAt : now,
  };
}

/** Repairs older or partially malformed tracker payloads without allowing
 *  one bad record to discard the whole list. */
export function migrateApplicationStore(
  loaded: unknown,
  fallback: ApplicationStore = EMPTY_STORE
): ApplicationStore {
  if (!loaded || typeof loaded !== "object") return fallback;
  const candidate = loaded as Partial<ApplicationStore>;
  const source = Array.isArray(candidate.applications)
    ? candidate.applications
    : Array.isArray(loaded)
    ? (loaded as unknown[])
    : null;
  if (!source) return fallback;

  const applications = source
    .map(normalizeApplication)
    .filter((application): application is JobApplication => application !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return { version: 1, applications };
}

export function createApplicationRecord(
  draft: JobApplicationDraft,
  id: string,
  now = Date.now()
): JobApplication {
  return {
    ...draft,
    id,
    company: draft.company.trim(),
    role: draft.role.trim(),
    appliedAt: draft.appliedAt.trim(),
    location: draft.location.trim(),
    source: draft.source.trim(),
    jobUrl: draft.jobUrl.trim(),
    resumeId: draft.resumeId.trim(),
    resumeName: draft.resumeName.trim(),
    jobDescription: draft.jobDescription.trim(),
    notes: draft.notes.trim(),
    nextAction: draft.nextAction.trim(),
    nextActionDate: draft.nextActionDate.trim(),
    createdAt: now,
    updatedAt: now,
  };
}

export function applicationStats(applications: JobApplication[]) {
  const today = new Date().toISOString().slice(0, 10);
  const activeStages = new Set<ApplicationStage>(["saved", "applied", "interviewing"]);
  return {
    total: applications.length,
    active: applications.filter((application) => activeStages.has(application.stage))
      .length,
    interviewing: applications.filter(
      (application) => application.stage === "interviewing"
    ).length,
    offers: applications.filter((application) => application.stage === "offer").length,
    followUpsDue: applications.filter(
      (application) =>
        activeStages.has(application.stage) &&
        Boolean(application.nextActionDate) &&
        application.nextActionDate <= today
    ).length,
  };
}

function csvCell(value: string | number): string {
  const raw = String(value ?? "");
  // Neutralize spreadsheet formula injection before quoting.
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function applicationsToCsv(applications: JobApplication[]): string {
  const header = [
    "Company",
    "Role",
    "Stage",
    "Applied date",
    "Location",
    "Source",
    "Job URL",
    "Resume",
    "Next action",
    "Next action date",
    "Notes",
    "Job description",
    "Updated",
  ];
  const rows = applications.map((application) => [
    application.company,
    application.role,
    APPLICATION_STAGE_META[application.stage].label,
    application.appliedAt,
    application.location,
    application.source,
    application.jobUrl,
    application.resumeName,
    application.nextAction,
    application.nextActionDate,
    application.notes,
    application.jobDescription,
    new Date(application.updatedAt).toISOString(),
  ]);
  return [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

export function serializeApplications(applications: JobApplication[]): string {
  return JSON.stringify(
    {
      app: "ResuMint",
      format: "resumint-applications",
      version: 1,
      exportedAt: new Date().toISOString(),
      count: applications.length,
      applications,
    },
    null,
    2
  );
}

export function applicationsFilename(
  extension: "csv" | "json",
  date = new Date()
): string {
  return `ResuMint_Applications_${date.toISOString().slice(0, 10)}.${extension}`;
}
