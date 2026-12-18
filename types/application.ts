import type { Resume } from "./resume";

export const APPLICATION_STAGES = [
  "saved",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

export interface ApplicationMatchSnapshot {
  jobMatch: number;
  readiness: number;
  matchedKeywords: number;
  totalKeywords: number;
  criticalMatched: number;
  criticalTotal: number;
  roleTitle?: string;
}

export interface ApplicationSnapshot {
  version: 1;
  capturedAt: number;
  resume: Resume;
  resumeName: string;
  jobDescription: string;
  match?: ApplicationMatchSnapshot;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  stage: ApplicationStage;
  appliedAt: string;
  location: string;
  source: string;
  jobUrl: string;
  resumeId: string;
  resumeName: string;
  jobDescription: string;
  notes: string;
  nextAction: string;
  nextActionDate: string;
  snapshot?: ApplicationSnapshot;
  createdAt: number;
  updatedAt: number;
}

export type JobApplicationDraft = Omit<
  JobApplication,
  "id" | "createdAt" | "updatedAt"
>;

export interface ApplicationStore {
  version: 1;
  applications: JobApplication[];
}
