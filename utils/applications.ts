import type {
  ApplicationMatchSnapshot,
  ApplicationSnapshot,
  ApplicationStage,
  ApplicationStore,
  JobApplication,
  JobApplicationDraft,
} from "@/types/application";
import { APPLICATION_STAGES } from "@/types/application";
import type { Resume } from "@/types/resume";
import { EMPTY_RESUME, mergeResumeWithDefaults } from "@/constants/resume-defaults";
import { createId } from "@/lib/id";

export const APPLICATION_STORAGE_KEY = "resumint:applications:v1";
export const MAX_APPLICATION_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_APPLICATION_IMPORT_ROWS = 5000;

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

function validTimestamp(value: unknown, fallback: number): number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    !Number.isNaN(new Date(value).getTime())
  )
    ? value
    : fallback;
}

function normalizedStage(value: unknown): ApplicationStage {
  return isApplicationStage(value) ? value : "saved";
}

function finiteCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function normalizeMatchSnapshot(value: unknown): ApplicationMatchSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const jobMatch = finiteCount(record.jobMatch);
  const readiness = finiteCount(record.readiness);
  const matchedKeywords = finiteCount(record.matchedKeywords);
  const totalKeywords = finiteCount(record.totalKeywords);
  const criticalMatched = finiteCount(record.criticalMatched);
  const criticalTotal = finiteCount(record.criticalTotal);
  if (
    jobMatch === null ||
    readiness === null ||
    matchedKeywords === null ||
    totalKeywords === null ||
    criticalMatched === null ||
    criticalTotal === null
  ) {
    return null;
  }
  const roleTitle = text(record.roleTitle).trim();
  return {
    jobMatch: Math.min(100, Math.round(jobMatch)),
    readiness: Math.min(100, Math.round(readiness)),
    matchedKeywords: Math.round(matchedKeywords),
    totalKeywords: Math.round(totalKeywords),
    criticalMatched: Math.round(criticalMatched),
    criticalTotal: Math.round(criticalTotal),
    ...(roleTitle ? { roleTitle } : {}),
  };
}

export function normalizeApplicationSnapshot(value: unknown): ApplicationSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const capturedAt = validTimestamp(record.capturedAt, 0);
  if (capturedAt === 0) return null;
  if (!record.resume || typeof record.resume !== "object" || Array.isArray(record.resume)) {
    return null;
  }
  const resume = mergeResumeWithDefaults(record.resume, EMPTY_RESUME);
  const resumeName =
    text(record.resumeName).trim() ||
    resume.personal.fullName.trim() ||
    "Resume";
  const match = normalizeMatchSnapshot(record.match);
  return {
    version: 1,
    capturedAt,
    resume,
    resumeName,
    jobDescription: text(record.jobDescription),
    ...(match ? { match } : {}),
  };
}

export function createApplicationMatchSnapshot(
  input: Omit<ApplicationMatchSnapshot, "roleTitle"> & { roleTitle?: string }
): ApplicationMatchSnapshot {
  const roleTitle = input.roleTitle?.trim();
  return {
    jobMatch: Math.min(100, Math.max(0, Math.round(input.jobMatch))),
    readiness: Math.min(100, Math.max(0, Math.round(input.readiness))),
    matchedKeywords: Math.max(0, Math.round(input.matchedKeywords)),
    totalKeywords: Math.max(0, Math.round(input.totalKeywords)),
    criticalMatched: Math.max(0, Math.round(input.criticalMatched)),
    criticalTotal: Math.max(0, Math.round(input.criticalTotal)),
    ...(roleTitle ? { roleTitle } : {}),
  };
}

