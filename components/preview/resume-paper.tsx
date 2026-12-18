"use client";

import { Fragment } from "react";
import type { CustomSection, Resume, ReorderableSectionId } from "@/types/resume";
import {
  CLASSIC_FONTS,
  COMPUTER_MODERN_FONT_FAMILY,
  DEFAULT_CLASSIC_FONT,
  DEFAULT_MODERN_FONT,
  MODERN_FONTS,
} from "@/constants/resume-defaults";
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
import { isPhoneCountryCodeOnly } from "@/utils/resumeValidation";
import {
  customEntryHeading,
  formatCustomEntryDateRange,
  getCustomSectionEntries,
  hasCustomSectionContent,
} from "@/utils/customSections";

/**
 * Pure, presentational renderer for a Resume, used ONLY by the live
 * on-screen preview (never by PDF/DOCX export -- those are separate
 * renderers in resume-pdf-document.tsx / docxExport.ts, so this
 * component's placeholder ghost text can never leak into a downloaded
 * file).
 *
 * Always renders the FULL resume shape. Any section/field the person
 * hasn't filled in yet shows muted example placeholder text instead of
 * disappearing -- so filling in one field never hides the rest of the
 * resume's structure. Only the specific thing being edited "becomes
 * real"; everything else keeps showing what to expect.
 *
 * Typography per spec: Times New Roman throughout, ATS-safe sizing --
 * name 20px bold, contact 9px centered, section titles 13px uppercase
 * with a border, body 12px / 1.6 line-height.
 *
 * SECTION ORDER: Personal Details is rendered as the header above,
 * unconditionally first -- it's never part of resume.sectionOrder (see
 * types/resume.ts for why). Every other section is rendered by walking
 * resume.sectionOrder and looking up its renderer in `sectionRenderers`
 * below, so the live preview always matches whatever order the person
 * set in the builder sidebar, and the PDF/DOCX exports (which walk the
 * same resume.sectionOrder) never drift from what's shown here.
 *
 * SITE CHROME SIZING: every spacing utility in this file (gap-*, px-*,
 * py-*, mt-*, etc.) is written as a fixed px arbitrary value rather than
 * Tailwind's default rem-based scale, deliberately -- `rem` always
 * resolves against the root `<html>` font-size, with no way to opt an
 * element back out locally. The site chrome intentionally sets a
 * smaller root font-size (see globals.css) so the surrounding UI reads
 * more compact; without pinning this component to literal px, that same
 * change would ALSO shrink the resume's internal padding and gaps
 * (while its font sizes, already hardcoded in px for print accuracy,
 * stayed the same size) -- text and spacing drifting out of their
 * designed ratio, silently, the moment anyone touched the root
 * font-size. Pinning everything here to px makes this component's
 * rendered proportions depend only on its own literal values, exactly
 * like a real printed page's dimensions don't depend on the size of
 * the room it's sitting in.
 *
 * PAGE BREAKS: this component is one continuously-growing block of HTML
 * (see the height note on the article below) -- there's no real
 * pagination here the way there is in the PDF/DOCX exports, and (per
 * feedback) an approximated "page N starts here" marker caused more
 * confusion than it resolved, since it could never perfectly predict
 * where the PDF/DOCX's real pagination would fall. Removed; each
 * section still gets `break-inside-avoid` for actual browser printing
 * (via the existing print stylesheet), so a section won't visually
 * split across a physical page when printed, even without an on-screen
 * marker showing where that would happen.
 */
function DescriptionBlock({ text, bullets }: { text: string; bullets: boolean }) {
  if (!bullets) return <p className="whitespace-pre-line">{text}</p>;
  const lines = splitDescriptionBullets(text);
  if (lines.length === 0) return null;
  return (
    <ul className="list-disc pl-[1.1em]">
      {lines.map((line, index) => (
        <li key={index}>{line}</li>
      ))}
    </ul>
  );
}

