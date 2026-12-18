import type {
  CustomSection,
  EducationEntry,
  ExperienceEntry,
  ProjectEntry,
  Resume,
} from "@/types/resume";
import { formatDateRange, splitDescriptionBullets } from "@/utils/helpers";
import { normalizeSearch } from "@/utils/ats/normalize";
import { hasCustomSectionContent } from "@/utils/customSections";

export interface TextChange {
  before: string;
  after: string;
}

export interface FieldChange extends TextChange {
  label: string;
}

export interface BulletChanges {
  added: string[];
  removed: string[];
  rewritten: TextChange[];
}

export interface ResumeEntryChanges {
  id: string;
  label: string;
  status: "changed" | "added" | "removed";
  fieldChanges: FieldChange[];
  bullets: BulletChanges;
}

export interface ResumeDiff {
  skills: { added: string[]; removed: string[] };
  summary: TextChange | null;
  experience: ResumeEntryChanges[];
  projects: ResumeEntryChanges[];
  otherChanges: string[];
  totalChanges: number;
  unchanged: boolean;
}

function emptyBulletChanges(): BulletChanges {
  return { added: [], removed: [], rewritten: [] };
}

function emptyEntryChanges(
  id: string,
  label: string,
  status: ResumeEntryChanges["status"]
): ResumeEntryChanges {
  return { id, label, status, fieldChanges: [], bullets: emptyBulletChanges() };
}

function descriptionLines(description: string, bullets: boolean): string[] {
  const trimmed = description.trim();
  if (!trimmed) return [];
  if (bullets) return splitDescriptionBullets(trimmed);
  return trimmed
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function diffLineLists(baseline: string[], current: string[]): BulletChanges {
  const aKeys = baseline.map((line) => normalizeSearch(line));
  const bKeys = current.map((line) => normalizeSearch(line));
  const n = baseline.length;
  const m = current.length;
  const table: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i][j] =
        aKeys[i] === bKeys[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const operations: Array<{ type: "equal" | "delete" | "insert"; value: string }> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (aKeys[i] === bKeys[j]) {
      operations.push({ type: "equal", value: current[j] });
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      operations.push({ type: "delete", value: baseline[i] });
      i += 1;
    } else {
      operations.push({ type: "insert", value: current[j] });
      j += 1;
    }
  }
  while (i < n) {
    operations.push({ type: "delete", value: baseline[i] });
    i += 1;
  }
  while (j < m) {
    operations.push({ type: "insert", value: current[j] });
    j += 1;
  }

  const result = emptyBulletChanges();
  let index = 0;
  while (index < operations.length) {
    if (operations[index].type === "equal") {
      index += 1;
      continue;
    }
    const removed: string[] = [];
    const added: string[] = [];
    while (index < operations.length && operations[index].type !== "equal") {
      if (operations[index].type === "delete") removed.push(operations[index].value);
      else added.push(operations[index].value);
      index += 1;
    }
    const paired = Math.min(removed.length, added.length);
    for (let pair = 0; pair < paired; pair += 1) {
      result.rewritten.push({ before: removed[pair], after: added[pair] });
    }
    result.removed.push(...removed.slice(paired));
    result.added.push(...added.slice(paired));
  }
  return result;
}

function experienceLabel(entry: ExperienceEntry): string {
  return [entry.role.trim(), entry.organization.trim()].filter(Boolean).join(" · ") || "Untitled role";
}

function projectLabel(entry: ProjectEntry): string {
  return entry.name.trim() || "Untitled project";
}

function pushField(
  fields: FieldChange[],
  label: string,
  before: string,
  after: string
): void {
  if (before.trim() === after.trim()) return;
  fields.push({ label, before: before.trim(), after: after.trim() });
}

