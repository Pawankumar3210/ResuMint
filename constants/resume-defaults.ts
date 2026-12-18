import type {
  Resume,
  PersonalDetails,
  ProfessionalSummary,
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  SkillItem,
  SkillCategory,
  SkillCategoryConfig,
  CertificationEntry,
  AchievementEntry,
  LanguageItem,
  Declaration,
  CustomSection,
  CustomSectionEntry,
  ReorderableSectionId,
  SectionId,
  ClassicFont,
  ModernFont,
  ResumeDensity,
} from "@/types/resume";
import { ExperienceType, SECTION_IDS } from "@/types/resume";
import type { ResumeStore, SavedResume, TailoredResumeOrigin } from "@/types/resume-store";
import { createId } from "@/lib/id";

export const DEFAULT_SKILL_CATEGORIES: SkillCategoryConfig[] = [
  { id: "languages", label: "Languages" },
  { id: "frameworks", label: "Frameworks / Libraries" },
  { id: "tools", label: "Tools / Platforms" },
  { id: "other", label: "Other / Concepts" },
];

/** SECTION_IDS minus "personal" -- see Resume.sectionOrder in
 *  types/resume.ts. Since "custom" is the last entry in SECTION_IDS,
 *  it naturally lands last here too, satisfying "custom sections
 *  appear last by default" without any extra bookkeeping. */
export const DEFAULT_SECTION_ORDER: ReorderableSectionId[] = SECTION_IDS.filter(
  (id): id is ReorderableSectionId => id !== "personal"
);

/** Default country code prefilled into the phone field. It's ordinary
 *  editable text -- people can delete or replace it with another code. */
export const DEFAULT_PHONE_PREFIX = "+91 ";

/** Default heading for the summary section. It's ordinary editable text --
 *  people can rename the section to "Summary", "About", etc. */
export const DEFAULT_SUMMARY_TITLE = "Professional Summary";
export const DEFAULT_EXPERIENCE_TITLE = "Experience";
export const DEFAULT_PROJECTS_TITLE = "Projects";
export const DEFAULT_SKILLS_TITLE = "Skills";
export const DEFAULT_CERTIFICATIONS_TITLE = "Certifications";
export const DEFAULT_ACHIEVEMENTS_TITLE = "Achievements";
export const DEFAULT_LANGUAGES_TITLE = "Languages";
export const DEFAULT_DECLARATION_TITLE = "Declaration";

export const DEFAULT_CLASSIC_FONT: ClassicFont = "computer-modern";
export const DEFAULT_MODERN_FONT: ModernFont = "computer-modern";
const CURRENT_FONT_DEFAULTS_VERSION = 2;

export const EMPTY_RESUME: Resume = {
  personal: {
    fullName: "",
    email: "",
    phone: DEFAULT_PHONE_PREFIX,
    location: "",
    linkedin: "",
    github: "",
    portfolio: "",
    codingProfile: "",
  },
  summary: { title: DEFAULT_SUMMARY_TITLE, text: "" },
  summaryEnabled: true,
  education: [],
  educationEnabled: true,
  experienceTitle: DEFAULT_EXPERIENCE_TITLE,
  experienceEnabled: true,
  experience: [],
  projects: [],
  projectsTitle: DEFAULT_PROJECTS_TITLE,
  projectsEnabled: true,
  skills: [],
  skillsTitle: DEFAULT_SKILLS_TITLE,
  skillsEnabled: true,
  skillCategories: DEFAULT_SKILL_CATEGORIES,
  certifications: [],
  certificationsTitle: DEFAULT_CERTIFICATIONS_TITLE,
  certificationsEnabled: true,
  achievements: [],
  achievementsTitle: DEFAULT_ACHIEVEMENTS_TITLE,
  achievementsEnabled: true,
  languages: [],
  languagesTitle: DEFAULT_LANGUAGES_TITLE,
  languagesEnabled: true,
  declaration: {
    enabled: false,
    text: "",
    place: "",
    date: "",
    showPlace: false,
    showDate: false,
    showSignature: false,
    showSignatureName: false,
    signatureName: "",
  },
  declarationTitle: DEFAULT_DECLARATION_TITLE,
  custom: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  custom2: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  custom3: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  sectionOrder: DEFAULT_SECTION_ORDER,
  hideEmptySections: false,
  onePageFit: false,
  template: "classic",
  classicFont: DEFAULT_CLASSIC_FONT,
  modernFont: DEFAULT_MODERN_FONT,
  density: "standard",
};