export function ResumePaper({ resume }: { resume: Resume }) {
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
    hideEmptySections,
  } = resume;

  const isModern = resume.template === "modern";
  const density = resume.density ?? "standard";
  const isCompact = density === "compact";
  const isRelaxed = density === "relaxed";

  const activeFontFamily = isModern
    ? MODERN_FONTS.find((f) => f.id === (resume.modernFont ?? DEFAULT_MODERN_FONT))?.fontFamily ?? COMPUTER_MODERN_FONT_FAMILY
    : CLASSIC_FONTS.find((f) => f.id === (resume.classicFont ?? DEFAULT_CLASSIC_FONT))?.fontFamily ?? COMPUTER_MODERN_FONT_FAMILY;

  const articleClass = isModern
    ? isCompact
      ? "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[9px] px-[32px] py-[28px] text-[10px] leading-[1.45] text-zinc-800"
      : isRelaxed
      ? "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[15px] px-[40px] py-[44px] text-[11.5px] leading-[1.65] text-zinc-800"
      : "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[12px] px-[36px] py-[38px] text-[11px] leading-[1.55] text-zinc-800"
    : isCompact
      ? "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[10px] px-[36px] py-[36px] text-[10.5px] leading-[1.5] text-zinc-800"
      : isRelaxed
      ? "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[22px] px-[44px] py-[56px] text-[12.5px] leading-[1.7] text-zinc-800"
      : "resume-paper relative flex aspect-[210/297] w-full shrink-0 flex-col gap-[17px] px-[40px] py-[48px] text-[12px] leading-[1.6] text-zinc-800";

  const sectionGap = isModern
    ? isCompact ? "gap-[4px]" : isRelaxed ? "gap-[6px]" : "gap-[5px]"
    : isCompact ? "gap-[5px]" : isRelaxed ? "gap-[9px]" : "gap-[6px]";
  const entryGap = isModern
    ? isCompact ? "gap-[8px]" : isRelaxed ? "gap-[13px]" : "gap-[10px]"
    : isCompact ? "gap-[10px]" : isRelaxed ? "gap-[15px]" : "gap-[12px]";
  const entryInnerGap = isCompact ? "gap-[1px]" : isRelaxed ? "gap-[3px]" : "gap-[2px]";
  const bodyEntryGap = isModern
    ? isCompact ? "gap-[10px]" : isRelaxed ? "gap-[16px]" : "gap-[13px]"
    : isCompact ? "gap-[12px]" : isRelaxed ? "gap-[20px]" : "gap-[16px]";
  const skillGap = isCompact ? "gap-[3px]" : isRelaxed ? "gap-[5px]" : "gap-[4px]";
  const certGap = isModern
    ? isCompact ? "gap-[3px]" : isRelaxed ? "gap-[5px]" : "gap-[4px]"
    : isCompact ? "gap-[4px]" : isRelaxed ? "gap-[8px]" : "gap-[6px]";
  const headerGap = isCompact ? "gap-[4px]" : isRelaxed ? "gap-[8px]" : "gap-[6px]";
  const nameFontClass = isCompact ? "text-[17px]" : isRelaxed ? "text-[22px]" : "text-[20px]";
  const contactFontClass = isCompact ? "text-[8px]" : isRelaxed ? "text-[9.5px]" : "text-[9px]";
  const sectionTitleClass = isModern
    ? isCompact
      ? "border-b border-transparent resume-rule-modern pb-[2px] text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-950"
      : isRelaxed
      ? "border-b border-transparent resume-rule-modern pb-[4px] text-[11.5px] font-bold uppercase tracking-[0.12em] text-zinc-950"
      : "border-b border-transparent resume-rule-modern pb-[3px] text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-950"
    : isCompact
      ? "border-b-[2px] border-transparent resume-rule-classic pb-[4px] text-[11.5px] font-bold uppercase tracking-[0.14em] text-black"
      : isRelaxed
      ? "border-b-[2px] border-transparent resume-rule-classic pb-[8px] text-[13.5px] font-bold uppercase tracking-[0.14em] text-black"
      : "border-b-[2px] border-transparent resume-rule-classic pb-[6px] text-[13px] font-bold uppercase tracking-[0.14em] text-black";
  const dateClass = isCompact ? "whitespace-nowrap text-right text-[8.5px] font-semibold text-black" : isRelaxed ? "whitespace-nowrap text-right text-[10px] font-semibold text-black" : "whitespace-nowrap text-right text-[9.5px] font-semibold text-black";
  const locationClass = isCompact
    ? "text-[9.2px] font-medium text-black"
    : isRelaxed
    ? "text-[10.925px] font-medium text-black"
    : "text-[10.35px] font-medium text-black";
  const linkClass = isCompact ? "text-[8.5px] font-semibold text-black" : isRelaxed ? "text-[10px] font-semibold text-black" : "text-[9.5px] font-semibold text-black";
  const gradeClass = isCompact ? "text-[9px] text-zinc-600" : isRelaxed ? "text-[10.5px] text-zinc-600" : "text-[10px] text-zinc-600";
  const expTypeClass = isCompact ? "text-[9px] font-semibold text-black" : isRelaxed ? "text-[10.5px] font-semibold text-black" : "text-[10px] font-semibold text-black";
  const techStackClass = isCompact ? "text-[9.5px] text-zinc-600" : isRelaxed ? "text-[11px] text-zinc-600" : "text-[10.5px] text-zinc-600";
  const skillLabelClass = isCompact ? "text-[9.5px]" : isRelaxed ? "text-[10.5px]" : "text-[10px]";
  const modernEduTitleClass = isCompact ? "text-[9.5px]" : isRelaxed ? "text-[11px]" : "text-[10px]";
  const modernEduSubClass = isCompact ? "text-[8.5px]" : isRelaxed ? "text-[10px]" : "text-[9px]";
  const modernMetaClass = isCompact ? "text-[7.5px]" : isRelaxed ? "text-[9px]" : "text-[8px]";
  const modernCertTitleClass = isCompact ? "text-[9px]" : isRelaxed ? "text-[10.5px]" : "text-[9.5px]";
  const modernSkillLabelClass = isCompact ? "text-[9px]" : isRelaxed ? "text-[10.5px]" : "text-[9.5px]";
  const modernHeaderPbClass = isCompact ? "pb-[6px]" : isRelaxed ? "pb-[10px]" : "pb-[8px]";
  const sigClass = isCompact ? "text-[8px]" : isRelaxed ? "text-[9.5px]" : "text-[9px]";
  const headerPbClass = isCompact ? "pb-[6px]" : isRelaxed ? "pb-[10px]" : "pb-[8px]";
  const decSignatureGap = isCompact ? "mt-[8px]" : isRelaxed ? "mt-[15px]" : "mt-[12px]";
  const decSignatureWidth = isCompact ? "w-[120px]" : isRelaxed ? "w-[150px]" : "w-[144px]";
  const decSignatureSpacer = isCompact ? "h-[18px]" : isRelaxed ? "h-[28px]" : "h-[24px]";

  const SIDEBAR_SECTIONS = new Set<ReorderableSectionId>([
    "education",
    "skills",
    "certifications",
    "languages",
  ]);
  // In modern two-column layout, custom sections can be placed in either
  // the left sidebar or the right main column.
  if (custom.column === "left") SIDEBAR_SECTIONS.add("custom");
  if (custom2.column === "left") SIDEBAR_SECTIONS.add("custom2");
  if (custom3.column === "left") SIDEBAR_SECTIONS.add("custom3");

  const sidebarOrder = sectionOrder.filter((id) => SIDEBAR_SECTIONS.has(id));
  const mainOrder = sectionOrder.filter((id) => !SIDEBAR_SECTIONS.has(id));

  const realContact = joinNonEmpty(
    [
      personal.email,
      isPhoneCountryCodeOnly(personal.phone) ? "" : personal.phone,
      personal.location,
      personal.linkedin,
      personal.github,
      personal.portfolio,
      personal.codingProfile,
    ],
    isModern ? "  •  " : "  |  "
  );

  const renderCustomSection = (
    key: "custom" | "custom2" | "custom3",
    section: CustomSection,
    fallbackTitle: string
  ) => {
    if (!section.enabled || !hasCustomSectionContent(section)) return null;
    const entries = getCustomSectionEntries(section);
    return (
      <Section
        key={key}
        title={section.title || fallbackTitle}
        sectionGap={sectionGap}
        sectionTitleClass={sectionTitleClass}
      >
        {entries.length > 0 ? (
          <div className={`flex flex-col ${bodyEntryGap}`}>
            {entries.map((entry) => {
              const heading = customEntryHeading(entry);
              const dates = formatCustomEntryDateRange(entry);
              return (
                <div key={entry.id} className={`flex flex-col ${entryInnerGap}`}>
                  <div className="flex items-start justify-between gap-[16px]">
                    <div className="min-w-0 flex-1">
                      {heading && (
                        <p className="break-words font-bold text-black">{heading}</p>
                      )}
                      {entry.type.trim() && <p className={expTypeClass}>{entry.type}</p>}
                    </div>
                    <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-[1px] text-right">
                      {entry.location.trim() && (
                        <span className={`break-words ${locationClass}`}>{entry.location}</span>
                      )}
                      {dates && <span className={dateClass}>{dates}</span>}
                    </div>
                  </div>
                  {entry.description.trim() && (
                    <DescriptionBlock text={entry.description} bullets={entry.bullets} />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="whitespace-pre-line">{section.body}</p>
        )}
      </Section>
    );
  };

  const sectionRenderers: Record<ReorderableSectionId, () => React.ReactNode> = {
    summary: () =>
      summaryEnabled ? (
        <PlaceholderSection
          key="summary"
          title={getSummaryHeading(summary)}
          hasContent={summary.text.trim().length > 0}
          placeholder="Concise 3-4 line professional summary with metrics and intent. E.g. CS undergrad with X, built Y used by Z users, seeking..."
          sectionGap={sectionGap}
          sectionTitleClass={sectionTitleClass}
        >
          <p className="whitespace-pre-line">{summary.text}</p>
        </PlaceholderSection>
      ) : null,

    education: () =>
      educationEnabled ? (
        <PlaceholderSection
          key="education"
          title="Education"
          hasContent={education.length > 0}
          placeholder="B.Tech Computer Science, VIT Vellore — Vellore, TN  |  9.1 CGPA  |  Aug 2021 – May 2025"
          sectionGap={sectionGap}
          sectionTitleClass={sectionTitleClass}
        >
          <div className={`flex flex-col ${entryGap}`}>
            {education.map((e) => (
              <div key={e.id} className={`flex flex-col ${entryInnerGap}`}>
                {isModern ? (
                  <>
                    <p className={`min-w-0 font-bold text-zinc-950 leading-tight ${modernEduTitleClass}`}>
                      {e.degree || "Degree"}
                      {e.branch && <span className="font-medium text-zinc-700">, {e.branch}</span>}
                    </p>
                    <div className="flex items-baseline justify-between gap-[16px]">
                      <p className={`min-w-0 flex-1 break-words text-zinc-700 font-medium ${modernEduSubClass}`}>
                        {e.institution || "Institution"}
                      </p>
                      {e.location?.trim() && (
                        <span className={`max-w-[45%] shrink-0 break-words text-right ${locationClass}`}>
                          {e.location}
                        </span>
                      )}
                    </div>
                    <div className={`flex items-baseline justify-between gap-[6px] text-zinc-500 ${modernMetaClass}`}>
                      <span className="min-w-0 break-words font-semibold text-black">
                        {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear)}
                      </span>
                      {e.grade && (
                        <span className="shrink-0 whitespace-nowrap font-medium text-zinc-600">{e.grade}</span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-[16px]">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-bold text-black">
                          {e.institution || "Institution"}
                          {e.degree && <span className="font-normal text-zinc-800"> — {e.degree}{e.branch ? `, ${e.branch}` : ""}</span>}
                        </p>
                        {e.grade && <p className={`${gradeClass} mt-[1px]`}>{e.grade}</p>}
                      </div>
                      <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-[1px] text-right">
                        {e.location?.trim() && (
                          <span className={`break-words ${locationClass}`}>{e.location}</span>
                        )}
                        <span className={dateClass}>
                          {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear)}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </PlaceholderSection>
      ) : null,

    experience: () =>
      experienceEnabled && !(hideEmptySections && experience.length === 0) ? (
        <PlaceholderSection
        key="experience"
        title={getExperienceHeading(resume)}
        hasContent={experience.length > 0}
        placeholder="Add internships, leadership, or work. Use bullet points starting with verbs and include numbers."
        sectionGap={sectionGap}
        sectionTitleClass={sectionTitleClass}
      >
        <div className={`flex flex-col ${bodyEntryGap}`}>
          {experience.map((e) => (
            <div key={e.id} className={`flex flex-col ${entryInnerGap}`}>
              <div className="flex items-start justify-between gap-[16px]">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-bold text-black">
                    {e.role || "Role"} {e.organization && <span className="font-normal text-zinc-800">— {e.organization}</span>}
                  </p>
                  <p className={expTypeClass}>{e.type}</p>
                </div>
                <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-[1px] text-right">
                  {e.location?.trim() && (
                    <span className={`break-words ${locationClass}`}>{e.location}</span>
                  )}
                  <span className={dateClass}>
                    {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear, e.current)}
                  </span>
                </div>
              </div>
              {e.description && <DescriptionBlock text={e.description} bullets={e.bullets} />}
            </div>
          ))}
        </div>
      </PlaceholderSection>
      ) : null,

    projects: () =>
      projectsEnabled && !(hideEmptySections && projects.length === 0) ? (
      <PlaceholderSection
        key="projects"
        title={getProjectsHeading(resume)}
        hasContent={projects.length > 0}
        placeholder="Show 2-3 of your best projects with the stack used and a link. Focus on impact."
        sectionGap={sectionGap}
        sectionTitleClass={sectionTitleClass}
      >
        <div className={`flex flex-col ${entryGap}`}>
          {projects.map((p) => {
            const dateRange = p.showDates
              ? formatDateRange(p.startMonth, p.startYear, p.endMonth, p.endYear, p.current)
              : "";
            const links = getProjectLinks(p.githubUrl, p.liveUrl);
            const linkNodes = links.map((link, index) => (
              <Fragment key={link.href}>
                {index > 0 && " | "}
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {link.label}
                </a>
              </Fragment>
            ));
            return (
              <div key={p.id} className={`flex flex-col ${entryInnerGap}`}>
                <div className="flex items-baseline justify-between gap-[16px]">
                  <p className="min-w-0 flex-1 break-words font-bold text-black">{p.name || "Project"}</p>
                  {dateRange ? (
                    <span className={dateClass}>{dateRange}</span>
                  ) : links.length > 0 ? (
                    <span className={`min-w-0 max-w-[45%] text-right ${linkClass}`}>{linkNodes}</span>
                  ) : null}
                </div>
                {dateRange && links.length > 0 && (
                  <p className={linkClass}>{linkNodes}</p>
                )}
                {p.description && <DescriptionBlock text={p.description} bullets={p.bullets} />}
                {p.techStack?.trim() && (
                  <p className={techStackClass}>
                    <span className="font-semibold text-zinc-700">Tech Stack: </span>
                    {p.techStack}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </PlaceholderSection>
      ) : null,

    skills: () =>
      skillsEnabled && !(hideEmptySections && skills.length === 0) ? (
      <PlaceholderSection
        key="skills"
        title={getSkillsHeading(resume)}
        hasContent={skills.length > 0}
        placeholder="Languages: JavaScript, Python...  |  Frameworks: React, Node...  |  Tools: Git, Docker..."
        sectionGap={sectionGap}
        sectionTitleClass={sectionTitleClass}
      >
        <div className={`flex flex-col ${skillGap}`}>
          {(resume.skillCategories ?? []).map((cat) => {
            const items = skills.filter((s) => s.category === cat.id);
            if (items.length === 0) return null;
            // Fall back to SKILL_CATEGORY_META for the four built-in categories.
            const label = cat.label;
            return isModern ? (
              <div key={cat.id} className="flex flex-col">
                <span className={`font-semibold text-zinc-950 ${modernSkillLabelClass}`}>
                  {label}
                </span>
                <span className={`${skillLabelClass} text-zinc-700 leading-snug`}>
                  {items.map((s) => s.label).join(", ")}
                </span>
              </div>
            ) : (
              <p key={cat.id} className={skillLabelClass}>
                <span className="font-bold text-black">{label}: </span>
                {items.map((s) => s.label).join(", ")}
              </p>
            );
          })}
        </div>
      </PlaceholderSection>
      ) : null,

    certifications: () =>
      certificationsEnabled ? (
        <PlaceholderSection
          key="certifications"
          title={getCertificationsHeading(resume)}
          hasContent={certifications.length > 0}
          placeholder="AWS Certified Developer — Amazon (2024)  |  Winner, Smart India Hackathon (2023)"
          sectionGap={sectionGap}
          sectionTitleClass={sectionTitleClass}
        >
          <div className={`flex flex-col ${certGap}`}>
            {certifications.map((c) => (
              <div key={c.id} className="flex flex-col">
                {isModern ? (
                  <>
                    <p className={`min-w-0 font-bold text-zinc-950 leading-tight ${modernCertTitleClass}`}>
                      {c.name || "Certification"}
                    </p>
                    <div className={`flex items-baseline justify-between gap-[6px] text-zinc-500 ${modernMetaClass}`}>
                      <span className="min-w-0 break-words">{c.organization}</span>
                      <span className="shrink-0 whitespace-nowrap font-semibold text-black">{joinNonEmpty([c.month, c.year])}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex items-baseline justify-between gap-[16px]">
                    <p className="min-w-0 flex-1 break-words font-bold text-black">
                      {c.name || "Certification"}
                      {c.organization && <span className="font-normal text-zinc-800"> — {c.organization}</span>}
                    </p>
                    <span className={dateClass}>
                      {joinNonEmpty([c.month, c.year])}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </PlaceholderSection>
      ) : null,

    achievements: () =>
      achievementsEnabled ? (
        <PlaceholderSection
          key="achievements"
          title={getAchievementsHeading(resume)}
          hasContent={achievements.length > 0}
          placeholder="Add awards, honors, or competition wins."
          sectionGap={sectionGap}
          sectionTitleClass={sectionTitleClass}
        >
          <ul className={`flex flex-col ${skillGap}`}>
            {achievements.map((a) => (
              <li key={a.id} className="flex gap-[8px]">
                <span aria-hidden="true">•</span>
                <span>{a.text}</span>
              </li>
            ))}
          </ul>
        </PlaceholderSection>
      ) : null,

    languages: () =>
      languagesEnabled ? (
        <PlaceholderSection
          key="languages"
          title={getLanguagesHeading(resume)}
          hasContent={languages.length > 0}
          placeholder="e.g. English, Hindi"
          sectionGap={sectionGap}
          sectionTitleClass={sectionTitleClass}
        >
          <p>{languages.map((l) => l.label).join(", ")}</p>
        </PlaceholderSection>
      ) : null,

    declaration: () =>
      declaration.enabled && declaration.text.trim() ? (
        <Section key="declaration" title={getDeclarationHeading(resume)} sectionGap={sectionGap} sectionTitleClass={sectionTitleClass}>
          <p className="whitespace-pre-line">{declaration.text}</p>
          {(declaration.showPlace || declaration.showDate || declaration.showSignature) && (
            <div
              className={`${decSignatureGap} flex items-end gap-[24px] ${
                (declaration.showPlace || declaration.showDate) && declaration.showSignature
                  ? "justify-between"
                  : declaration.showSignature
                    ? "justify-end"
                    : "justify-start"
              }`}
            >
              {(declaration.showPlace || declaration.showDate) && (
                <div className={`flex flex-col gap-[2px] ${gradeClass}`}>
                  {declaration.showPlace && <p>Place: {declaration.place || "_______________"}</p>}
                  {declaration.showDate && <p>Date: {declaration.date || "_______________"}</p>}
                </div>
              )}
              {declaration.showSignature && (
                <div className={`flex ${decSignatureWidth} flex-col items-center gap-[4px] text-center`}>
                  {declaration.showSignatureName && declaration.signatureName?.trim() ? (
                    <p className="w-full truncate font-semibold italic text-black">
                      {declaration.signatureName}
                    </p>
                  ) : (
                    <div className={`${decSignatureSpacer} w-full`} />
                  )}
                  <div className="h-[0.85px] w-full bg-black/50" />
                  <p className={`${sigClass} uppercase tracking-[0.12em] text-zinc-500`}>Signature</p>
                </div>
              )}
            </div>
          )}
        </Section>
      ) : null,

    custom: () => renderCustomSection("custom", custom, "Custom Section"),

    custom2: () => renderCustomSection("custom2", custom2, "Custom Section 2"),

    custom3: () => renderCustomSection("custom3", custom3, "Custom Section 3"),
  };

  return (
    <article
      className={articleClass}
      style={{
        fontFamily: activeFontFamily,
      }}
    >
      {/* Header -- full-width for both per user selection */}
      {isModern ? (
        <header className={`flex flex-col gap-1 border-b border-transparent resume-rule-header ${modernHeaderPbClass}`}>
          <PlaceholderText
            as="h1"
            value={personal.fullName}
            placeholder="YOUR FULL NAME"
            transform="uppercase"
            className={`${isCompact ? "text-[18px]" : isRelaxed ? "text-[23px]" : "text-[21px]"} font-extrabold tracking-tight text-zinc-950`}
            placeholderClassName="text-zinc-400"
            realClassName="text-zinc-950"
          />
          <PlaceholderText
            value={realContact}
            placeholder="email  •  phone  •  linkedin  •  github  •  location"
            className={`${isCompact ? "text-[8px]" : isRelaxed ? "text-[9.5px]" : "text-[9px]"} text-zinc-600 font-medium`}
            placeholderClassName="text-zinc-400"
            realClassName="text-zinc-600"
          />
        </header>
      ) : (
        <header className={`flex flex-col items-center ${headerGap} ${headerPbClass} text-center`}>
          <PlaceholderText
            as="h1"
            value={personal.fullName}
            placeholder="Your Full Name"
            transform="uppercase"
            className={`${nameFontClass} font-bold tracking-[-0.02em]`}
            placeholderClassName="text-zinc-400"
            realClassName="text-black"
          />
          <PlaceholderText
            value={realContact}
            placeholder="email  |  phone  |  linkedin  |  github  |  location"
            className={contactFontClass}
            placeholderClassName="text-zinc-400"
            realClassName="text-zinc-600"
          />
        </header>
      )}

      {isModern ? (
        <div className={`flex ${isCompact ? "gap-[16px]" : isRelaxed ? "gap-[26px]" : "gap-[22px]"} w-full flex-1`}>
          {/* Left Column (Sidebar: Education, Skills, Certifications, Languages, Declaration) */}
          <div className={`w-[34%] shrink-0 flex flex-col ${isCompact ? "gap-[10px]" : isRelaxed ? "gap-[18px]" : "gap-[14px]"}`}>
            {sidebarOrder.map((id) => sectionRenderers[id]())}
          </div>

          {/* Vertical Divider */}
          <div className="w-[1px] bg-zinc-200 self-stretch shrink-0" />

          {/* Right Column (Main: Summary, Experience, Projects, Achievements, Custom) */}
          <div className={`flex-1 min-w-0 flex flex-col ${isCompact ? "gap-[10px]" : isRelaxed ? "gap-[18px]" : "gap-[14px]"}`}>
            {mainOrder.map((id) => sectionRenderers[id]())}
          </div>
        </div>
      ) : (
        sectionOrder.map((id) => sectionRenderers[id]())
      )}
    </article>
  );
}

function Section({
  title,
  children,
  sectionGap = "gap-[8px]",
  sectionTitleClass = "border-b-[2px] border-transparent resume-rule-classic pb-[8px] text-[13px] font-bold uppercase tracking-[0.14em] text-black",
}: {
  title: string;
  children: React.ReactNode;
  sectionGap?: string;
  sectionTitleClass?: string;
}) {
  return (
    <section className={`flex flex-col ${sectionGap} break-inside-avoid print:break-inside-avoid`}>
      <h2 className={sectionTitleClass}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The core of the "hybrid" preview: renders real content in normal
 * (dark) styling if present, or a muted example placeholder in the same
 * position/structure if not -- so the section is always visible, and
 * only its actual content state changes.
 */
function PlaceholderSection({
  title,
  hasContent,
  placeholder,
  children,
  sectionGap = "gap-[8px]",
  sectionTitleClass = "border-b-[2px] border-transparent resume-rule-classic pb-[8px] text-[13px] font-bold uppercase tracking-[0.14em] text-black",
}: {
  title: string;
  hasContent: boolean;
  placeholder: string;
  children: React.ReactNode;
  sectionGap?: string;
  sectionTitleClass?: string;
}) {
  return (
    <section className={`flex flex-col ${sectionGap} break-inside-avoid print:break-inside-avoid`}>
      <h2 className={sectionTitleClass}>
        {title}
      </h2>
      {hasContent ? children : <p className="text-zinc-400">{placeholder}</p>}
    </section>
  );
}

/** Field-level real-or-placeholder text, used in the header where name
 *  and contact line need their own independent real/placeholder state
 *  rather than the whole section swapping at once. */
function PlaceholderText({
  value,
  placeholder,
  className,
  placeholderClassName,
  realClassName,
  transform,
  as: Tag = "p",
}: {
  value: string;
  placeholder: string;
  className?: string;
  placeholderClassName?: string;
  realClassName?: string;
  transform?: "uppercase";
  as?: "p" | "h1";
}) {
  const hasValue = value.trim().length > 0;
  const text = hasValue ? value : placeholder;
  return (
    <Tag
      className={[className, hasValue ? realClassName : placeholderClassName, transform].filter(Boolean).join(" ")}
    >
      {text}
    </Tag>
  );
}

/** Fixed design width, in CSS px, that the resume paper's internal
 *  layout (text wrapping and section spacing) is always computed at --
 *  regardless of how wide the actual on-screen panel happens to be. See
 *  resume-preview.tsx's shrink-to-fit wrapper, which visually scales
 *  this fixed-width paper down (via CSS transform) to fit narrower
 *  panels WITHOUT changing its internal layout. `transform: scale()`
 *  never affects `clientWidth` or `scrollHeight` (transforms are
 *  paint-only), so as long as the article itself has a fixed width
 *  rather than a responsive one, this component's own layout stays
 *  stable no matter how the panel around it resizes. */
export const RESUME_PAPER_WIDTH_PX = 820;
