import type {
  Resume,
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  ReorderableSectionId,
  SectionId,
  SkillCategory,
  SkillCategoryConfig,
  ClassicFont,
  ModernFont,
  ResumeDensity,
} from "@/types/resume";
import { ExperienceType, SECTION_IDS } from "@/types/resume";
import type { ResumeStore, SavedResume } from "@/types/resume-store";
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
  experience: [],
  projects: [],
  skills: [],
  skillCategories: DEFAULT_SKILL_CATEGORIES,
  certifications: [],
  certificationsEnabled: true,
  achievements: [],
  achievementsEnabled: true,
  languages: [],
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
  custom: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  custom2: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  custom3: { enabled: false, title: "", body: "", layout: "text", entries: [], column: "right" },
  sectionOrder: DEFAULT_SECTION_ORDER,
  hideEmptySections: false,
  onePageFit: false,
  template: "classic",
  classicFont: "garamond",
  modernFont: "inter",
  density: "standard",
};

const COMPUTER_MODERN_FONT =
  '"CMU Serif", "Latin Modern Roman", "Computer Modern", Georgia, serif';

export const CLASSIC_FONTS: { id: ClassicFont; label: string; fontFamily: string }[] = [
  { id: "garamond", label: "Garamond", fontFamily: '"EB Garamond", Garamond, "Cormorant Garamond", Georgia, serif' },
  { id: "merriweather", label: "Merriweather", fontFamily: '"Merriweather", Georgia, serif' },
  { id: "times", label: "Times New Roman", fontFamily: '"Times New Roman", Times, "Liberation Serif", serif' },
  { id: "lora", label: "Lora", fontFamily: '"Lora", Georgia, serif' },
  { id: "computer-modern", label: "Computer Modern", fontFamily: COMPUTER_MODERN_FONT },
];

