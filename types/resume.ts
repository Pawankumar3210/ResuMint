/** ---------------------------------------------------------------------
 * ResuMint data model.
 * Kept intentionally flat (per technical spec: "avoid deeply nested
 * objects") so it serializes cleanly to localStorage and maps directly
 * onto PDF/DOCX renderers later.
 * ------------------------------------------------------------------- */

export interface PersonalDetails {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string; // optional
  codingProfile: string; // optional -- e.g. LeetCode, HackerRank
}

export interface ProfessionalSummary {
  /** Heading shown for this section. Defaults to "Professional Summary";
   *  editable so people can use "Summary", "About", "Profile", etc. */
  title: string;
  text: string; // max 300 characters, enforced in the UI layer
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  branch: string;
  grade: string; // CGPA or percentage, free text by design (both formats exist)
  location: string; // optional -- institution city/campus
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
}

export enum ExperienceType {
  Internship = "Internship",
  FullTime = "Full-Time",
  PartTime = "Part-Time",
  Volunteer = "Volunteer",
  Freelance = "Freelance",
  Club = "Club Experience",
  Leadership = "Leadership",
}

export interface ExperienceEntry {
  id: string;
  type: ExperienceType;
  organization: string;
  role: string;
  location: string; // optional -- office/city or "Remote"
  description: string;
  /** When true (the default), each non-empty description line renders as
   *  a bullet; when false, the description renders as a paragraph. */
  bullets: boolean;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  current: boolean; // "present" toggle, disables end date
}

export interface ProjectEntry {
  id: string;
  name: string;
  description: string;
  /** When true (the default), each non-empty description line renders as
   *  a bullet; when false, the description renders as a paragraph. */
  bullets: boolean;
  techStack: string; // optional -- free text, e.g. "React, Node.js, PostgreSQL"
  githubUrl: string; // optional
  liveUrl: string; // optional
  /** Dates are opt-in per project -- when false (the default), the date
   *  fields are hidden in the builder and every export renders the
   *  project exactly as it did before dates existed. */
  showDates: boolean;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  current: boolean; // "ongoing" toggle, disables end date
}

export interface SkillCategoryConfig {
  id: string;
  label: string;
}

export const SKILL_CATEGORIES = ["languages", "frameworks", "tools", "other"] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number] | string;

export interface SkillItem {
  id: string;
  label: string;
  category: SkillCategory;
}

export interface CertificationEntry {
  id: string;
  name: string;
  organization: string;
  month: string;
  year: string;
}

export interface AchievementEntry {
  id: string;
  text: string;
}

export interface LanguageItem {
  id: string;
  label: string;
}

export interface Declaration {
  enabled: boolean;
  text: string;
  place: string;
  date: string;
  showPlace: boolean;
  showDate: boolean;
  showSignature: boolean;
  showSignatureName: boolean;
  signatureName: string;
}

export type CustomSectionColumn = "left" | "right";

/** How a custom section's content is rendered. "text" is the original
 *  free-text paragraph; "entries" renders each item with a heading,
 *  dates, and bullet/paragraph description like the Experience section. */
export type CustomSectionLayout = "text" | "entries";

export interface CustomSectionEntry {
  id: string;
  title: string;
  organization: string;
  /** Free-form label shown under the title, e.g. "Club Experience". */
  type: string;
  location: string;
  startMonth: string;
  startYear: string;
  endMonth: string;
  endYear: string;
  current: boolean;
  description: string;
  bullets: boolean;
}

/** A user-defined section, toggleable on/off the same way
 *  Declaration/Achievements are. Three independent slots are supported
 *  (see Resume.custom / Resume.custom2 / Resume.custom3 below) rather
 *  than a dynamic list -- covers "I want extra sections the builder
 *  doesn't have a dedicated form for" without introducing
 *  dynamically-keyed sections into a codebase where every other section
 *  is a fixed, statically-typed SectionId.
 *
 *  A section can hold either a free-text body, structured entries, or
 *  both; `layout` chooses which representation is shown. Keeping `body`
 *  populated for structured sections preserves a readable plain-text
 *  fallback for older saved resumes and exports. */
export interface CustomSection {
  enabled: boolean;
  title: string;
  body: string;
  layout: CustomSectionLayout;
  entries: CustomSectionEntry[];
  /** In the Modern two-column layout only: placement in left sidebar vs right main column. Defaults to "right". */
  column?: CustomSectionColumn;
}