function diffExperienceEntry(
  baseline: ExperienceEntry,
  current: ExperienceEntry
): ResumeEntryChanges | null {
  const changes = emptyEntryChanges(current.id, experienceLabel(current), "changed");
  pushField(changes.fieldChanges, "Role", baseline.role, current.role);
  pushField(changes.fieldChanges, "Organization", baseline.organization, current.organization);
  pushField(changes.fieldChanges, "Type", baseline.type, current.type);
  pushField(changes.fieldChanges, "Location", baseline.location, current.location);
  pushField(
    changes.fieldChanges,
    "Dates",
    formatDateRange(
      baseline.startMonth,
      baseline.startYear,
      baseline.endMonth,
      baseline.endYear,
      baseline.current
    ),
    formatDateRange(
      current.startMonth,
      current.startYear,
      current.endMonth,
      current.endYear,
      current.current
    )
  );
  if (baseline.bullets !== current.bullets) {
    changes.fieldChanges.push({
      label: "Description style",
      before: baseline.bullets ? "Bullets" : "Paragraph",
      after: current.bullets ? "Bullets" : "Paragraph",
    });
  }
  changes.bullets = diffLineLists(
    descriptionLines(baseline.description, baseline.bullets),
    descriptionLines(current.description, current.bullets)
  );
  if (
    changes.fieldChanges.length === 0 &&
    changes.bullets.added.length === 0 &&
    changes.bullets.removed.length === 0 &&
    changes.bullets.rewritten.length === 0
  ) {
    return null;
  }
  return changes;
}

function diffProjectEntry(
  baseline: ProjectEntry,
  current: ProjectEntry
): ResumeEntryChanges | null {
  const changes = emptyEntryChanges(current.id, projectLabel(current), "changed");
  pushField(changes.fieldChanges, "Name", baseline.name, current.name);
  pushField(changes.fieldChanges, "Tech stack", baseline.techStack, current.techStack);
  pushField(changes.fieldChanges, "GitHub link", baseline.githubUrl, current.githubUrl);
  pushField(changes.fieldChanges, "Live link", baseline.liveUrl, current.liveUrl);
  if (baseline.showDates !== current.showDates) {
    changes.fieldChanges.push({
      label: "Dates shown",
      before: baseline.showDates ? "Yes" : "No",
      after: current.showDates ? "Yes" : "No",
    });
  }
  if (baseline.showDates && current.showDates) {
    pushField(
      changes.fieldChanges,
      "Dates",
      formatDateRange(
        baseline.startMonth,
        baseline.startYear,
        baseline.endMonth,
        baseline.endYear,
        baseline.current
      ),
      formatDateRange(
        current.startMonth,
        current.startYear,
        current.endMonth,
        current.endYear,
        current.current
      )
    );
  }
  if (baseline.bullets !== current.bullets) {
    changes.fieldChanges.push({
      label: "Description style",
      before: baseline.bullets ? "Bullets" : "Paragraph",
      after: current.bullets ? "Bullets" : "Paragraph",
    });
  }
  changes.bullets = diffLineLists(
    descriptionLines(baseline.description, baseline.bullets),
    descriptionLines(current.description, current.bullets)
  );
  if (
    changes.fieldChanges.length === 0 &&
    changes.bullets.added.length === 0 &&
    changes.bullets.removed.length === 0 &&
    changes.bullets.rewritten.length === 0
  ) {
    return null;
  }
  return changes;
}

function diffExperience(
  baseline: ExperienceEntry[],
  current: ExperienceEntry[]
): ResumeEntryChanges[] {
  const baselineById = new Map(baseline.map((entry) => [entry.id, entry]));
  const currentIds = new Set(current.map((entry) => entry.id));
  const changes: ResumeEntryChanges[] = [];
  for (const entry of current) {
    const before = baselineById.get(entry.id);
    if (!before) {
      const added = emptyEntryChanges(entry.id, experienceLabel(entry), "added");
      added.bullets.added = descriptionLines(entry.description, entry.bullets);
      changes.push(added);
      continue;
    }
    const diff = diffExperienceEntry(before, entry);
    if (diff) changes.push(diff);
  }
  for (const entry of baseline) {
    if (currentIds.has(entry.id)) continue;
    const removed = emptyEntryChanges(entry.id, experienceLabel(entry), "removed");
    removed.bullets.removed = descriptionLines(entry.description, entry.bullets);
    changes.push(removed);
  }
  return changes;
}

