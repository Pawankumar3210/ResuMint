import type { Resume } from "@/types/resume";

export interface TailoredResumeOrigin {
  sourceResumeId: string;
  sourceResumeName: string;
  createdAt: number;
  baseline: Resume;
}

export interface SavedResume {
  id: string;
  name: string;
  data: Resume;
  updatedAt: number;
  tailoredFrom?: TailoredResumeOrigin;
}

/** The whole multi-resume localStorage payload: every saved resume, plus
 *  which one is currently open in the builder. */
export interface ResumeStore {
  resumes: SavedResume[];
  activeId: string;
  /** Tracks one-time default migrations so an older persisted default can
   *  move to Computer Modern without overriding fonts chosen afterward. */
  fontDefaultsVersion?: number;
}