export const COMPUTER_MODERN_FONT_FAMILY =
  '"CMU Serif", "Latin Modern Roman", "Computer Modern", Georgia, serif';

export const CLASSIC_FONTS: { id: ClassicFont; label: string; fontFamily: string }[] = [
  { id: "garamond", label: "Garamond", fontFamily: '"EB Garamond", Garamond, "Cormorant Garamond", Georgia, serif' },
  { id: "merriweather", label: "Merriweather", fontFamily: '"Merriweather", Georgia, serif' },
  { id: "times", label: "Times New Roman", fontFamily: '"Times New Roman", Times, "Liberation Serif", serif' },
  { id: "lora", label: "Lora", fontFamily: '"Lora", Georgia, serif' },
  { id: "computer-modern", label: "Computer Modern", fontFamily: COMPUTER_MODERN_FONT_FAMILY },
];

export const MODERN_FONTS: { id: ModernFont; label: string; fontFamily: string }[] = [
  { id: "inter", label: "Inter", fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: "geist", label: "Geist Sans", fontFamily: 'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "roboto", label: "Roboto", fontFamily: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "opensans", label: "Open Sans", fontFamily: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "computer-modern", label: "Computer Modern", fontFamily: COMPUTER_MODERN_FONT_FAMILY },
];

export const DENSITY_OPTIONS: { id: ResumeDensity; label: string; description: string }[] = [
  { id: "compact", label: "Compact", description: "Smaller type, tighter margins" },
  { id: "standard", label: "Standard", description: "Balanced type & spacing" },
  { id: "relaxed", label: "Relaxed", description: "Larger type, generous spacing" },
];

export const SECTION_META: Record<
  SectionId,
  { label: string; optional?: boolean }
> = {
  personal: { label: "Personal Details" },
  summary: { label: DEFAULT_SUMMARY_TITLE, optional: true },
  education: { label: "Education", optional: true },
  experience: { label: DEFAULT_EXPERIENCE_TITLE },
  projects: { label: "Projects" },
  skills: { label: "Skills" },
  certifications: { label: "Certifications", optional: true },
  achievements: { label: "Achievements", optional: true },
  languages: { label: "Languages", optional: true },
  declaration: { label: "Declaration", optional: true },
  custom: { label: "Custom Section", optional: true },
  custom2: { label: "Custom Section 2", optional: true },
  custom3: { label: "Custom Section 3", optional: true },
};

/** Relative weight each section contributes to overall Resume Completion.
 *  Sums to 100. Core sections (personal, education, experience, etc.)
 *  are weighted higher than optional flourishes. Declaration, custom,
 *  and languages are deliberately weighted 0 -- a resume with every
 *  normal section filled in should read as 100%, even if the optional
 *  signature block, custom section, or languages list is unused.
 *  Declaration's 4 points went to personal/education/experience;
 *  languages' 4 points were redistributed across personal/education/
 *  experience/projects. */
export const SECTION_WEIGHTS: Record<SectionId, number> = {
  personal: 19,
  summary: 10,
  education: 18,
  experience: 18,
  projects: 11,
  skills: 10,
  certifications: 7,
  achievements: 7,
  languages: 0,
  declaration: 0,
  custom: 0,
  custom2: 0,
  custom3: 0,
};

export const EXPERIENCE_TYPE_OPTIONS = Object.values(ExperienceType);

export const SKILL_CATEGORY_META: Record<
  SkillCategory,
  { label: string; placeholder: string; suggestions: string[] }
> = {
  languages: {
    label: "Languages",
    placeholder: "Type a language and press Enter",
    suggestions: ["JavaScript", "TypeScript", "Python", "Java", "C++", "SQL", "Go"],
  },
  frameworks: {
    label: "Frameworks / Libraries",
    placeholder: "Type a framework and press Enter",
    suggestions: ["React", "Next.js", "Node.js", "Express", "Tailwind", "Django", "Spring"],
  },
  tools: {
    label: "Tools / Platforms",
    placeholder: "Type a tool and press Enter",
    suggestions: ["Git", "Docker", "Redis", "Postgres", "AWS", "Kubernetes", "Linux"],
  },
  other: {
    label: "Other / Concepts",
    placeholder: "Type a concept and press Enter",
    suggestions: ["DSA", "System Design", "REST APIs", "OOP", "CI/CD", "Testing"],
  },
};

export const MONTH_OPTIONS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export const YEAR_OPTIONS = Array.from({ length: 60 }, (_, i) =>
  String(new Date().getFullYear() + 5 - i)
);

export const MAX_SUMMARY_LENGTH = 600;
export const MAX_PROJECTS = 5;
export const MAX_PROJECT_DESCRIPTION_LENGTH = 500;

type UnknownRecord = Record<string, unknown>;

const EXPERIENCE_TYPES = new Set<string>(Object.values(ExperienceType));
const CLASSIC_FONT_IDS = new Set<string>(CLASSIC_FONTS.map((font) => font.id));
const MODERN_FONT_IDS = new Set<string>(MODERN_FONTS.map((font) => font.id));

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as UnknownRecord)
    : null;
}