function diffProjects(
  baseline: ProjectEntry[],
  current: ProjectEntry[]
): ResumeEntryChanges[] {
  const baselineById = new Map(baseline.map((entry) => [entry.id, entry]));
  const currentIds = new Set(current.map((entry) => entry.id));
  const changes: ResumeEntryChanges[] = [];
  for (const entry of current) {
    const before = baselineById.get(entry.id);
    if (!before) {
      const added = emptyEntryChanges(entry.id, projectLabel(entry), "added");
      added.bullets.added = descriptionLines(entry.description, entry.bullets);
      changes.push(added);
      continue;
    }
    const diff = diffProjectEntry(before, entry);
    if (diff) changes.push(diff);
  }
  for (const entry of baseline) {
    if (currentIds.has(entry.id)) continue;
    const removed = emptyEntryChanges(entry.id, projectLabel(entry), "removed");
    removed.bullets.removed = descriptionLines(entry.description, entry.bullets);
    changes.push(removed);
  }
  return changes;
}

function diffSkills(
  baselineSkills: Array<{ label: string }>,
  currentSkills: Array<{ label: string }>
): { added: string[]; removed: string[] } {
  const baselineByKey = new Map<string, string>();
  for (const skill of baselineSkills) {
    const key = normalizeSearch(skill.label);
    if (key && !baselineByKey.has(key)) baselineByKey.set(key, skill.label.trim());
  }
  const currentByKey = new Map<string, string>();
  for (const skill of currentSkills) {
    const key = normalizeSearch(skill.label);
    if (key && !currentByKey.has(key)) currentByKey.set(key, skill.label.trim());
  }
  const added: string[] = [];
  const removed: string[] = [];
  for (const [key, label] of currentByKey) {
    if (key && !baselineByKey.has(key)) added.push(label);
  }
  for (const [key, label] of baselineByKey) {
    if (key && !currentByKey.has(key)) removed.push(label);
  }
  return { added, removed };
}

