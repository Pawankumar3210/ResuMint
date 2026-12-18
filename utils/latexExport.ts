import type { CustomSection, Resume } from "@/types/resume";
import type { PageLayout } from "@/types/export";
import {
  getAchievementsHeading,
  getCertificationsHeading,
  getDeclarationHeading,
  getExperienceHeading,
  getLanguagesHeading,
  getProjectsHeading,
  getSkillsHeading,
  getSummaryHeading,
  splitDescriptionBullets,
  withLinkScheme,
} from "@/utils/helpers";
import { isPhoneCountryCodeOnly } from "@/utils/resumeValidation";
import { getCodingProfileLabel } from "@/utils/codingProfiles";
import {
  customEntryHeading,
  getCustomSectionEntries,
  hasCustomSectionContent,
} from "@/utils/customSections";

/**
 * Escapes reserved LaTeX characters so generated documents compile
 * without syntax errors on Overleaf, pdflatex, or xelatex.
 */
function escapeLatex(text: string): string {
  if (!text) return "";
  return text
    .replace(/\\/g, "\\textbackslash{}")
    .replace(/([&%$#_{}])/g, "\\$1")
    .replace(/~/g, "\\textasciitilde{}")
    .replace(/\^/g, "\\textasciicircum{}");
}

/**
 * Entry header row: a flexible wrapping column for the title and a
 * natural-width column for the date, so a long title can never run into
 * the date on the right.
 */
const ENTRY_ROW_START = "\\begin{tabularx}{\\textwidth}{@{}X r@{}}";
const ENTRY_ROW_END = "\\end{tabularx}\\vspace{-4pt}";

/**
 * Formats a month/year pair into a clean string (e.g. "Jun 2024").
 */
function formatDate(month?: string, year?: string): string {
  if (month && year) return `${escapeLatex(month)} ${escapeLatex(year)}`;
  if (year) return escapeLatex(year);
  return "";
}

/**
 * Stacks a location above a date in the right-hand column so both stay
 * aligned to the far right of an entry header.
 */
function stackedRight(location: string | undefined, dateRange: string): string {
  const parts = [
    location ? `\\emph{\\fontsize{10.9}{13}\\selectfont ${escapeLatex(location)}}` : "",
    dateRange ? `\\textbf{${dateRange}}` : "",
  ].filter(Boolean);
  return parts.length > 0 ? `\\shortstack[r]{${parts.join(" \\\\ ")}}` : "";
}

/**
 * Generates clean, standard, Overleaf-compatible LaTeX (.tex) resume markup.
 * Designed to compile cleanly using standard pdfLaTeX with only common packages.
 */
export function generateLatexResume(resume: Resume, layout: PageLayout = "two"): string {
  const isCompact = layout === "one";
  const horizontalMargin = isCompact ? "0.5in" : "0.58in";
  const verticalMargin = isCompact ? "0.42in" : "0.56in";
  const {
    personal,
    summary,
    summaryEnabled = true,
    education,
    educationEnabled = true,
    experience,
    experienceEnabled = true,
    projects,
    projectsEnabled = true,
    skills,
    skillsEnabled = true,
    skillCategories = [],
    certifications,
    certificationsEnabled = true,
    achievements,
    achievementsEnabled = true,
    languages,
    languagesEnabled = true,
    declaration,
    custom,
    custom2,
    custom3,
    sectionOrder,
  } = resume;

  const lines: string[] = [];

  // Preamble
  lines.push(
    `\\documentclass[a4paper,${isCompact ? "10pt" : "11pt"}]{article}`,
    `\\usepackage[top=${verticalMargin},bottom=${verticalMargin},left=${horizontalMargin},right=${horizontalMargin}]{geometry}`,
    "\\usepackage{titlesec}",
    "\\usepackage{marvosym}",
    "\\usepackage[usenames,dvipsnames]{color}",
    "\\usepackage{verbatim}",
    "\\usepackage{enumitem}",
    "\\usepackage[hidelinks]{hyperref}",
    "\\usepackage{fancyhdr}",
    "\\usepackage[english]{babel}",
    "\\usepackage{tabularx}",
    "\\usepackage{microtype}",
    "",
    "\\pagestyle{fancy}",
    "\\fancyhf{}",
    "\\fancyfoot{}",
    "\\renewcommand{\\headrulewidth}{0pt}",
    "\\renewcommand{\\footrulewidth}{0pt}",
    "",
    "\\urlstyle{same}",
    "\\raggedbottom",
    "\\raggedright",
    "\\setlength{\\tabcolsep}{0in}",
    "",
    "% Sections formatting",
    "\\titleformat{\\section}{",
    "  \\vspace{-4pt}\\scshape\\raggedright\\large",
    "}{}{0em}{}[\\color{black}\\titlerule \\vspace{-5pt}]",
    "",
    "\\begin{document}",
    ""
  );

  // Header / Personal info
  lines.push("%----------HEADING----------");
  lines.push("\\begin{center}");
  lines.push(`    \\textbf{\\Huge \\scshape ${escapeLatex(personal.fullName || "Your Name")}} \\\\ \\vspace{4pt}`);

  const contactItems: string[] = [];
  if (personal.phone?.trim() && !isPhoneCountryCodeOnly(personal.phone)) {
    contactItems.push(escapeLatex(personal.phone.trim()));
  }
  if (personal.email?.trim()) {
    contactItems.push(`\\href{mailto:${escapeLatex(personal.email.trim())}}{\\underline{${escapeLatex(personal.email.trim())}}}`);
  }
  if (personal.location?.trim()) contactItems.push(escapeLatex(personal.location.trim()));
  if (personal.linkedin?.trim()) {
    contactItems.push(`\\href{${escapeLatex(withLinkScheme(personal.linkedin.trim()))}}{\\underline{LinkedIn}}`);
  }
  if (personal.github?.trim()) {
    contactItems.push(`\\href{${escapeLatex(withLinkScheme(personal.github.trim()))}}{\\underline{GitHub}}`);
  }
  if (personal.portfolio?.trim()) {
    contactItems.push(`\\href{${escapeLatex(withLinkScheme(personal.portfolio.trim()))}}{\\underline{Portfolio}}`);
  }
  if (personal.codingProfile?.trim()) {
    const label = getCodingProfileLabel(personal.codingProfile);
    contactItems.push(
      `\\href{${escapeLatex(withLinkScheme(personal.codingProfile.trim()))}}{\\underline{${escapeLatex(label)}}}`
    );
  }

  if (contactItems.length > 0) {
    lines.push(`    \\small ${contactItems.join(" $|$ ")}`);
  }
  lines.push("\\end{center}", "");

  // Section builders
  const customSectionBuilder = (section: CustomSection, fallbackTitle: string) => {
    if (!section.enabled || !hasCustomSectionContent(section)) return;
    const title = section.title || fallbackTitle;
    lines.push(`%-----------${escapeLatex(title).toUpperCase()}-----------`);
    lines.push(`\\section{${escapeLatex(title)}}`);
    const entries = getCustomSectionEntries(section);
    if (entries.length === 0) {
      if (section.body.trim()) lines.push(`\\small{${escapeLatex(section.body.trim())}}`, "");
      return;
    }
    entries.forEach((entry) => {
      const start = formatDate(entry.startMonth, entry.startYear);
      const end = entry.current ? "Present" : formatDate(entry.endMonth, entry.endYear);
      const dateRange = [start, end].filter(Boolean).join(" -- ");
      const right = stackedRight(entry.location, dateRange);
      const heading = customEntryHeading(entry) || "Entry";
      lines.push(ENTRY_ROW_START);
      lines.push(`    \\textbf{${escapeLatex(heading)}} & ${right} \\\\`);
      lines.push(ENTRY_ROW_END);
      if (entry.type.trim()) {
        lines.push(`    \\emph{\\small ${escapeLatex(entry.type)}}`);
      }
      if (entry.description.trim()) {
        if (entry.bullets) {
          lines.push("\\begin{itemize}[leftmargin=0.15in, label={$\\bullet$}]");
          splitDescriptionBullets(entry.description).forEach((bullet) => {
            lines.push(`    \\item\\small{${escapeLatex(bullet)}}`);
          });
          lines.push("\\end{itemize}\\vspace{-2pt}");
        } else {
          lines.push(`\\small{${escapeLatex(entry.description.trim())}}`, "");
        }
      }
      lines.push("");
    });
  };

  const sectionBuilders: Record<string, () => void> = {
    summary: () => {
      if (!summaryEnabled || !summary.text.trim()) return;
      lines.push("%-----------SUMMARY-----------");
      lines.push(`\\section{${escapeLatex(getSummaryHeading(summary))}}`);
      lines.push(`\\small{${escapeLatex(summary.text.trim())}}`, "");
    },

    education: () => {
      if (!educationEnabled || education.length === 0) return;
      lines.push("%-----------EDUCATION-----------");
      lines.push("\\section{Education}");
      education.forEach((edu) => {
        const dateRange = [
          formatDate(edu.startMonth, edu.startYear),
          formatDate(edu.endMonth, edu.endYear),
        ].filter(Boolean).join(" -- ");

        const right = stackedRight(edu.location, dateRange);
        lines.push(ENTRY_ROW_START);
        lines.push(`    \\textbf{${escapeLatex(edu.institution || "Institution")}} & ${right} \\\\`);
        const degreeBranch = [edu.degree, edu.branch].filter(Boolean).join(" in ");
        lines.push(`    \\textit{\\small ${escapeLatex(degreeBranch)}} ${edu.grade ? `& \\small Grade: ${escapeLatex(edu.grade)}` : ""} \\\\`);
        lines.push(ENTRY_ROW_END, "");
      });
    },

    experience: () => {
      if (!experienceEnabled || experience.length === 0) return;
      lines.push("%-----------EXPERIENCE-----------");
      lines.push(`\\section{${escapeLatex(getExperienceHeading(resume))}}`);
      experience.forEach((exp) => {
        const start = formatDate(exp.startMonth, exp.startYear);
        const end = exp.current ? "Present" : formatDate(exp.endMonth, exp.endYear);
        const dateRange = [start, end].filter(Boolean).join(" -- ");

        const right = stackedRight(exp.location, dateRange);
        lines.push(ENTRY_ROW_START);
        lines.push(`    \\textbf{${escapeLatex(exp.role || "Role")}} $|$ \\textbf{${escapeLatex(exp.organization || "Organization")}} & ${right} \\\\`);
        lines.push(ENTRY_ROW_END);

        if (exp.description?.trim()) {
          if (exp.bullets) {
            lines.push("\\begin{itemize}[leftmargin=0.15in, label={$\\bullet$}]");
            splitDescriptionBullets(exp.description).forEach((bullet) => {
              lines.push(`    \\item\\small{${escapeLatex(bullet)}}`);
            });
            lines.push("\\end{itemize}\\vspace{-2pt}");
          } else {
            lines.push(`\\small{${escapeLatex(exp.description.trim())}}`, "");
          }
        }
        lines.push("");
      });
    },

    projects: () => {
      if (!projectsEnabled || projects.length === 0) return;
      lines.push("%-----------PROJECTS-----------");
      lines.push(`\\section{${escapeLatex(getProjectsHeading(resume))}}`);
      projects.forEach((proj) => {
        const tech = proj.techStack?.trim() ? `\\emph{\\small ${escapeLatex(proj.techStack.trim())}}` : "";
        const projectLinks = [
          proj.githubUrl?.trim()
            ? `\\href{${escapeLatex(withLinkScheme(proj.githubUrl.trim()))}}{\\textbf{\\underline{GitHub}}}`
            : "",
          proj.liveUrl?.trim()
            ? `\\href{${escapeLatex(withLinkScheme(proj.liveUrl.trim()))}}{\\textbf{\\underline{Live Demo}}}`
            : "",
        ]
          .filter(Boolean)
          .join(" $|$ ");
        const meta = [tech, projectLinks].filter(Boolean).join(" $|$ ");
        const name = `\\textbf{${escapeLatex(proj.name || "Project")}}`;

        const start = formatDate(proj.startMonth, proj.startYear);
        const end = proj.current ? "Present" : formatDate(proj.endMonth, proj.endYear);
        const dateRange = proj.showDates && start ? [start, end].filter(Boolean).join(" -- ") : "";

        if (dateRange) {
          lines.push(ENTRY_ROW_START);
          lines.push(`    ${name} & \\textbf{${dateRange}} \\\\`);
          lines.push(ENTRY_ROW_END);
          if (meta) lines.push(`    ${meta}`);
        } else {
          lines.push(`    ${name}${meta ? ` $|$ ${meta}` : ""}`);
        }

        if (proj.description?.trim()) {
          if (proj.bullets) {
            lines.push("\\begin{itemize}[leftmargin=0.15in, label={$\\bullet$}]");
            splitDescriptionBullets(proj.description).forEach((bullet) => {
              lines.push(`    \\item\\small{${escapeLatex(bullet)}}`);
            });
            lines.push("\\end{itemize}\\vspace{-2pt}");
          } else {
            lines.push(`\\small{${escapeLatex(proj.description.trim())}}`, "");
          }
        }
        lines.push("");
      });
    },

    skills: () => {
      if (!skillsEnabled || skills.length === 0) return;
      lines.push("%-----------PROGRAMMING SKILLS-----------");
      lines.push(`\\section{${escapeLatex(getSkillsHeading(resume))}}`);
      lines.push("\\begin{itemize}[leftmargin=0.15in, label={}]");
      lines.push("    \\small{\\item{");
      const categoryRows: string[] = [];
      skillCategories.forEach((cat) => {
        const items = skills.filter((s) => s.category === cat.id);
        if (items.length === 0) return;
        categoryRows.push(`        \\textbf{${escapeLatex(cat.label)}}: ${escapeLatex(items.map((i) => i.label).join(", "))} \\\\`);
      });
      lines.push(categoryRows.join("\n"));
      lines.push("    }}");
      lines.push("\\end{itemize}\\vspace{-4pt}", "");
    },

    certifications: () => {
      if (!certificationsEnabled || certifications.length === 0) return;
      lines.push("%-----------CERTIFICATIONS-----------");
      lines.push(`\\section{${escapeLatex(getCertificationsHeading(resume))}}`);
      lines.push("\\begin{itemize}[leftmargin=0.15in, label={$\\bullet$}]");
      certifications.forEach((c) => {
        const date = [c.month, c.year].filter(Boolean).join(" ");
        const title = `${escapeLatex(c.name)}${c.organization ? ` --- \\emph{${escapeLatex(c.organization)}}` : ""}${date ? ` (\\textbf{${escapeLatex(date)}})` : ""}`;
        lines.push(`    \\item\\small{${title}}`);
      });
      lines.push("\\end{itemize}\\vspace{-4pt}", "");
    },

    achievements: () => {
      if (!achievementsEnabled || achievements.length === 0) return;
      lines.push("%-----------ACHIEVEMENTS-----------");
      lines.push(`\\section{${escapeLatex(getAchievementsHeading(resume))}}`);
      lines.push("\\begin{itemize}[leftmargin=0.15in, label={$\\bullet$}]");
      achievements.forEach((a) => {
        lines.push(`    \\item\\small{${escapeLatex(a.text)}}`);
      });
      lines.push("\\end{itemize}\\vspace{-4pt}", "");
    },

    languages: () => {
      if (!languagesEnabled || languages.length === 0) return;
      lines.push("%-----------LANGUAGES-----------");
      lines.push(`\\section{${escapeLatex(getLanguagesHeading(resume))}}`);
      lines.push(`\\small{${escapeLatex(languages.map((l) => l.label).join(", "))}}`, "");
    },

    declaration: () => {
      if (!declaration.enabled || !declaration.text.trim()) return;
      lines.push("%-----------DECLARATION-----------");
      lines.push(`\\section{${escapeLatex(getDeclarationHeading(resume))}}`);
      lines.push(`\\small{${escapeLatex(declaration.text)}}`, "");
      if (declaration.showPlace || declaration.showDate || declaration.showSignature) {
        lines.push("\\vspace{6pt}");
        lines.push("\\begin{tabularx}{\\textwidth}{@{}X r@{}}");
        const leftParts = [];
        if (declaration.showPlace) leftParts.push(`Place: ${escapeLatex(declaration.place || "________")}`);
        if (declaration.showDate) leftParts.push(`Date: ${escapeLatex(declaration.date || "________")}`);
        const rightPart = declaration.showSignature
          ? declaration.showSignatureName && declaration.signatureName
            ? escapeLatex(declaration.signatureName)
            : "Signature: ________"
          : "";
        lines.push(`    \\small ${leftParts.join(" \\quad ")} & \\small ${rightPart} \\\\`);
        lines.push("\\end{tabularx}", "");
      }
    },

    custom: () => customSectionBuilder(custom, "Custom Section"),

    custom2: () => customSectionBuilder(custom2, "Custom Section 2"),

    custom3: () => customSectionBuilder(custom3, "Custom Section 3"),
  };

  sectionOrder.forEach((id) => {
    sectionBuilders[id]?.();
  });

  lines.push("\\end{document}");
  return lines.join("\n");
}