export const MODERN_FONTS: { id: ModernFont; label: string; fontFamily: string }[] = [
  { id: "inter", label: "Inter", fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: "geist", label: "Geist Sans", fontFamily: 'var(--font-geist-sans), -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "roboto", label: "Roboto", fontFamily: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "opensans", label: "Open Sans", fontFamily: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { id: "computer-modern", label: "Computer Modern", fontFamily: COMPUTER_MODERN_FONT },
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
  experience: { label: "Experience" },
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

/**
 * Backfills a resume loaded from localStorage with any fields missing
 * from its saved shape -- e.g. a resume saved before Declaration gained
 * `showSignatureName`/`signatureName` would otherwise load with those
 * `undefined`, crashing anywhere that assumes they're always strings/
 * booleans (like `declaration.signatureName.trim()`). Every schema
 * addition to Resume needs to stay backwards-compatible with whatever's
 * already sitting in someone's browser, since there's no server-side
 * migration step for this privacy-first, localStorage-only app.
 *
 * Deliberately shallow beyond the object fields themselves: array fields
 * (education, experience, ...) are trusted wholesale if present and an
 * array, since each entry already carries its own complete shape from
 * when it was created and partial entries aren't a realistic concern.
 * `projects` is the exception -- per-entry fields were added to it after
 * it shipped, so see normalizeProjects below.
 */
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

/** Backfills EducationEntry fields added after the section shipped. */
function normalizeEducation(loaded: unknown, fallback: EducationEntry[]): EducationEntry[] {
  if (!Array.isArray(loaded)) return fallback;
  return loaded
    .filter((entry): entry is EducationEntry => !!entry && typeof entry === "object")
    .map((entry) => ({
      ...entry,
      location: typeof entry.location === "string" ? entry.location : "",
    }));
}

/** Backfills ExperienceEntry fields added after the section shipped.
 *  Older resumes have no `bullets` or `location` keys; default bullets to
 *  true so existing descriptions immediately benefit from the professional
 *  bullet layout, and location to an empty optional string. */
function normalizeExperience(loaded: unknown, fallback: ExperienceEntry[]): ExperienceEntry[] {
  if (!Array.isArray(loaded)) return fallback;
  return loaded
    .filter((entry): entry is ExperienceEntry => !!entry && typeof entry === "object")
    .map((entry) => ({
      ...entry,
      location: typeof entry.location === "string" ? entry.location : "",
      bullets: typeof entry.bullets === "boolean" ? entry.bullets : true,
    }));
}

/** Backfills the fields ProjectEntry gained when optional project dates
 *  were introduced (showDates, start/end month+year, current), plus the
 *  bullet-list preference. Projects saved by an older version of the app
 *  don't have those keys, and their date Selects would otherwise render
 *  uncontrolled once the person ticks "Include dates". */
function normalizeProjects(loaded: unknown, fallback: ProjectEntry[]): ProjectEntry[] {
  if (!Array.isArray(loaded)) return fallback;
  return loaded
    .filter((entry): entry is ProjectEntry => !!entry && typeof entry === "object")
    .map((entry) => ({
      ...entry,
      bullets: typeof entry.bullets === "boolean" ? entry.bullets : true,
      showDates: typeof entry.showDates === "boolean" ? entry.showDates : false,
      startMonth: typeof entry.startMonth === "string" ? entry.startMonth : "",
      startYear: typeof entry.startYear === "string" ? entry.startYear : "",
      endMonth: typeof entry.endMonth === "string" ? entry.endMonth : "",
      endYear: typeof entry.endYear === "string" ? entry.endYear : "",
      current: typeof entry.current === "boolean" ? entry.current : false,
    }));
}

export function mergeResumeWithDefaults(loaded: unknown, fallback: Resume): Resume {
  if (!loaded || typeof loaded !== "object") return fallback;
  const l = loaded as Partial<Resume>;

  const arrayOrFallback = <K extends keyof Resume>(key: K): Resume[K] =>
    Array.isArray(l[key]) ? (l[key] as Resume[K]) : fallback[key];

  const personal = { ...fallback.personal, ...(l.personal ?? {}) };
  if (typeof personal.phone !== "string" || !personal.phone.trim()) {
    personal.phone = DEFAULT_PHONE_PREFIX;
  }

  const summary = { ...fallback.summary, ...(l.summary ?? {}) };
  if (typeof summary.title !== "string" || !summary.title.trim()) {
    summary.title = fallback.summary.title;
  }

  return {
    personal,
    summary,
    summaryEnabled: typeof l.summaryEnabled === "boolean" ? l.summaryEnabled : fallback.summaryEnabled,
    education: normalizeEducation(l.education, fallback.education),
    educationEnabled: typeof l.educationEnabled === "boolean" ? l.educationEnabled : fallback.educationEnabled,
    experience: normalizeExperience(l.experience, fallback.experience),
    projects: normalizeProjects(l.projects, fallback.projects),
    skills: arrayOrFallback("skills"),
    skillCategories:
      Array.isArray(l.skillCategories) && l.skillCategories.length > 0
        ? l.skillCategories
        : (fallback.skillCategories ?? DEFAULT_SKILL_CATEGORIES),
    certifications: arrayOrFallback("certifications"),
    certificationsEnabled:
      typeof l.certificationsEnabled === "boolean" ? l.certificationsEnabled : fallback.certificationsEnabled,
    achievements: arrayOrFallback("achievements"),
    achievementsEnabled:
      typeof l.achievementsEnabled === "boolean" ? l.achievementsEnabled : fallback.achievementsEnabled,
    languages: arrayOrFallback("languages"),
    languagesEnabled: typeof l.languagesEnabled === "boolean" ? l.languagesEnabled : fallback.languagesEnabled,
    declaration: { ...fallback.declaration, ...(l.declaration ?? {}) },
    custom: { ...fallback.custom, ...(l.custom ?? {}) },
    custom2: { ...fallback.custom2, ...(l.custom2 ?? {}) },
    custom3: { ...fallback.custom3, ...(l.custom3 ?? {}) },
    sectionOrder: normalizeSectionOrder(l.sectionOrder),
    hideEmptySections:
      typeof l.hideEmptySections === "boolean" ? l.hideEmptySections : fallback.hideEmptySections ?? false,
    onePageFit: typeof l.onePageFit === "boolean" ? l.onePageFit : fallback.onePageFit ?? false,
    template: l.template === "modern" ? "modern" : (fallback.template ?? "classic"),
    classicFont:
      l.classicFont === "times" ||
      l.classicFont === "merriweather" ||
      l.classicFont === "lora" ||
      l.classicFont === "garamond" ||
      l.classicFont === "computer-modern"
        ? l.classicFont
        : fallback.classicFont ?? "garamond",
    modernFont:
      l.modernFont === "geist" ||
      l.modernFont === "roboto" ||
      l.modernFont === "opensans" ||
      l.modernFont === "inter" ||
      l.modernFont === "computer-modern"
        ? l.modernFont
        : fallback.modernFont ?? "inter",
    density:
      l.density === "compact" || l.density === "relaxed" || l.density === "standard"
        ? l.density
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
};

/** The localStorage key used before multi-resume support existed -- a
 *  single Resume object, not a store. Only ever read (never written) by
 *  migrateResumeStore, to carry an existing person's resume forward. */
const LEGACY_STORAGE_KEY = "resumint:resume-draft";

/** Backfills/repairs a resume store loaded from localStorage, the same
 *  way mergeResumeWithDefaults does for a single resume -- each saved
 *  resume's `data` is passed through mergeResumeWithDefaults too, so a
 *  resume saved by an older version of the app is just as safe here as
 *  it already was for the single-resume case. */
export function normalizeResumeStore(loaded: unknown): ResumeStore | null {
  if (
    loaded === null ||
    typeof loaded !== "object" ||
    !Array.isArray((loaded as Partial<ResumeStore>).resumes) ||
    (loaded as Partial<ResumeStore>).resumes!.length === 0
  ) {
    return null;
  }

  const store = loaded as ResumeStore;
  const resumes: SavedResume[] = store.resumes
    .filter((r): r is SavedResume => !!r && typeof r === "object" && typeof r.id === "string")
    .map((r) => ({
      id: r.id,
      name: typeof r.name === "string" && r.name.trim() ? r.name : "Untitled Resume",
      data: mergeResumeWithDefaults(r.data, EMPTY_RESUME),
      updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now(),
    }));

  if (resumes.length === 0) return null;

  const activeId = resumes.some((r) => r.id === store.activeId) ? store.activeId : resumes[0].id;
  return { resumes, activeId };
}

function mergeResumeStoreWithDefaults(loaded: unknown, fallback: ResumeStore): ResumeStore {
  return normalizeResumeStore(loaded) ?? fallback;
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
  const normalized = mergeResumeStoreWithDefaults(loaded, fallback);
  if (normalized !== fallback) return normalized;

  try {
    if (typeof window !== "undefined") {
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyData = mergeResumeWithDefaults(JSON.parse(legacyRaw), EMPTY_RESUME);
        const id = createId();
        return { resumes: [{ id, name: "My Resume", data: legacyData, updatedAt: Date.now() }], activeId: id };
      }
    }
  } catch {
    // Corrupt legacy data -- fall through to the fresh default store.
  }

  return normalized;
}