function shortText(value: string, max = 70): string {
  const clean = value.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function uniqueResumeItems<T extends { id: string }>(
  baseline: T[],
  current: T[],
  describe: (item: T) => string,
  singular: string
): string[] {
  const changes: string[] = [];
  const baselineById = new Map(baseline.map((item) => [item.id, item]));
  const currentById = new Map(current.map((item) => [item.id, item]));
  for (const item of current) {
    if (!baselineById.has(item.id)) {
      changes.push(`Added ${singular}: ${describe(item)}`);
    } else if (JSON.stringify(baselineById.get(item.id)) !== JSON.stringify(item)) {
      changes.push(`Edited ${singular}: ${describe(item)}`);
    }
  }
  for (const item of baseline) {
    if (!currentById.has(item.id)) {
      changes.push(`Removed ${singular}: ${describe(item)}`);
    }
  }
  return changes;
}

function customSectionName(section: CustomSection, index: number): string {
  return section.title.trim() || `Custom Section${index === 0 ? "" : ` ${index + 1}`}`;
}

function customSectionContent(section: CustomSection): string {
  return JSON.stringify({
    title: section.title.trim(),
    body: section.body.trim(),
    layout: section.layout,
    entries: section.entries,
  });
}

function diffCustomSections(baseline: Resume, current: Resume): string[] {
  const changes: string[] = [];
  const pairs: Array<[CustomSection, CustomSection]> = [
    [baseline.custom, current.custom],
    [baseline.custom2, current.custom2],
    [baseline.custom3, current.custom3],
  ];
  pairs.forEach(([before, after], index) => {
    const name = customSectionName(after, index);
    if (before.enabled !== after.enabled) {
      changes.push(`${name} section ${after.enabled ? "shown" : "hidden"}`);
    }
    const beforeHasContent = hasCustomSectionContent(before);
    const afterHasContent = hasCustomSectionContent(after);
    if (
      after.enabled &&
      (beforeHasContent || afterHasContent) &&
      customSectionContent(before) !== customSectionContent(after)
    ) {
      changes.push(`${name} updated`);
    }
  });
  return changes;
}

function visibilityChanges(baseline: Resume, current: Resume): string[] {
  const changes: string[] = [];
  const flags: Array<[string, boolean, boolean]> = [
    ["Summary", baseline.summaryEnabled, current.summaryEnabled],
    ["Education", baseline.educationEnabled, current.educationEnabled],
    ["Experience", baseline.experienceEnabled, current.experienceEnabled],
    ["Projects", baseline.projectsEnabled, current.projectsEnabled],
    ["Skills", baseline.skillsEnabled, current.skillsEnabled],
    ["Certifications", baseline.certificationsEnabled, current.certificationsEnabled],
    ["Achievements", baseline.achievementsEnabled, current.achievementsEnabled],
    ["Languages", baseline.languagesEnabled, current.languagesEnabled],
    ["Declaration", baseline.declaration.enabled, current.declaration.enabled],
  ];
  for (const [label, before, after] of flags) {
    if (before === after) continue;
    changes.push(`${label} section ${after ? "shown" : "hidden"}`);
  }
  return changes;
}

function describeEducation(entry: EducationEntry): string {
  return (
    [entry.degree.trim(), entry.institution.trim()].filter(Boolean).join(" · ") ||
    "Education entry"
  );
}

function countEntryChanges(entry: ResumeEntryChanges): number {
  const bulletCount =
    entry.bullets.added.length +
    entry.bullets.removed.length +
    entry.bullets.rewritten.length;
  if (entry.status === "added" || entry.status === "removed") {
    return 1 + bulletCount;
  }
  return entry.fieldChanges.length + bulletCount;
}

export function buildResumeDiff(baseline: Resume, current: Resume): ResumeDiff {
  const skills = diffSkills(baseline.skills, current.skills);
  const summary =
    baseline.summary.text.trim() !== current.summary.text.trim()
      ? { before: baseline.summary.text.trim(), after: current.summary.text.trim() }
      : null;
  const experience = diffExperience(baseline.experience, current.experience);
  const projects = diffProjects(baseline.projects, current.projects);

  const otherChanges: string[] = [];
  if (JSON.stringify(baseline.personal) !== JSON.stringify(current.personal)) {
    otherChanges.push("Contact details updated");
  }
  if (baseline.template !== current.template) {
    otherChanges.push(
      `Template changed from ${baseline.template === "modern" ? "Modern" : "Classic"} to ${current.template === "modern" ? "Modern" : "Classic"}`
    );
  }
  otherChanges.push(...visibilityChanges(baseline, current));
  otherChanges.push(
    ...uniqueResumeItems(
      baseline.education,
      current.education,
      describeEducation,
      "education"
    )
  );
  otherChanges.push(
    ...uniqueResumeItems(
      baseline.certifications,
      current.certifications,
      (entry) => entry.name.trim() || "Certification",
      "certification"
    )
  );
  otherChanges.push(
    ...uniqueResumeItems(
      baseline.achievements,
      current.achievements,
      (entry) => shortText(entry.text) || "Achievement",
      "achievement"
    )
  );
  otherChanges.push(
    ...uniqueResumeItems(
      baseline.languages,
      current.languages,
      (entry) => entry.label.trim() || "Language",
      "language"
    )
  );
  if (JSON.stringify(baseline.declaration) !== JSON.stringify(current.declaration) && baseline.declaration.enabled && current.declaration.enabled) {
    otherChanges.push("Declaration updated");
  }
  otherChanges.push(...diffCustomSections(baseline, current));
  if (JSON.stringify(baseline.sectionOrder) !== JSON.stringify(current.sectionOrder)) {
    otherChanges.push("Section order updated");
  }
  if (JSON.stringify(baseline.skillCategories) !== JSON.stringify(current.skillCategories)) {
    otherChanges.push("Skill categories updated");
  }

  const totalChanges =
    skills.added.length +
    skills.removed.length +
    (summary ? 1 : 0) +
    experience.reduce((sum, entry) => sum + countEntryChanges(entry), 0) +
    projects.reduce((sum, entry) => sum + countEntryChanges(entry), 0) +
    otherChanges.length;

  return {
    skills,
    summary,
    experience,
    projects,
    otherChanges,
    totalChanges,
    unchanged: totalChanges === 0,
  };
}