function stringOr(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function nonEmptyStringOr(value: unknown, fallback: string): string {
  const text = stringOr(value);
  return text.trim() ? text : fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function finiteNumberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const UNSAFE_ID_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function createUniqueId(value: unknown, seen: Set<string>): string {
  if (
    typeof value === "string" &&
    value.trim() &&
    !UNSAFE_ID_KEYS.has(value) &&
    !seen.has(value)
  ) {
    seen.add(value);
    return value;
  }

  let id = createId();
  while (!id || UNSAFE_ID_KEYS.has(id) || seen.has(id)) id = createId();
  seen.add(id);
  return id;
}

function recordArray(loaded: unknown, fallback: unknown[]): unknown[] {
  if (Array.isArray(loaded)) return loaded;
  return Array.isArray(fallback) ? fallback : [];
}

/** Valid reorderable section ids, for filtering a loaded sectionOrder. */
const VALID_REORDERABLE_IDS = new Set<string>(DEFAULT_SECTION_ORDER);

/** Repairs a loaded sectionOrder: drops anything unrecognized or
 *  duplicated, then appends any valid section id that's missing (e.g.
 *  "custom" itself, for a resume saved before this feature existed, or
 *  any future new section) at the end, in DEFAULT_SECTION_ORDER's
 *  relative order -- so newly-introduced sections always show up
 *  exactly once, and always after whatever the person already had
 *  arranged, rather than silently vanishing or jumping to the front. */
function normalizeSectionOrder(loaded: unknown): ReorderableSectionId[] {
  const seen = new Set<string>();
  const cleaned: ReorderableSectionId[] = Array.isArray(loaded)
    ? loaded.filter((id): id is ReorderableSectionId => {
        if (typeof id !== "string" || !VALID_REORDERABLE_IDS.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      })
    : [];
  const missing = DEFAULT_SECTION_ORDER.filter((id) => !seen.has(id));
  return [...cleaned, ...missing];
}

function normalizePersonal(loaded: unknown, fallback: PersonalDetails): PersonalDetails {
  const record = asRecord(loaded);
  const personal: PersonalDetails = {
    fullName: stringOr(record?.fullName, fallback.fullName),
    email: stringOr(record?.email, fallback.email),
    phone: stringOr(record?.phone, fallback.phone),
    location: stringOr(record?.location, fallback.location),
    linkedin: stringOr(record?.linkedin, fallback.linkedin),
    github: stringOr(record?.github, fallback.github),
    portfolio: stringOr(record?.portfolio, fallback.portfolio),
    codingProfile: stringOr(record?.codingProfile, fallback.codingProfile),
  };
  if (!personal.phone.trim()) personal.phone = DEFAULT_PHONE_PREFIX;
  return personal;
}

function normalizeSummary(
  loaded: unknown,
  fallback: ProfessionalSummary
): ProfessionalSummary {
  const record = asRecord(loaded);
  return {
    title: nonEmptyStringOr(record?.title, fallback.title || DEFAULT_SUMMARY_TITLE),
    text: stringOr(record?.text, fallback.text),
  };
}

function normalizeEducation(loaded: unknown, fallback: EducationEntry[]): EducationEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      institution: stringOr(entry.institution),
      degree: stringOr(entry.degree),
      branch: stringOr(entry.branch),
      grade: stringOr(entry.grade),
      location: stringOr(entry.location),
      startMonth: stringOr(entry.startMonth),
      startYear: stringOr(entry.startYear),
      endMonth: stringOr(entry.endMonth),
      endYear: stringOr(entry.endYear),
    }];
  });
}

