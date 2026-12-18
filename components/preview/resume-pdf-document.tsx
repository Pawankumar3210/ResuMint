import { Fragment } from "react";
import { Document, Page, Text, View, StyleSheet, Font, Link } from "@react-pdf/renderer";
import type { CustomSection, Resume, ReorderableSectionId } from "@/types/resume";
import type { PageLayout } from "@/types/export";
import { DEFAULT_CLASSIC_FONT, DEFAULT_MODERN_FONT } from "@/constants/resume-defaults";
import {
  formatDateRange,
  getAchievementsHeading,
  getCertificationsHeading,
  getContactItems,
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

// react-pdf's hyphenation engine assumes justified text; disabling it
// keeps word breaks natural (matching the unjustified live preview).
Font.registerHyphenationCallback((word) => [word]);

const COMPUTER_MODERN_FAMILY = "CMU Serif";

// CMU Serif is the OFL-licensed Unicode build of Computer Modern. TTF is
// used (rather than WOFF2) because react-pdf's subsetter handles it most
// reliably; the browser preview loads the corresponding WOFF2 files.
Font.register({
  family: COMPUTER_MODERN_FAMILY,
  fonts: [
    { src: "/fonts/CMUSerif-Regular.ttf", fontWeight: 400 },
    { src: "/fonts/CMUSerif-Bold.ttf", fontWeight: 700 },
    { src: "/fonts/CMUSerif-Italic.ttf", fontStyle: "italic" },
    { src: "/fonts/CMUSerif-BoldItalic.ttf", fontWeight: 700, fontStyle: "italic" },
  ],
});

/**
 * The PDF style sheets name explicit built-ins ("Times-Bold",
 * "Helvetica-Oblique", ...). When Computer Modern is selected, remap
 * every explicit family to CMU Serif and preserve the original
 * bold/italic intent so the PDF matches the live preview.
 */
function applyComputerModernStyles<T extends Record<string, Record<string, unknown>>>(sheet: T): T {
  return Object.fromEntries(
    Object.entries(sheet).map(([key, style]) => {
      const fontFamily = style.fontFamily;
      if (typeof fontFamily !== "string") return [key, style];
      return [
        key,
        {
          ...style,
          fontFamily: COMPUTER_MODERN_FAMILY,
          ...(/bold/i.test(fontFamily) ? { fontWeight: 700 } : {}),
          ...(/italic|oblique/i.test(fontFamily) ? { fontStyle: "italic" } : {}),
        },
      ];
    })
  ) as T;
}

/**
 * Mirrors ResumePaper's section-by-section data mapping, but targets
 * @react-pdf/renderer's own primitives (Text/View, not DOM) since PDF
 * generation can't reuse regular HTML. Kept as close to ResumePaper's
 * structure and section order as possible so the two never drift far
 * apart. Produces real selectable text -- no rasterized/image text,
 * which is what keeps this ATS-safe.
 *
 * `layout="one"` uses tighter type/spacing to encourage fitting on a
 * single physical page. This is a best-effort compaction, not a hard
 * guarantee -- a resume with a very large amount of content can still
 * spill onto a second page even in "one page" mode, the same tradeoff
 * every resume tool with a free-text builder has to make.
 *
 * SECTION ORDER: the header (name/contact, from resume.personal) is
 * always first, same as ResumePaper -- "personal" is never part of
 * resume.sectionOrder. Every other section is produced by walking
 * resume.sectionOrder and calling its renderer in `sectionRenderers`,
 * so a real page-by-page PDF always matches whatever order the person
 * set in the builder sidebar and sees in the live preview.
 *
 * PAGE BREAKS: each Section now renders with `wrap={false}` (react-pdf's
 * "don't split this View across a page boundary" flag), so a whole
 * section moves to the next page together rather than being cut half on
 * page 1 / half on page 2. Individual entries inside a section already
 * used `wrap={false}` for the same reason. The tradeoff: a single
 * section taller than one physical page can still overflow visually --
 * an unavoidable limit of "don't split," not a bug, and consistent with
 * the "best-effort" framing above.
 */
export function ResumePdfDocument({
  resume,
  layout,
}: {
  resume: Resume;
  layout: PageLayout;
}) {
  const isModern = resume.template === "modern";
  const isOnePage = layout === "one";
  const isCompact = resume.density === "compact";
  const isRelaxed = !isCompact && resume.density === "relaxed";
  const selectedStyle = (() => {
    if (isOnePage) {
      // One Page is the compact layout; Standard/Relaxed are two-page
      // densities and must not be silently squeezed into one page.
      return isModern ? styles.modernOnePageTight : styles.onePageTight;
    }
    if (isModern) {
      return isCompact ? styles.modernCompact : isRelaxed ? styles.modernRelaxed : styles.modernNormal;
    }
    return isCompact ? styles.compact : isRelaxed ? styles.relaxed : styles.normal;
  })();
  const useComputerModern =
    (isModern ? resume.modernFont ?? DEFAULT_MODERN_FONT : resume.classicFont ?? DEFAULT_CLASSIC_FONT) === "computer-modern";
  const s = useComputerModern ? applyComputerModernStyles(selectedStyle) : selectedStyle;
  const base = useComputerModern ? applyComputerModernStyles(baseStyles) : baseStyles;
  const dateFontFamily = isModern ? "Helvetica-Bold" : "Times-Bold";
  const dateTextStyle = useComputerModern
    ? { fontFamily: COMPUTER_MODERN_FAMILY, fontWeight: 700 as const }
    : { fontFamily: dateFontFamily };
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

  const contactItems = getContactItems(personal);
  const contactSeparator = isModern ? "  •  " : "  |  ";

  const SIDEBAR_SECTIONS = new Set<ReorderableSectionId>([
    "education",
    "skills",
    "certifications",
    "languages",
  ]);
  if (custom.column === "left") SIDEBAR_SECTIONS.add("custom");
  if (custom2.column === "left") SIDEBAR_SECTIONS.add("custom2");
  if (custom3.column === "left") SIDEBAR_SECTIONS.add("custom3");

  const sidebarOrder = sectionOrder.filter((id) => SIDEBAR_SECTIONS.has(id));
  const mainOrder = sectionOrder.filter((id) => !SIDEBAR_SECTIONS.has(id));

  const renderCustomSection = (
    key: "custom" | "custom2" | "custom3",
    section: CustomSection,
    fallbackTitle: string
  ) => {
    if (!section.enabled || !hasCustomSectionContent(section)) return null;
    const entries = getCustomSectionEntries(section);
    return (
      <Section key={key} title={section.title || fallbackTitle} s={s}>
        {entries.length > 0 ? (
          entries.map((entry) => {
            const heading = customEntryHeading(entry);
            const type = entry.type.trim();
            const compactHeading =
              isOnePage && type ? [heading, type].filter(Boolean).join(" — ") : heading;
            const dates = formatCustomEntryDateRange(entry);
            return (
              <View key={entry.id} style={s.entry} wrap={false}>
                <View style={base.entryHeadRow}>
                  <View style={base.headTitle}>
                    {compactHeading ? <Text style={s.entryTitle}>{compactHeading}</Text> : null}
                    {!isOnePage && type ? (
                      <Text style={[s.entrySub, { marginTop: 0, color: "#000000", ...dateTextStyle }]}>
                        {type}
                      </Text>
                    ) : null}
                  </View>
                  <View style={base.entryRightCol}>
                    {entry.location.trim() ? (
                      <Text
                        style={[
                          s.entrySub,
                          {
                            marginTop: 0,
                            textAlign: "right",
                            color: "#000000",
                            fontSize: s.entrySub.fontSize * 1.15,
                          },
                        ]}
                      >
                        {entry.location}
                      </Text>
                    ) : null}
                    {dates ? (
                      <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>{dates}</Text>
                    ) : null}
                  </View>
                </View>
                {entry.description.trim()
                  ? entry.bullets
                    ? splitDescriptionBullets(entry.description).map((line, index) => (
                        <Text key={index} style={s.bullet}>
                          •  {line}
                        </Text>
                      ))
                    : <Text style={s.body}>{entry.description}</Text>
                  : null}
              </View>
            );
          })
        ) : (
          <Text style={s.body}>{section.body}</Text>
        )}
      </Section>
    );
  };

  const sectionRenderers: Record<ReorderableSectionId, () => React.ReactNode> = {
    summary: () =>
      summaryEnabled && summary.text.trim() ? (
        <Section key="summary" title={getSummaryHeading(summary)} s={s}>
          <Text style={s.body}>{summary.text}</Text>
        </Section>
      ) : null,

    education: () =>
      educationEnabled && education.length > 0 ? (
        <Section key="education" title="Education" s={s}>
          {education.map((e) => (
            <View key={e.id} style={s.entry} wrap={false}>
              {isModern ? (
                <View>
                  <Text style={s.entryTitle}>
                    {e.degree || "Degree"}
                    {e.branch ? `, ${e.branch}` : ""}
                  </Text>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <Text style={[s.entrySub, { flexGrow: 1, flexShrink: 1, flexBasis: 0 }]}>{e.institution}</Text>
                    {e.location ? (
                      <Text
                        style={[
                          s.entrySub,
                          {
                            marginTop: 0,
                            maxWidth: "46%",
                            textAlign: "right",
                            flexShrink: 0,
                            color: "#000000",
                            fontSize: s.entrySub.fontSize * 1.15,
                          },
                        ]}
                      >
                        {e.location}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 6, marginTop: 1 }}>
                    <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>
                      {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear)}
                    </Text>
                    {e.grade && <Text style={[s.entryDate, base.dateCell, { color: "#52525B" }]}>{e.grade}</Text>}
                  </View>
                </View>
              ) : (
                <>
                  <View style={base.entryHeadRow}>
                    <View style={base.headTitle}>
                      <Text style={s.entryTitle}>
                        {e.institution || "Institution"}
                        {e.degree ? ` — ${e.degree}${e.branch ? `, ${e.branch}` : ""}` : ""}
                      </Text>
                      {e.grade && <Text style={s.entrySub}>{e.grade}</Text>}
                    </View>
                    <View style={base.entryRightCol}>
                      {e.location ? (
                        <Text
                          style={[
                            s.entrySub,
                            {
                              marginTop: 0,
                              textAlign: "right",
                              color: "#000000",
                              fontSize: s.entrySub.fontSize * 1.15,
                            },
                          ]}
                        >
                          {e.location}
                        </Text>
                      ) : null}
                      <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>
                        {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear)}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          ))}
        </Section>
      ) : null,

    experience: () =>
      experienceEnabled && experience.length > 0 ? (
        <Section key="experience" title={getExperienceHeading(resume)} s={s}>
          {experience.map((e) => (
            <View key={e.id} style={s.entry} wrap={false}>
              <View style={base.entryHeadRow}>
                <View style={base.headTitle}>
                  <Text style={s.entryTitle}>
                    {e.role || "Role"}
                    {e.organization ? ` — ${e.organization}` : ""}
                  </Text>
                  <Text style={[s.entrySub, { marginTop: 0, color: "#000000", ...dateTextStyle }]}>{e.type}</Text>
                </View>
                <View style={base.entryRightCol}>
                  {e.location ? (
                    <Text
                      style={[
                        s.entrySub,
                        {
                          marginTop: 0,
                          textAlign: "right",
                          color: "#000000",
                          fontSize: s.entrySub.fontSize * 1.15,
                        },
                      ]}
                    >
                      {e.location}
                    </Text>
                  ) : null}
                  <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>
                    {formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear, e.current)}
                  </Text>
                </View>
              </View>
              {e.description &&
                (e.bullets ? (
                  splitDescriptionBullets(e.description).map((line, index) => (
                    <Text key={index} style={s.bullet}>
                      •  {line}
                    </Text>
                  ))
                ) : (
                  <Text style={s.body}>{e.description}</Text>
                ))}
            </View>
          ))}
        </Section>
      ) : null,

    projects: () =>
      projectsEnabled && projects.length > 0 ? (
        <Section key="projects" title={getProjectsHeading(resume)} s={s}>
          {projects.map((p) => {
            const dateRange = p.showDates
              ? formatDateRange(p.startMonth, p.startYear, p.endMonth, p.endYear, p.current)
              : "";
            const projectLinks = getProjectLinks(p.githubUrl, p.liveUrl);
            const projectLinkNodes = projectLinks.map((link, index) => (
              <Fragment key={link.href}>
                {index > 0 && " | "}
                <Link src={link.href} style={{ color: "#000000", textDecoration: "none", ...dateTextStyle }}>
                  {link.label}
                </Link>
              </Fragment>
            ));
            return (
              <View key={p.id} style={s.entry} wrap={false}>
                {dateRange ? (
                  <View style={base.entryHeadRow}>
                    <Text style={[s.entryTitle, base.headTitle]}>{p.name || "Project"}</Text>
                    <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>{dateRange}</Text>
                  </View>
                ) : projectLinks.length > 0 ? (
                  <View style={base.entryHeadRow}>
                    <Text style={[s.entryTitle, base.headTitle]}>{p.name || "Project"}</Text>
                    <Text style={[s.entryDate, base.dateCell, { maxWidth: "46%", ...dateTextStyle }]}>
                      {projectLinkNodes}
                    </Text>
                  </View>
                ) : (
                  <Text style={s.entryTitle}>{p.name || "Project"}</Text>
                )}
                {dateRange && projectLinks.length > 0 && (
                  <Text style={s.entryDate}>{projectLinkNodes}</Text>
                )}
                {p.description &&
                  (p.bullets ? (
                    splitDescriptionBullets(p.description).map((line, index) => (
                      <Text key={index} style={s.bullet}>
                        •  {line}
                      </Text>
                    ))
                  ) : (
                    <Text style={s.body}>{p.description}</Text>
                  ))}
                {p.techStack?.trim() && (
                  <Text style={s.body}>
                    <Text style={s.entryTitle}>Tech Stack: </Text>
                    {p.techStack}
                  </Text>
                )}
              </View>
            );
          })}
        </Section>
      ) : null,

    skills: () =>
      skillsEnabled && skills.length > 0 ? (
        <Section key="skills" title={getSkillsHeading(resume)} s={s}>
          {(resume.skillCategories ?? []).map((cat) => {
            const items = skills.filter((sk) => sk.category === cat.id);
            if (items.length === 0) return null;
            return isModern ? (
              <View key={cat.id} style={{ marginBottom: 3 }} wrap={false}>
                <Text style={[s.entryTitle, { fontSize: s.entryDate.fontSize + 0.8 }]}>
                  {cat.label}
                </Text>
                <Text style={s.body}>{items.map((sk) => sk.label).join(", ")}</Text>
              </View>
            ) : (
              <Text key={cat.id} style={s.body}>
                <Text style={s.entryTitle}>{cat.label}: </Text>
                {items.map((sk) => sk.label).join(", ")}
              </Text>
            );
          })}
        </Section>
      ) : null,

    certifications: () =>
      certificationsEnabled && certifications.length > 0 ? (
        <Section key="certifications" title={getCertificationsHeading(resume)} s={s}>
          {isOnePage && !isModern ? (
            <Text style={s.body}>
              {certifications
                .map((c) => {
                  const details = [c.organization, joinNonEmpty([c.month, c.year])]
                    .filter(Boolean)
                    .join(" · ");
                  return [c.name || "Certification", details].filter(Boolean).join(" — ");
                })
                .join("; ")}
            </Text>
          ) : (
            certifications.map((c) => (
              <View key={c.id} style={isModern ? s.entry : base.entryHeadRow} wrap={false}>
                {isModern ? (
                  <View>
                    <Text style={s.entryTitle}>{c.name || "Certification"}</Text>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 6, marginTop: 1 }}>
                      <Text style={[s.entrySub, base.headTitle]}>{c.organization}</Text>
                      <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>{joinNonEmpty([c.month, c.year])}</Text>
                    </View>
                  </View>
                ) : (
                  <>
                    <Text style={[s.entryTitle, base.headTitle]}>
                      {c.name || "Certification"}
                      {c.organization ? <Text style={s.body}> — {c.organization}</Text> : null}
                    </Text>
                    <Text style={[s.entryDate, base.dateCell, dateTextStyle]}>{joinNonEmpty([c.month, c.year])}</Text>
                  </>
                )}
              </View>
            ))
          )}
        </Section>
      ) : null,

    achievements: () =>
      achievementsEnabled && achievements.length > 0 ? (
        <Section key="achievements" title={getAchievementsHeading(resume)} s={s}>
          {achievements.map((a) => (
            <Text key={a.id} style={s.bullet}>
              •  {a.text}
            </Text>
          ))}
        </Section>
      ) : null,

    languages: () =>
      languagesEnabled && languages.length > 0 ? (
        <Section key="languages" title={getLanguagesHeading(resume)} s={s}>
          <Text style={s.body}>{languages.map((l) => l.label).join(", ")}</Text>
        </Section>
      ) : null,

    declaration: () =>
      declaration.enabled && declaration.text.trim() ? (
        <Section key="declaration" title={getDeclarationHeading(resume)} s={s}>
          <Text style={s.body}>{declaration.text}</Text>
          {(declaration.showPlace || declaration.showDate || declaration.showSignature) && (
            <View
              style={[
                base.signatureRow,
                {
                  justifyContent:
                    (declaration.showPlace || declaration.showDate) && declaration.showSignature
                      ? "space-between"
                      : declaration.showSignature
                        ? "flex-end"
                        : "flex-start",
                },
              ]}
            >
              {(declaration.showPlace || declaration.showDate) && (
                <View>
                  {declaration.showPlace && (
                    <Text style={s.entrySub}>Place: {declaration.place || "_______________"}</Text>
                  )}
                  {declaration.showDate && (
                    <Text style={s.entrySub}>Date: {declaration.date || "_______________"}</Text>
                  )}
                </View>
              )}
              {declaration.showSignature && (
                <View style={base.signatureBlock}>
                  {declaration.showSignatureName && declaration.signatureName?.trim() ? (
                    <Text style={s.signatureName}>{declaration.signatureName}</Text>
                  ) : (
                    <View style={base.signatureSpacer} />
                  )}
                  <View style={base.signatureLine} />
                  <Text style={s.signatureLabel}>Signature</Text>
                </View>
              )}
            </View>
          )}
        </Section>
      ) : null,

    custom: () => renderCustomSection("custom", custom, "Custom Section"),

    custom2: () => renderCustomSection("custom2", custom2, "Custom Section 2"),

    custom3: () => renderCustomSection("custom3", custom3, "Custom Section 3"),
  };

  return (
    <Document title={`${personal.fullName || "Resume"} — Resume`} author={personal.fullName || undefined}>
      <Page size="A4" style={[isModern ? base.modernPage : base.page, s.page]} wrap>
        <View style={isModern ? base.modernHeader : base.header}>
          <Text style={s.name}>{personal.fullName || "Your Name"}</Text>
          {contactItems.length > 0 && (
            <Text style={s.contact}>
              {contactItems.map((item, index) => (
                <Fragment key={index}>
                  {index > 0 ? contactSeparator : null}
                  {item.href ? (
                    <Link src={item.href} style={{ color: "#000000", textDecoration: "none" }}>
                      {item.text}
                    </Link>
                  ) : (
                    item.text
                  )}
                </Fragment>
              ))}
            </Text>
          )}
        </View>

        {isModern ? (
          <View style={base.twoColContainer}>
            <View style={base.sidebarCol}>
              {sidebarOrder.map((id) => sectionRenderers[id]())}
            </View>
            <View style={base.colDivider} />
            <View style={base.mainCol}>
              {mainOrder.map((id) => sectionRenderers[id]())}
            </View>
          </View>
        ) : (
          sectionOrder.map((id) => sectionRenderers[id]())
        )}
      </Page>
    </Document>
  );
}