export function createApplicationSnapshot(input: {
  resume: Resume;
  resumeName: string;
  jobDescription: string;
  match?: ApplicationMatchSnapshot;
  capturedAt?: number;
}): ApplicationSnapshot {
  const resume = mergeResumeWithDefaults(input.resume, EMPTY_RESUME);
  const resumeName =
    input.resumeName.trim() ||
    resume.personal.fullName.trim() ||
    "Resume";
  const match = input.match ? normalizeMatchSnapshot(input.match) : null;
  return {
    version: 1,
    capturedAt: input.capturedAt ?? Date.now(),
    resume,
    resumeName,
    jobDescription: input.jobDescription.trim(),
    ...(match ? { match } : {}),
  };
}

function normalizeApplication(loaded: unknown): JobApplication | null {
  if (!loaded || typeof loaded !== "object") return null;
  const candidate = loaded as Partial<JobApplication>;
  if (typeof candidate.id !== "string" || !candidate.id) return null;

  const company = text(candidate.company).trim();
  const role = text(candidate.role).trim();
  if (!company || !role) return null;

  const now = Date.now();
  const snapshot = normalizeApplicationSnapshot(candidate.snapshot);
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
    ...(snapshot ? { snapshot } : {}),
    createdAt: validTimestamp(candidate.createdAt, now),
    updatedAt: validTimestamp(candidate.updatedAt, now),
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

  const applications: JobApplication[] = [];
  const seenIds = new Set<string>();
  for (const entry of source) {
    const application = normalizeApplication(entry);
    if (!application) continue;
    if (seenIds.has(application.id)) application.id = createId();
    seenIds.add(application.id);
    applications.push(application);
  }
  applications.sort((a, b) => b.updatedAt - a.updatedAt);

  return { version: 1, applications };
}

export function createApplicationRecord(
  draft: JobApplicationDraft,
  id: string,
  now = Date.now()
): JobApplication {
  const { snapshot: rawSnapshot, ...rest } = draft;
  const snapshot = normalizeApplicationSnapshot(rawSnapshot);
  return {
    ...rest,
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
    ...(snapshot ? { snapshot } : {}),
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

function formatExportTimestamp(value: number): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

function csvCell(value: string | number): string {
  const raw = String(value ?? "");
  // Neutralize spreadsheet formula injection before quoting. Leading
  // whitespace/control characters are included because spreadsheets may
  // still evaluate a formula after them.
  const safe = /^[\s\u0000-\u001f]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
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
    APPLICATION_STAGE_META[application.stage]?.label ?? "Saved",
    application.appliedAt,
    application.location,
    application.source,
    application.jobUrl,
    application.resumeName,
    application.nextAction,
    application.nextActionDate,
    application.notes,
    application.jobDescription,
    formatExportTimestamp(application.updatedAt),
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

function stripBom(value: string): string {
  return value.charCodeAt(0) === 0xfeff ? value.slice(1) : value;
}

function stageFromImportValue(value: unknown): ApplicationStage {
  const raw = text(value).trim().toLowerCase();
  if (isApplicationStage(raw)) return raw;
  return (
    APPLICATION_STAGES.find(
      (stage) => APPLICATION_STAGE_META[stage].label.toLowerCase() === raw
    ) ?? "saved"
  );
}

function draftFromImportedRecord(raw: Record<string, unknown>): JobApplicationDraft | null {
  const company = text(raw.company).trim();
  const role = text(raw.role).trim();
  if (!company || !role) return null;
  const snapshot = normalizeApplicationSnapshot(raw.snapshot);

  return {
    company,
    role,
    stage: stageFromImportValue(raw.stage),
    appliedAt: text(raw.appliedAt),
    location: text(raw.location),
    source: text(raw.source),
    jobUrl: text(raw.jobUrl),
    resumeId: text(raw.resumeId),
    resumeName: text(raw.resumeName),
    jobDescription: text(raw.jobDescription),
    notes: text(raw.notes),
    nextAction: text(raw.nextAction),
    nextActionDate: text(raw.nextActionDate),
    ...(snapshot ? { snapshot } : {}),
  };
}

export function parseApplicationsJson(input: string): JobApplicationDraft[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripBom(input));
  } catch {
    throw new Error("That file isn't valid JSON.");
  }

  let source: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    source = parsed;
  } else if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    if (Array.isArray(record.applications)) source = record.applications;
  }

  if (!source) {
    throw new Error("JSON must contain an applications list.");
  }
  if (source.length > MAX_APPLICATION_IMPORT_ROWS) {
    throw new Error(`Import is limited to ${MAX_APPLICATION_IMPORT_ROWS} applications.`);
  }

  const drafts = source
    .map((entry) =>
      entry && typeof entry === "object"
        ? draftFromImportedRecord(entry as Record<string, unknown>)
        : null
    )
    .filter((draft): draft is JobApplicationDraft => draft !== null);

  if (drafts.length === 0) {
    throw new Error("No valid applications found. Each entry needs a company and role.");
  }
  return drafts;
}

function parseCsvRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"' && cell.length === 0) {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (inQuotes) throw new Error("That CSV file has an unclosed quote.");
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const CSV_FIELD_BY_HEADER: Record<string, keyof JobApplicationDraft> = {
  company: "company",
  role: "role",
  stage: "stage",
  applieddate: "appliedAt",
  location: "location",
  source: "source",
  joburl: "jobUrl",
  resume: "resumeName",
  resumename: "resumeName",
  nextaction: "nextAction",
  nextactiondate: "nextActionDate",
  notes: "notes",
  jobdescription: "jobDescription",
};

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function unprotectCsvCell(value: string): string {
  return /^'[\s\u0000-\u001f]*[=+\-@]/.test(value) ? value.slice(1) : value;
}

export function parseApplicationsCsv(input: string): JobApplicationDraft[] {
  const rows = parseCsvRows(stripBom(input));
  const headerIndex = rows.findIndex((row) => row.some((cell) => cell.trim() !== ""));
  if (headerIndex === -1) throw new Error("That CSV file is empty.");

  const header = rows[headerIndex].map(
    (cell) => CSV_FIELD_BY_HEADER[normalizeHeader(cell)]
  );
  if (!header.includes("company") || !header.includes("role")) {
    throw new Error("CSV needs Company and Role columns.");
  }

  const dataRows = rows
    .slice(headerIndex + 1)
    .filter((row) => row.some((cell) => cell.trim() !== ""));
  if (dataRows.length > MAX_APPLICATION_IMPORT_ROWS) {
    throw new Error(`Import is limited to ${MAX_APPLICATION_IMPORT_ROWS} applications.`);
  }

  const drafts: JobApplicationDraft[] = [];
  for (const row of dataRows) {
    const raw: Record<string, unknown> = {};
    header.forEach((field, index) => {
      if (field) raw[field] = unprotectCsvCell(row[index] ?? "");
    });
    const draft = draftFromImportedRecord(raw);
    if (draft) drafts.push(draft);
  }

  if (drafts.length === 0) {
    throw new Error("No valid applications found. Each row needs a company and role.");
  }
  return drafts;
}

export function parseApplicationsImport(input: string, fileName = ""): JobApplicationDraft[] {
  const cleaned = stripBom(input);
  if (!cleaned.trim()) throw new Error("That file is empty.");

  const lowerName = fileName.trim().toLowerCase();
  if (lowerName.endsWith(".json")) return parseApplicationsJson(cleaned);
  if (lowerName.endsWith(".csv")) return parseApplicationsCsv(cleaned);

  const firstChar = cleaned.trimStart()[0];
  return firstChar === "{" || firstChar === "["
    ? parseApplicationsJson(cleaned)
    : parseApplicationsCsv(cleaned);
}

function keyPart(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export function applicationImportKey(
  application: Pick<JobApplicationDraft, "company" | "role" | "jobUrl" | "appliedAt">
): string {
  return [
    keyPart(application.company),
    keyPart(application.role),
    keyPart(application.jobUrl),
    keyPart(application.appliedAt),
  ].join("|");
}