function normalizeExperience(loaded: unknown, fallback: ExperienceEntry[]): ExperienceEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    const type =
      typeof entry.type === "string" && EXPERIENCE_TYPES.has(entry.type)
        ? (entry.type as ExperienceType)
        : ExperienceType.Internship;
    return [{
      id: createUniqueId(entry.id, seen),
      type,
      organization: stringOr(entry.organization),
      role: stringOr(entry.role),
      location: stringOr(entry.location),
      description: stringOr(entry.description),
      bullets: booleanOr(entry.bullets, true),
      startMonth: stringOr(entry.startMonth),
      startYear: stringOr(entry.startYear),
      endMonth: stringOr(entry.endMonth),
      endYear: stringOr(entry.endYear),
      current: booleanOr(entry.current, false),
    }];
  });
}

function normalizeProjects(loaded: unknown, fallback: ProjectEntry[]): ProjectEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      name: stringOr(entry.name),
      description: stringOr(entry.description),
      bullets: booleanOr(entry.bullets, true),
      techStack: stringOr(entry.techStack),
      githubUrl: stringOr(entry.githubUrl),
      liveUrl: stringOr(entry.liveUrl),
      showDates: booleanOr(entry.showDates, false),
      startMonth: stringOr(entry.startMonth),
      startYear: stringOr(entry.startYear),
      endMonth: stringOr(entry.endMonth),
      endYear: stringOr(entry.endYear),
      current: booleanOr(entry.current, false),
    }];
  });
}

function normalizeSkills(loaded: unknown, fallback: SkillItem[]): SkillItem[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      label: stringOr(entry.label),
      category: typeof entry.category === "string" ? entry.category : "other",
    }];
  });
}

function normalizeSkillCategories(
  loaded: unknown,
  fallback: SkillCategoryConfig[]
): SkillCategoryConfig[] {
  const seen = new Set<string>();
  const categories = recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      label: nonEmptyStringOr(entry.label, "Other"),
    }];
  });
  if (categories.length > 0) return categories;
  return fallback.map((category) => ({ ...category }));
}

function normalizeCertifications(
  loaded: unknown,
  fallback: CertificationEntry[]
): CertificationEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      name: stringOr(entry.name),
      organization: stringOr(entry.organization),
      month: stringOr(entry.month),
      year: stringOr(entry.year),
    }];
  });
}

function normalizeAchievements(
  loaded: unknown,
  fallback: AchievementEntry[]
): AchievementEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      text: stringOr(entry.text),
    }];
  });
}

function normalizeLanguages(loaded: unknown, fallback: LanguageItem[]): LanguageItem[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      label: stringOr(entry.label),
    }];
  });
}