type PdfStyles = (typeof styles)[keyof typeof styles];

function Section({ title, s, children }: { title: string; s: PdfStyles; children: React.ReactNode }) {
  return (
    // NOT wrap={false} here. A section containing many entries (e.g.
    // ten jobs of experience) can legitimately be taller than a single
    // physical page, and react-pdf has no fallback for an unsplittable
    // node that doesn't fit: it silently drops/truncates the overflow
    // instead of raising an error, which for a while made resumes with
    // enough content quietly lose their tail end with no visible
    // warning. Each entry inside a section already gets its own
    // `wrap={false}` (see below), which is the actual guarantee we
    // want -- no single job/project/entry gets visually cut in half --
    // while still letting a long section flow across a page boundary
    // between entries, the same way a real multi-page document would.
    <View style={s.section} minPresenceAhead={40}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const baseStyles = StyleSheet.create({
  page: { fontFamily: "Times-Roman", color: "#27272a" },
  modernPage: { fontFamily: "Helvetica", color: "#27272a" },
  header: {
    marginBottom: 12,
    paddingBottom: 8,
    alignItems: "center",
  },
  modernHeader: {
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 0.85,
    borderBottomColor: "#E4E4E7",
    alignItems: "flex-start",
  },
  twoColContainer: {
    flexDirection: "row",
    gap: 14,
    flexGrow: 1,
  },
  sidebarCol: {
    width: "34%",
  },
  colDivider: {
    width: 1,
    backgroundColor: "#E4E4E7",
    alignSelf: "stretch",
  },
  mainCol: {
    flex: 1,
  },
  entryHeadRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  /* A flex child with basis 0 is what actually forces a long title to wrap
     within the space left over by the date. Without it, react-pdf measures
     the full unwrapped text width and paints the date on top of the title. */
  headTitle: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  dateCell: { flexShrink: 0, textAlign: "right" },
  entryRightCol: { alignItems: "flex-end", maxWidth: "46%" },
  signatureRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 14,
    gap: 24,
  },
  signatureBlock: { alignItems: "center", minWidth: 130 },
  signatureSpacer: { height: 20 },
  signatureLine: { borderTopWidth: 0.85, borderTopColor: "#999999", width: "100%", marginTop: 4 },
});

// Two variants: "normal" (two-page-friendly) and "compact" (one-page target).
// Times-Roman/Times-Bold are react-pdf's built-in standard serif fonts (no
// embedding needed), matching the live preview's Times New Roman styling.
const shared = {
  name: {
    fontFamily: "Times-Bold",
    textTransform: "uppercase" as const,
    color: "#000000",
    lineHeight: 1.2,
  },
  entryTitle: { fontFamily: "Times-Bold", color: "#000000", flexShrink: 1 },
};

const modernShared = {
  name: {
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase" as const,
    color: "#09090b",
    lineHeight: 1.2,
  },
  entryTitle: { fontFamily: "Helvetica-Bold", color: "#09090b", flexShrink: 1 },
};

const styles = {
  normal: StyleSheet.create({
    page: { paddingHorizontal: 42, paddingVertical: 40, fontSize: 11, lineHeight: 1.6 },
    name: { ...shared.name, fontSize: 20, marginBottom: 4, letterSpacing: -0.4 },
    contact: { fontSize: 9, color: "#52525B", textAlign: "center" },
    section: { marginBottom: 9 },
    sectionTitle: {
      fontFamily: "Times-Bold",
      fontSize: 10,
      textTransform: "uppercase",
      letterSpacing: 1.6,
      color: "#000000",
      borderBottom: "1.275px solid #333333",
      paddingBottom: 2.5,
      marginBottom: 5,
    },
    entry: { marginBottom: 8 },
    entryTitle: { ...shared.entryTitle, fontSize: 11 },
    entryDate: { fontSize: 9, color: "#000000" },
    entrySub: { fontSize: 9.5, color: "#52525B", marginTop: 1 },
    body: { fontSize: 11, color: "#3F3F46", marginTop: 2 },
    bullet: { fontSize: 11, color: "#3F3F46", marginBottom: 2 },
    signatureName: { fontFamily: "Times-Italic", fontSize: 12, color: "#000000" },
    signatureLabel: { fontSize: 8, color: "#71717A", textTransform: "uppercase", letterSpacing: 1, marginTop: 2 },
  }),
  compact: StyleSheet.create({
    page: { paddingHorizontal: 36, paddingVertical: 30, fontSize: 9.5, lineHeight: 1.4 },
    name: { ...shared.name, fontSize: 17, marginBottom: 3, letterSpacing: -0.34 },
    contact: { fontSize: 8, color: "#52525B", textAlign: "center" },
    section: { marginBottom: 6 },
    sectionTitle: {
      fontFamily: "Times-Bold",
      fontSize: 9,
      textTransform: "uppercase",
      letterSpacing: 1.4,
      color: "#000000",
      borderBottom: "1.275px solid #333333",
      paddingBottom: 1.5,
      marginBottom: 3,
    },
    entry: { marginBottom: 5 },
    entryTitle: { ...shared.entryTitle, fontSize: 9.5 },
    entryDate: { fontSize: 8.2, color: "#000000" },
    entrySub: { fontSize: 8.5, color: "#52525B", marginTop: 0.5 },
    body: { fontSize: 9.5, color: "#3F3F46", marginTop: 1 },
    bullet: { fontSize: 9.5, color: "#3F3F46", marginBottom: 1 },
    signatureName: { fontFamily: "Times-Italic", fontSize: 10.5, color: "#000000" },
    signatureLabel: { fontSize: 7, color: "#71717A", textTransform: "uppercase", letterSpacing: 0.8, marginTop: 1.5 },
  }),
  onePageTight: StyleSheet.create({
    page: { paddingHorizontal: 29, paddingVertical: 23, fontSize: 9, lineHeight: 1.25 },
    name: { ...shared.name, fontSize: 16, marginBottom: 3.5, letterSpacing: -0.25 },
    contact: { fontSize: 7.5, color: "#52525B", textAlign: "center" },
    section: { marginBottom: 3 },
    sectionTitle: {
      fontFamily: "Times-Bold",
      fontSize: 8.5,
      textTransform: "uppercase",
      letterSpacing: 1.1,
      color: "#000000",
      borderBottom: "1.275px solid #333333",
      paddingBottom: 0.75,
      marginBottom: 1.5,
    },
    entry: { marginBottom: 2 },
    entryTitle: { ...shared.entryTitle, fontSize: 9 },
    entryDate: { fontSize: 7.5, color: "#000000" },
    entrySub: { fontSize: 7.8, color: "#52525B", marginTop: 0.5 },
    body: { fontSize: 9, color: "#3F3F46", marginTop: 0.5 },
    bullet: { fontSize: 9, color: "#3F3F46", marginBottom: 0 },
    signatureName: { fontFamily: "Times-Italic", fontSize: 9.5, color: "#000000" },
    signatureLabel: { fontSize: 6.5, color: "#71717A", textTransform: "uppercase", letterSpacing: 0.7, marginTop: 1 },
  }),
  relaxed: StyleSheet.create({
    page: { paddingHorizontal: 44, paddingVertical: 50, fontSize: 12, lineHeight: 1.7 },
    name: { ...shared.name, fontSize: 22, marginBottom: 5, letterSpacing: -0.44 },
    contact: { fontSize: 9.5, color: "#52525B", textAlign: "center" },
    section: { marginBottom: 10 },
    sectionTitle: {
      fontFamily: "Times-Bold",
      fontSize: 11,
      textTransform: "uppercase",
      letterSpacing: 1.7,
      color: "#000000",
      borderBottom: "1.275px solid #333333",
      paddingBottom: 3,
      marginBottom: 6,
    },
    entry: { marginBottom: 10 },
    entryTitle: { ...shared.entryTitle, fontSize: 12 },
    entryDate: { fontSize: 9.5, color: "#000000" },
    entrySub: { fontSize: 10, color: "#52525B", marginTop: 1.5 },
    body: { fontSize: 12, color: "#3F3F46", marginTop: 3 },
    bullet: { fontSize: 12, color: "#3F3F46", marginBottom: 3 },
    signatureName: { fontFamily: "Times-Italic", fontSize: 13, color: "#000000" },
    signatureLabel: { fontSize: 8.5, color: "#71717A", textTransform: "uppercase", letterSpacing: 1.1, marginTop: 2.5 },
  }),
  modernNormal: StyleSheet.create({
    page: { paddingHorizontal: 36, paddingVertical: 34, fontSize: 10, lineHeight: 1.5 },
    name: { ...modernShared.name, fontSize: 18, marginBottom: 3, letterSpacing: -0.2 },
    contact: { fontSize: 8.5, color: "#52525B", textAlign: "left" },
    section: { marginBottom: 8 },
    sectionTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: 9.5,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      color: "#09090b",
      borderBottom: "0.85px solid #71717A",
      paddingBottom: 1.5,
      marginBottom: 4,
    },
    entry: { marginBottom: 7 },
    entryTitle: { ...modernShared.entryTitle, fontSize: 9.5 },
    entryDate: { fontSize: 8.5, color: "#000000" },
    entrySub: { fontSize: 9, color: "#52525B", marginTop: 1 },
    body: { fontSize: 9.5, color: "#3F3F46", marginTop: 2 },
    bullet: { fontSize: 9.5, color: "#3F3F46", marginBottom: 2 },
    signatureName: { fontFamily: "Helvetica-Oblique", fontSize: 11, color: "#000000" },
    signatureLabel: { fontSize: 7.5, color: "#71717A", textTransform: "uppercase", letterSpacing: 1, marginTop: 2 },
  }),
  modernRelaxed: StyleSheet.create({
    page: { paddingHorizontal: 40, paddingVertical: 40, fontSize: 11, lineHeight: 1.62 },
    name: { ...modernShared.name, fontSize: 19.5, marginBottom: 4, letterSpacing: -0.3 },
    contact: { fontSize: 9, color: "#52525B", textAlign: "left" },
    section: { marginBottom: 10 },
    sectionTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: 10.5,
      textTransform: "uppercase",
      letterSpacing: 1.3,
      color: "#09090b",
      borderBottom: "0.85px solid #71717A",
      paddingBottom: 2,
      marginBottom: 5,
    },
    entry: { marginBottom: 8.5 },
    entryTitle: { ...modernShared.entryTitle, fontSize: 10.5 },
    entryDate: { fontSize: 9, color: "#000000" },
    entrySub: { fontSize: 9.5, color: "#52525B", marginTop: 1.5 },
    body: { fontSize: 10.5, color: "#3F3F46", marginTop: 2.5 },
    bullet: { fontSize: 10.5, color: "#3F3F46", marginBottom: 2.5 },
    signatureName: { fontFamily: "Helvetica-Oblique", fontSize: 12, color: "#000000" },
    signatureLabel: { fontSize: 8, color: "#71717A", textTransform: "uppercase", letterSpacing: 1.1, marginTop: 2.5 },
  }),
  modernCompact: StyleSheet.create({
    page: { paddingHorizontal: 30, paddingVertical: 26, fontSize: 9, lineHeight: 1.38 },
    name: { ...modernShared.name, fontSize: 16, marginBottom: 2, letterSpacing: -0.2 },
    contact: { fontSize: 8, color: "#52525B", textAlign: "left" },
    section: { marginBottom: 5 },
    sectionTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: 8.5,
      textTransform: "uppercase",
      letterSpacing: 1,
      color: "#09090b",
      borderBottom: "0.85px solid #71717A",
      paddingBottom: 1,
      marginBottom: 3,
    },
    entry: { marginBottom: 4.5 },
    entryTitle: { ...modernShared.entryTitle, fontSize: 8.8 },
    entryDate: { fontSize: 7.8, color: "#000000" },
    entrySub: { fontSize: 8, color: "#52525B", marginTop: 0.5 },
    body: { fontSize: 8.8, color: "#3F3F46", marginTop: 1 },
    bullet: { fontSize: 8.8, color: "#3F3F46", marginBottom: 1 },
    signatureName: { fontFamily: "Helvetica-Oblique", fontSize: 10, color: "#000000" },
    signatureLabel: { fontSize: 7, color: "#71717A", textTransform: "uppercase", letterSpacing: 0.8, marginTop: 1.5 },
  }),
  modernOnePageTight: StyleSheet.create({
    page: { paddingHorizontal: 29, paddingVertical: 22, fontSize: 9, lineHeight: 1.28 },
    name: { ...modernShared.name, fontSize: 15, marginBottom: 2.5, letterSpacing: -0.15 },
    contact: { fontSize: 7.5, color: "#52525B", textAlign: "left" },
    section: { marginBottom: 3 },
    sectionTitle: {
      fontFamily: "Helvetica-Bold",
      fontSize: 8.2,
      textTransform: "uppercase",
      letterSpacing: 0.9,
      color: "#09090b",
      borderBottom: "0.85px solid #71717A",
      paddingBottom: 0.5,
      marginBottom: 1.5,
    },
    entry: { marginBottom: 2.5 },
    entryTitle: { ...modernShared.entryTitle, fontSize: 8.7 },
    entryDate: { fontSize: 7.3, color: "#000000" },
    entrySub: { fontSize: 7.6, color: "#52525B", marginTop: 0.4 },
    body: { fontSize: 9, color: "#3F3F46", marginTop: 0.4 },
    bullet: { fontSize: 9, color: "#3F3F46", marginBottom: 0 },
    signatureName: { fontFamily: "Helvetica-Oblique", fontSize: 9.2, color: "#000000" },
    signatureLabel: { fontSize: 6.3, color: "#71717A", textTransform: "uppercase", letterSpacing: 0.6, marginTop: 0.8 },
  }),
} as const;
