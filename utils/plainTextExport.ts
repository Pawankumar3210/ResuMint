import type { CustomSection, Resume, ReorderableSectionId } from "@/types/resume";
import {
  formatDateRange,
  getAchievementsHeading,
  getCertificationsHeading,
  getDeclarationHeading,
  getExperienceHeading,
  getLanguagesHeading,
  getProjectLinks,
  getProjectsHeading,
  getSkillsHeading,
  getSummaryHeading,
  joinNonEmpty,
  splitDescriptionBullets,
} from "@/utils/helpers";
import {
  customEntryHeading,
  formatCustomEntryDateRange,
  getCustomSectionEntries,
  hasCustomSectionContent,
} from "@/utils/customSections";
import { isPhoneCountryCodeOnly } from "@/utils/resumeValidation";

/**
 * Plain, unformatted text version of the resume -- for pasting directly
 * into application-portal text boxes that don't accept a file upload.
 * Mirrors docxExport.ts's section order and content exactly (same data,
 * same order via resume.sectionOrder, same conditionals for what counts
 * as "empty"); the only difference is there's no styling to carry, since
 * plain text can't represent bold/borders/tables anyway.
 */
export function buildResumePlainText(resume: Resume): string {
  const {
    personal,
    summary,
    summaryEnabled,
    education,
    educationEnabled,
    experience,
    experienceEnabled,
    projects,
    projectsEnabled,
    skills,
    skillsEnabled,
    certifications,
    certificationsEnabled,
    achievements,
    achievementsEnabled,
    languages,
    languagesEnabled,
    declaration,
    custom,
    custom2,
    custom3,
    sectionOrder,
  } = resume;

  const lines: string[] = [];
  const blank = () => lines.push("");
  const heading = (title: string) => {
    blank();
    const upper = title.toUpperCase();
    lines.push(upper);
    lines.push("-".repeat(upper.length));
  };

  lines.push((personal.fullName || "Your Name").toUpperCase());
  const contactLine = joinNonEmpty(
    [
      personal.email,
      isPhoneCountryCodeOnly(personal.phone) ? "" : personal.phone,
      personal.location,
      personal.linkedin,
      personal.github,
      personal.portfolio,
      personal.codingProfile,
    ],
    " | "
  );
  if (contactLine) lines.push(contactLine);

  const customSectionBuilder = (section: CustomSection, fallbackTitle: string) => {
    if (!section.enabled || !hasCustomSectionContent(section)) return;
    heading(section.title || fallbackTitle);
    const entries = getCustomSectionEntries(section);
    if (entries.length === 0) {
      if (section.body.trim()) lines.push(section.body.trim());
      return;
    }
    entries.forEach((entry, index) => {
      if (index > 0) blank();
      const entryHeading = customEntryHeading(entry);
      if (entryHeading) lines.push(entryHeading);
      if (entry.type.trim()) lines.push(entry.type.trim());
      const meta = joinNonEmpty(
        [entry.location.trim(), formatCustomEntryDateRange(entry)],
        " | "
      );
      if (meta) lines.push(meta);
      if (entry.description.trim()) {
        if (entry.bullets) {
          splitDescriptionBullets(entry.description).forEach((line) => lines.push(`- ${line}`));
        } else {
          lines.push(entry.description.trim());
        }
      }
    });
  };

  const sectionBuilders: Record<ReorderableSectionId, () => void> = {
    summary: () => {
      if (!summaryEnabled || !summary.text.trim()) return;
      heading(getSummaryHeading(summary));
      lines.push(summary.text.trim());
    },

    education: () => {
      if (!educationEnabled || education.length === 0) return;
      heading("Education");
      education.forEach((e, i) => {
        if (i > 0) blank();
        const title = `${e.institution || "Institution"}${e.degree ? ` — ${e.degree}${e.branch ? `, ${e.branch}` : ""}` : ""}`;
        const date = formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear);
        lines.push(`${title}${date ? ` (${date})` : ""}${e.location ? ` — ${e.location}` : ""}`);
        if (e.grade) lines.push(e.grade);
      });
    },

    experience: () => {
      if (!experienceEnabled || experience.length === 0) return;
      heading(getExperienceHeading(resume));
      experience.forEach((e, i) => {
        if (i > 0) blank();
        const title = `${e.role || "Role"}${e.organization ? ` — ${e.organization}` : ""}`;
        const date = formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear, e.current);
        lines.push(`${title}${date ? ` (${date})` : ""}${e.location ? ` — ${e.location}` : ""}`);
        if (e.type) lines.push(e.type);
        if (e.description) {
          if (e.bullets) splitDescriptionBullets(e.description).forEach((line) => lines.push(`• ${line}`));
          else lines.push(e.description);
        }
      });
    },

    projects: () => {
      if (!projectsEnabled || projects.length === 0) return;
      heading(getProjectsHeading(resume));
      projects.forEach((p, i) => {
        if (i > 0) blank();
        const title = p.name || "Project";
        const date = p.showDates
          ? formatDateRange(p.startMonth, p.startYear, p.endMonth, p.endYear, p.current)
          : "";
        const links = getProjectLinks(p.githubUrl, p.liveUrl)
          .map((link) => link.label)
          .join(" | ");
        lines.push(date ? `${title} (${date})` : links ? `${title} (${links})` : title);
        if (date && links) lines.push(links);
        if (p.description) {
          if (p.bullets) splitDescriptionBullets(p.description).forEach((line) => lines.push(`• ${line}`));
          else lines.push(p.description);
        }
        if (p.techStack?.trim()) lines.push(`Tech Stack: ${p.techStack.trim()}`);
      });
    },

    skills: () => {
      if (!skillsEnabled || skills.length === 0) return;
      heading(getSkillsHeading(resume));
      (resume.skillCategories ?? []).forEach((cat) => {
        const items = skills.filter((s) => s.category === cat.id);
        if (items.length === 0) return;
        lines.push(`${cat.label}: ${items.map((s) => s.label).join(", ")}`);
      });
    },

    certifications: () => {
      if (!certificationsEnabled || certifications.length === 0) return;
      heading(getCertificationsHeading(resume));
      certifications.forEach((c) => {
        const title = `${c.name || "Certification"}${c.organization ? ` — ${c.organization}` : ""}`;
        const date = joinNonEmpty([c.month, c.year]);
        lines.push(date ? `${title} (${date})` : title);
      });
    },

    achievements: () => {
      if (!achievementsEnabled || achievements.length === 0) return;
      heading(getAchievementsHeading(resume));
      achievements.forEach((a) => lines.push(`- ${a.text}`));
    },

    languages: () => {
      if (!languagesEnabled || languages.length === 0) return;
      heading(getLanguagesHeading(resume));
      lines.push(languages.map((l) => l.label).join(", "));
    },

    declaration: () => {
      if (!declaration.enabled || !declaration.text.trim()) return;
      heading(getDeclarationHeading(resume));
      lines.push(declaration.text.trim());

      if (declaration.showPlace || declaration.showDate) {
        blank();
        if (declaration.showPlace) lines.push(`Place: ${declaration.place || "_______________"}`);
        if (declaration.showDate) lines.push(`Date: ${declaration.date || "_______________"}`);
      }
      if (declaration.showSignature) {
        blank();
        if (declaration.showSignatureName && declaration.signatureName.trim()) {
          lines.push(declaration.signatureName.trim());
        }
        lines.push("Signature: _______________");
      }
    },

    custom: () => customSectionBuilder(custom, "Custom Section"),

    custom2: () => customSectionBuilder(custom2, "Custom Section 2"),

    custom3: () => customSectionBuilder(custom3, "Custom Section 3"),
  };

  sectionOrder.forEach((id) => sectionBuilders[id]());

  return lines.join("\n").trim() + "\n";
}