function normalizeDeclaration(loaded: unknown, fallback: Declaration): Declaration {
  const record = asRecord(loaded);
  return {
    enabled: booleanOr(record?.enabled, fallback.enabled),
    text: stringOr(record?.text, fallback.text),
    place: stringOr(record?.place, fallback.place),
    date: stringOr(record?.date, fallback.date),
    showPlace: booleanOr(record?.showPlace, fallback.showPlace),
    showDate: booleanOr(record?.showDate, fallback.showDate),
    showSignature: booleanOr(record?.showSignature, fallback.showSignature),
    showSignatureName: booleanOr(record?.showSignatureName, fallback.showSignatureName),
    signatureName: stringOr(record?.signatureName, fallback.signatureName),
  };
}

function normalizeCustomEntries(
  loaded: unknown,
  fallback: CustomSectionEntry[]
): CustomSectionEntry[] {
  const seen = new Set<string>();
  return recordArray(loaded, fallback).flatMap((value) => {
    const entry = asRecord(value);
    if (!entry) return [];
    return [{
      id: createUniqueId(entry.id, seen),
      title: stringOr(entry.title),
      organization: stringOr(entry.organization),
      type: stringOr(entry.type),
      location: stringOr(entry.location),
      startMonth: stringOr(entry.startMonth),
      startYear: stringOr(entry.startYear),
      endMonth: stringOr(entry.endMonth),
      endYear: stringOr(entry.endYear),
      current: booleanOr(entry.current, false),
      description: stringOr(entry.description),
      bullets: booleanOr(entry.bullets, true),
    }];
  });
}

function normalizeCustomSection(loaded: unknown, fallback: CustomSection): CustomSection {
  const record = asRecord(loaded);
  const column = record?.column === "left" || record?.column === "right"
    ? record.column
    : fallback.column ?? "right";
  return {
    enabled: booleanOr(record?.enabled, fallback.enabled),
    title: stringOr(record?.title, fallback.title),
    body: stringOr(record?.body, fallback.body),
    layout: record?.layout === "entries" || record?.layout === "text"
      ? record.layout
      : fallback.layout,
    entries: normalizeCustomEntries(record?.entries, fallback.entries),
    column,
  };
}

/**
 * Repairs any resume loaded from localStorage, a share link, or a backup.
 * Every field is rebuilt rather than spread wholesale: persisted data can
 * come from an older schema, a hand-edited JSON file, or a hostile share
 * payload, so renderers must never receive an unexpected type.
 */
