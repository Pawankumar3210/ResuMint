export const APPLICATION_STAGES = [
  "saved",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

/** One locally stored job application. The resume name is snapshotted so
 *  a record remains understandable if the linked resume is later renamed
 *  or deleted. */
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