export type ResumeTemplate = "classic" | "modern";
export type ClassicFont = "garamond" | "merriweather" | "times" | "lora" | "computer-modern";
export type ModernFont = "inter" | "geist" | "roboto" | "opensans" | "computer-modern";
export type ResumeDensity = "compact" | "standard" | "relaxed";

export interface Resume {
  personal: PersonalDetails;
  summary: ProfessionalSummary;
  summaryEnabled: boolean;
  education: EducationEntry[];
  educationEnabled: boolean;
  /** Optional heading override for the Experience section. Defaults to "Experience". */
  experienceTitle?: string;
  experience: ExperienceEntry[];
  experienceEnabled: boolean;
  projects: ProjectEntry[];
  /** Optional heading override for the Projects section. Defaults to "Projects". */
  projectsTitle?: string;
  projectsEnabled: boolean;
  skills: SkillItem[];
  /** Optional heading override for the Skills section. Defaults to "Skills". */
  skillsTitle?: string;
  skillsEnabled: boolean;
  skillCategories: SkillCategoryConfig[];
  certifications: CertificationEntry[];
  /** Optional heading override for the Certifications section. Defaults to "Certifications". */
  certificationsTitle?: string;
  /** Lets the whole Certifications section be hidden even if entries
   *  exist, the same way Declaration.enabled/achievementsEnabled work --
   *  defaults to true so existing resumes with certifications already
   *  saved keep showing them unchanged; this only adds the option to
   *  turn it off. */
  certificationsEnabled: boolean;
  achievements: AchievementEntry[];
  /** Optional heading override for the Achievements section. Defaults to "Achievements". */
  achievementsTitle?: string;
  /** Lets the whole Achievements section be hidden even if entries exist,
   *  the same way Declaration.enabled works -- defaults to true so
   *  existing resumes with achievements already saved keep showing them
   *  unchanged; this only adds the option to turn it off. */
  achievementsEnabled: boolean;
  languages: LanguageItem[];
  /** Optional heading override for the Languages section. Defaults to "Languages". */
  languagesTitle?: string;
  /** Same pattern as certificationsEnabled/achievementsEnabled. */
  languagesEnabled: boolean;
  declaration: Declaration;
  /** Optional heading override for the Declaration section. Defaults to "Declaration". */
  declarationTitle?: string;
  custom: CustomSection;
  custom2: CustomSection;
  custom3: CustomSection;
  /** The order sections other than "personal" render in, across the
   *  builder sidebar, live preview, PDF export, and DOCX export --
   *  reorderable by the person via up/down controls. "personal" is
   *  deliberately excluded: it's the resume's header (name/contact),
   *  not a repositionable section, so it's always rendered first and
   *  never appears in this list. Defaults to DEFAULT_SECTION_ORDER
   *  (see constants/resume-defaults.ts), which is SECTION_IDS minus
   *  "personal", so existing resumes keep their current visual order
   *  unchanged until the person deliberately reorders something. */
  sectionOrder: ReorderableSectionId[];
  /** Hides empty section placeholders in the live preview after an import,
   *  while leaving every section available in the builder. */
  hideEmptySections?: boolean;
  /** Optional legacy 1-page fit flag (deprecated in favor of density). */
  onePageFit?: boolean;
  /** Visual template style: "classic" (single-column serif) or "modern" (two-column sans-serif). */
  template: ResumeTemplate;
  /** ATS-safe font for Classic template. Defaults to "computer-modern". */
  classicFont?: ClassicFont;
  /** ATS-safe font for Modern template. Defaults to "computer-modern". */
  modernFont?: ModernFont;
  /** Vertical rhythm and spacing density ("compact" | "standard" | "relaxed"). Defaults to "standard". */
  density?: ResumeDensity;
}

export const SECTION_IDS = [
  "personal",
  "summary",
  "education",
  "experience",
  "projects",
  "skills",
  "certifications",
  "achievements",
  "languages",
  "declaration",
  "custom",
  "custom2",
  "custom3",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

/** Every section id except "personal" -- see Resume.sectionOrder above
 *  for why "personal" is excluded from the reorderable set. */
export type ReorderableSectionId = Exclude<SectionId, "personal">;

export type SectionStatus = "empty" | "partial" | "complete";