export function mergeResumeWithDefaults(loaded: unknown, fallback: Resume): Resume {
  const record = asRecord(loaded);
  if (!record) return fallback;

  return {
    personal: normalizePersonal(record.personal, fallback.personal),
    summary: normalizeSummary(record.summary, fallback.summary),
    summaryEnabled: booleanOr(record.summaryEnabled, fallback.summaryEnabled),
    education: normalizeEducation(record.education, fallback.education),
    educationEnabled: booleanOr(record.educationEnabled, fallback.educationEnabled),
    experienceTitle: nonEmptyStringOr(record.experienceTitle, fallback.experienceTitle || DEFAULT_EXPERIENCE_TITLE),
    experience: normalizeExperience(record.experience, fallback.experience),
    experienceEnabled: booleanOr(record.experienceEnabled, fallback.experienceEnabled),
    projects: normalizeProjects(record.projects, fallback.projects),
    projectsTitle: nonEmptyStringOr(record.projectsTitle, fallback.projectsTitle || DEFAULT_PROJECTS_TITLE),
    projectsEnabled: booleanOr(record.projectsEnabled, fallback.projectsEnabled),
    skills: normalizeSkills(record.skills, fallback.skills),
    skillsTitle: nonEmptyStringOr(record.skillsTitle, fallback.skillsTitle || DEFAULT_SKILLS_TITLE),
    skillsEnabled: booleanOr(record.skillsEnabled, fallback.skillsEnabled),
    skillCategories: normalizeSkillCategories(record.skillCategories, fallback.skillCategories),
    certifications: normalizeCertifications(record.certifications, fallback.certifications),
    certificationsTitle: nonEmptyStringOr(record.certificationsTitle, fallback.certificationsTitle || DEFAULT_CERTIFICATIONS_TITLE),
    certificationsEnabled: booleanOr(record.certificationsEnabled, fallback.certificationsEnabled),
    achievements: normalizeAchievements(record.achievements, fallback.achievements),
    achievementsTitle: nonEmptyStringOr(record.achievementsTitle, fallback.achievementsTitle || DEFAULT_ACHIEVEMENTS_TITLE),
    achievementsEnabled: booleanOr(record.achievementsEnabled, fallback.achievementsEnabled),
    languages: normalizeLanguages(record.languages, fallback.languages),
    languagesTitle: nonEmptyStringOr(record.languagesTitle, fallback.languagesTitle || DEFAULT_LANGUAGES_TITLE),
    languagesEnabled: booleanOr(record.languagesEnabled, fallback.languagesEnabled),
    declaration: normalizeDeclaration(record.declaration, fallback.declaration),
    declarationTitle: nonEmptyStringOr(record.declarationTitle, fallback.declarationTitle || DEFAULT_DECLARATION_TITLE),
    custom: normalizeCustomSection(record.custom, fallback.custom),
    custom2: normalizeCustomSection(record.custom2, fallback.custom2),
    custom3: normalizeCustomSection(record.custom3, fallback.custom3),
    sectionOrder: normalizeSectionOrder(record.sectionOrder),
    hideEmptySections: booleanOr(record.hideEmptySections, fallback.hideEmptySections ?? false),
    onePageFit: booleanOr(record.onePageFit, fallback.onePageFit ?? false),
    template: record.template === "modern" || record.template === "classic"
      ? record.template
      : fallback.template ?? "classic",
    classicFont: typeof record.classicFont === "string" && CLASSIC_FONT_IDS.has(record.classicFont)
      ? (record.classicFont as ClassicFont)
      : fallback.classicFont ?? DEFAULT_CLASSIC_FONT,
    modernFont: typeof record.modernFont === "string" && MODERN_FONT_IDS.has(record.modernFont)
      ? (record.modernFont as ModernFont)
      : fallback.modernFont ?? DEFAULT_MODERN_FONT,
    density: record.density === "compact" || record.density === "relaxed" || record.density === "standard"
      ? (record.density as ResumeDensity)
      : fallback.density ?? "standard",
  };
}

/* ------------------------------------------------------------------ */
/* Multi-resume store                                                  */
/* ------------------------------------------------------------------ */

/** Fixed (not randomly generated) so this is a stable reference across
 *  renders -- it's used as useLocalStorage's initial React state before
 *  hydration, and a non-deterministic id here would cause a hydration
 *  mismatch between server and client. `updatedAt: 0` for the same
 *  reason (no Date.now() at module-eval time). */
export const DEFAULT_RESUME_ID = "default";
export const DEFAULT_RESUME_STORE: ResumeStore = {
  resumes: [{ id: DEFAULT_RESUME_ID, name: "My Resume", data: EMPTY_RESUME, updatedAt: 0 }],
  activeId: DEFAULT_RESUME_ID,
  fontDefaultsVersion: CURRENT_FONT_DEFAULTS_VERSION,
};

/** The localStorage key used before multi-resume support existed -- a
 *  single Resume object, not a store. Only ever read (never written) by
 *  migrateResumeStore, to carry an existing person's resume forward. */
const LEGACY_STORAGE_KEY = "resumint:resume-draft";

export function normalizeTailoredResumeOrigin(
  value: unknown
): TailoredResumeOrigin | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const baselineRecord = asRecord(record.baseline);
  if (!baselineRecord) return undefined;
  const sourceResumeId = nonEmptyStringOr(record.sourceResumeId, "").trim();
  const createdAt = finiteNumberOr(record.createdAt, 0);
  if (!sourceResumeId || createdAt <= 0) return undefined;
  const sourceResumeName = nonEmptyStringOr(
    record.sourceResumeName,
    "Original resume"
  ).trim();
  return {
    sourceResumeId,
    sourceResumeName,
    createdAt,
    baseline: mergeResumeWithDefaults(baselineRecord, EMPTY_RESUME),
  };
}

export function normalizeResumeStore(loaded: unknown): ResumeStore | null {
  const store = asRecord(loaded);
  if (!store || !Array.isArray(store.resumes) || store.resumes.length === 0) {
    return null;
  }

  const seenIds = new Set<string>();
  const resumes: SavedResume[] = [];

  for (const value of store.resumes) {
    const record = asRecord(value);
    if (!record || typeof record.id !== "string") continue;

    const tailoredFrom = normalizeTailoredResumeOrigin(record.tailoredFrom);
    resumes.push({
      id: createUniqueId(record.id, seenIds),
      name: nonEmptyStringOr(record.name, "Untitled Resume"),
      data: mergeResumeWithDefaults(record.data, EMPTY_RESUME),
      updatedAt: finiteNumberOr(record.updatedAt, Date.now()),
      ...(tailoredFrom ? { tailoredFrom } : {}),
    });
  }

  if (resumes.length === 0) return null;

  const activeId =
    typeof store.activeId === "string" && resumes.some((r) => r.id === store.activeId)
      ? store.activeId
      : resumes[0].id;
  const fontDefaultsVersion =
    typeof store.fontDefaultsVersion === "number" &&
    Number.isFinite(store.fontDefaultsVersion)
      ? store.fontDefaultsVersion
      : CURRENT_FONT_DEFAULTS_VERSION;
  return { resumes, activeId, fontDefaultsVersion };
}

function migrateLegacyDefaultFonts(resume: Resume): Resume {
  return {
    ...resume,
    classicFont:
      resume.classicFont === "garamond" ? DEFAULT_CLASSIC_FONT : resume.classicFont,
    modernFont:
      resume.modernFont === "inter" ? DEFAULT_MODERN_FONT : resume.modernFont,
  };
}

/**
 * The merge function passed to useLocalStorage for the resume store.
 * Two cases:
 * 1. The new multi-resume key already has valid data -- just repair/
 *    backfill it via mergeResumeStoreWithDefaults, same as any other
 *    schema migration.
 * 2. Nothing valid under the new key. Before falling back to a fresh
 *    empty store, check whether this browser has a resume saved under
 *    the OLD single-resume key (from before multi-resume support
 *    existed) and carry it forward as this person's first saved resume,
 *    rather than silently discarding it.
 */
export function migrateResumeStore(loaded: unknown, fallback: ResumeStore): ResumeStore {
  const raw = asRecord(loaded);
  const storedVersion =
    raw &&
    typeof raw.fontDefaultsVersion === "number" &&
    Number.isFinite(raw.fontDefaultsVersion)
      ? raw.fontDefaultsVersion
      : 0;
  const normalized = normalizeResumeStore(loaded);
  if (normalized) {
    if (storedVersion >= CURRENT_FONT_DEFAULTS_VERSION) return normalized;
    return {
      ...normalized,
      resumes: normalized.resumes.map((saved) => ({
        ...saved,
        data: migrateLegacyDefaultFonts(saved.data),
      })),
      fontDefaultsVersion: CURRENT_FONT_DEFAULTS_VERSION,
    };
  }

  try {
    if (typeof window !== "undefined") {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyData = mergeResumeWithDefaults(JSON.parse(legacyRaw), EMPTY_RESUME);
        const id = createId();
        return {
          resumes: [{ id, name: "My Resume", data: legacyData, updatedAt: Date.now() }],
          activeId: id,
          fontDefaultsVersion: CURRENT_FONT_DEFAULTS_VERSION,
        };
      }
    }
  } catch {
    // Corrupt legacy data -- fall through to the fresh default store.
  }

  return { ...fallback, fontDefaultsVersion: CURRENT_FONT_DEFAULTS_VERSION };
}
