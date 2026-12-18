import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  BorderStyle,
  Table,
  TableRow,
  TableCell,
  WidthType,
  VerticalAlign,
  AlignmentType,
  ExternalHyperlink,
} from "docx";
import type { ParagraphChild } from "docx";
import type { CustomSection, Resume, ReorderableSectionId } from "@/types/resume";
import type { PageLayout } from "@/types/export";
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

const COLOR_BLACK = "000000";
const COLOR_MUTED = "52525B";
const COLOR_BODY = "3F3F46";

type DocxNode = Paragraph | Table;

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_TABLE_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};

/**
 * Word requires a paragraph as the last element of a table cell (and a
 * document body shouldn't end on a table either), so append an empty one
 * whenever a table is the final node.
 */
function ensureClosingParagraph(nodes: DocxNode[]): (Paragraph | Table)[] {
  if (nodes.length > 0 && nodes[nodes.length - 1] instanceof Table) {
    return [...nodes, new Paragraph({})];
  }
  return nodes;
}

/**
 * Builds a real, editable .docx Document -- opens correctly in Word and
 * Google Docs, per spec. Supports both "classic" (Times New Roman, single-column)
 * and "modern" (Calibri, two-column table) templates.
 */
export function buildResumeDocx(resume: Resume, layout: PageLayout): Document {
  const isModern = resume.template === "modern";
  const FONT = isModern
    ? resume.modernFont === "roboto"
      ? "Roboto"
      : resume.modernFont === "opensans"
      ? "Arial"
      : resume.modernFont === "geist"
      ? "Segoe UI"
      : resume.modernFont === "computer-modern"
      ? "CMU Serif"
      : "Calibri"
    : resume.classicFont === "garamond"
    ? "Garamond"
    : resume.classicFont === "merriweather"
    ? "Georgia"
    : resume.classicFont === "lora"
    ? "Georgia"
    : resume.classicFont === "computer-modern"
    ? "CMU Serif"
    : "Times New Roman";
  const isCompact = layout === "one" || resume.density === "compact";
  const isRelaxed = !isCompact && resume.density === "relaxed";
  // Half-points: 19 = 9.5pt, 22 = 11pt, 24 = 12pt.
  const bodySize = isCompact ? 19 : isRelaxed ? 24 : 22;
  const spacingAfter = isCompact
    ? (isModern ? 60 : 80)
    : isRelaxed
      ? (isModern ? 130 : 180)
      : (isModern ? 100 : 140);
  const nameSize = isCompact ? 32 : isRelaxed ? 42 : 38;
  const titleAfter = isCompact ? 20 : isRelaxed ? 60 : 40;
  const contactAfter = isModern
    ? (isCompact ? 100 : isRelaxed ? 160 : 120)
    : (isCompact ? 160 : isRelaxed ? 260 : 200);
  const sectionTitleAfter = isModern
    ? (isCompact ? 40 : isRelaxed ? 80 : 60)
    : (isCompact ? 60 : isRelaxed ? 100 : 80);
  const sectionTitleSize = isModern
    ? (isCompact ? 18 : isRelaxed ? 21 : 19)
    : (isCompact ? 19 : isRelaxed ? 22 : 20);
  const bodyParagraphAfter = isCompact ? 20 : isRelaxed ? 60 : 40;
  const bulletAfter = isCompact ? 10 : isRelaxed ? 40 : 20;
  const entryCellBottom = isCompact ? 10 : isRelaxed ? 30 : 20;
  const entryCellSide = isCompact ? 80 : isRelaxed ? 160 : 120;
  const pageMarginVertical = isCompact
    ? (isModern ? 520 : 600)
    : isRelaxed
      ? (isModern ? 800 : 1000)
      : (isModern ? 680 : 800);
  const pageMarginHorizontal = isCompact
    ? (isModern ? 600 : 720)
    : isRelaxed
      ? (isModern ? 800 : 880)
      : (isModern ? 720 : 840);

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

  const contactSeparator = isModern ? "  •  " : "  |  ";
  const contactSize = isCompact ? 16 : isRelaxed ? 20 : 18;
  const contactChildren: ParagraphChild[] = [];
  getContactItems(personal).forEach((item, index) => {
    if (index > 0) {
      contactChildren.push(
        new TextRun({ text: contactSeparator, size: contactSize, color: COLOR_MUTED })
      );
    }
    contactChildren.push(
      item.href
        ? new ExternalHyperlink({
            link: item.href,
            children: [new TextRun({ text: item.text, size: contactSize, color: COLOR_BLACK })],
          })
        : new TextRun({ text: item.text, size: contactSize, color: COLOR_MUTED })
    );
  });

  const children: DocxNode[] = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      alignment: isModern ? "left" : "center",
      spacing: { after: titleAfter },
      children: [
        new TextRun({
          text: (personal.fullName || "Your Name").toUpperCase(),
          bold: true,
          size: nameSize,
          color: COLOR_BLACK,
        }),
      ],
    }),
  ];

  if (contactChildren.length > 0) {
    children.push(
      new Paragraph({
        alignment: isModern ? "left" : "center",
        spacing: { after: contactAfter },
        border: isModern
          ? { bottom: { style: BorderStyle.SINGLE, size: 5, color: "CCCCCC", space: 4 } }
          : undefined,
        children: contactChildren,
      })
    );
  }

  const sectionTitle = (title: string) =>
    new Paragraph({
      spacing: { before: spacingAfter, after: sectionTitleAfter },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: isModern ? 5 : 7,
          color: isModern ? "71717A" : "666666",
          space: isModern ? 3 : 4,
        },
      },
      children: [
        new TextRun({
          text: title.toUpperCase(),
          bold: true,
          size: sectionTitleSize,
          color: COLOR_BLACK,
          characterSpacing: isModern ? 16 : 32,
        }),
      ],
    });

  const bodyPara = (text: string, opts: { italic?: boolean; bold?: boolean; color?: string } = {}) => {
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    while (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
    return new Paragraph({
      spacing: { after: bodyParagraphAfter },
      children: lines.map(
        (line, index) =>
          new TextRun({
            text: line,
            size: bodySize,
            ...opts,
            ...(index > 0 ? { break: 1 } : {}),
          })
      ),
    });
  };

  const descriptionParas = (text: string, bullets: boolean): Paragraph[] => {
    if (!bullets) return [bodyPara(text, { color: COLOR_BODY })];
    return splitDescriptionBullets(text).map(
      (line) =>
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: bulletAfter },
          children: [new TextRun({ text: line, size: bodySize, color: COLOR_BODY })],
        })
    );
  };

  /**
   * A borderless two-cell table instead of a right-tab stop: the date gets
   * its own fixed-width column, so a long title wraps inside the left cell
   * instead of running underneath the date.
   */
  const entryHeadPara = (
    title: string,
    right: string | ParagraphChild[],
    aboveRight = "",
    titleOpts: {
      bold?: boolean;
      color?: string;
      below?: string;
      belowBold?: boolean;
      belowColor?: string;
      belowSize?: number;
    } = {}
  ) => {
    const rightChildren: Paragraph[] = [];
    if (aboveRight) {
      rightChildren.push(
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: aboveRight,
              size: Math.round((bodySize - 2) * 1.15),
              color: COLOR_BLACK,
            }),
          ],
        })
      );
    }
    rightChildren.push(
      new Paragraph({
        alignment: AlignmentType.RIGHT,
        children:
          typeof right === "string"
            ? right
              ? [new TextRun({ text: right, size: bodySize - 2, color: COLOR_BLACK, bold: true })]
              : []
            : right,
      })
    );

    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: NO_TABLE_BORDERS,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 70, type: WidthType.PERCENTAGE },
              margins: { top: 0, bottom: entryCellBottom, left: 0, right: entryCellSide },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: title,
                      bold: titleOpts.bold ?? true,
                      size: bodySize,
                      color: titleOpts.color ?? COLOR_BLACK,
                    }),
                  ],
                }),
                ...(titleOpts.below
                  ? [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: titleOpts.below,
                            size: titleOpts.belowSize ?? bodySize - 2,
                            color: titleOpts.belowColor ?? COLOR_MUTED,
                            bold: titleOpts.belowBold,
                          }),
                        ],
                      }),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              margins: { top: 0, bottom: entryCellBottom, left: entryCellSide, right: 0 },
              children: rightChildren,
            }),
          ],
        }),
      ],
    });
  };

  const projectLinkRuns = (githubUrl?: string, liveUrl?: string): ParagraphChild[] => {
    return getProjectLinks(githubUrl, liveUrl).flatMap((link, index) => {
      const runs: ParagraphChild[] = [];
      if (index > 0) {
        runs.push(new TextRun({ text: " | ", size: bodySize - 2, color: COLOR_MUTED }));
      }
      runs.push(
        new ExternalHyperlink({
          link: link.href,
          children: [new TextRun({ text: link.label, size: bodySize - 2, color: COLOR_BLACK, bold: true })],
        })
      );
      return runs;
    });
  };

  const customSectionNodes = (section: CustomSection, fallbackTitle: string): DocxNode[] => {
    if (!section.enabled || !hasCustomSectionContent(section)) return [];
    const nodes: DocxNode[] = [sectionTitle(section.title || fallbackTitle)];
    const entries = getCustomSectionEntries(section);
    if (entries.length === 0) {
      if (section.body.trim()) nodes.push(bodyPara(section.body, { color: COLOR_BODY }));
      return nodes;
    }
    entries.forEach((entry) => {
      nodes.push(
        entryHeadPara(
          customEntryHeading(entry) || "Entry",
          formatCustomEntryDateRange(entry),
          entry.location || "",
          entry.type.trim()
            ? {
                below: entry.type,
                belowBold: true,
                belowColor: COLOR_BLACK,
                belowSize: bodySize,
              }
            : {}
        )
      );
      if (entry.description.trim()) {
        nodes.push(...descriptionParas(entry.description, entry.bullets));
      }
    });
    return nodes;
  };

  const sectionBuilders: Record<ReorderableSectionId, () => DocxNode[]> = {
    summary: () => {
      if (!summaryEnabled || !summary.text.trim()) return [];
      return [sectionTitle(getSummaryHeading(summary)), bodyPara(summary.text, { color: COLOR_BODY })];
    },

    education: () => {
      if (!educationEnabled || education.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle("Education")];
      education.forEach((e) => {
        if (isModern) {
          nodes.push(
            new Paragraph({
              spacing: { after: 10 },
              children: [
                new TextRun({
                  text: `${e.degree || "Degree"}${e.branch ? `, ${e.branch}` : ""}`,
                  bold: true,
                  size: bodySize,
                  color: COLOR_BLACK,
                }),
              ],
            }),
            e.location
              ? entryHeadPara(e.institution || "Institution", "", e.location, {
                  bold: false,
                  color: COLOR_MUTED,
                })
              : new Paragraph({
                  spacing: { after: 10 },
                  children: [
                    new TextRun({ text: e.institution || "Institution", size: bodySize - 1, color: COLOR_MUTED }),
                  ],
                }),
            new Paragraph({
              spacing: { after: 20 },
              children: [
                new TextRun({
                  text: formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear),
                  size: bodySize - 2,
                  color: COLOR_BLACK,
                  bold: true,
                }),
                ...(e.grade ? [new TextRun({ text: ` (${e.grade})`, size: bodySize - 2, color: COLOR_MUTED })] : []),
              ],
            })
          );
        } else {
          const title = `${e.institution || "Institution"}${e.degree ? ` — ${e.degree}${e.branch ? `, ${e.branch}` : ""}` : ""}`;
          nodes.push(
            entryHeadPara(
              title,
              formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear),
              e.location || "",
              e.grade ? { below: e.grade } : {}
            )
          );
        }
      });
      return nodes;
    },

    experience: () => {
      if (!experienceEnabled || experience.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle(getExperienceHeading(resume))];
      experience.forEach((e) => {
        const title = `${e.role || "Role"}${e.organization ? ` — ${e.organization}` : ""}`;
        nodes.push(
          entryHeadPara(
            title,
            formatDateRange(e.startMonth, e.startYear, e.endMonth, e.endYear, e.current),
            e.location || "",
            e.type
              ? {
                  below: e.type,
                  belowBold: true,
                  belowColor: COLOR_BLACK,
                  belowSize: bodySize,
                }
              : {}
          )
        );
        if (e.description) nodes.push(...descriptionParas(e.description, e.bullets));
      });
      return nodes;
    },

    projects: () => {
      if (!projectsEnabled || projects.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle(getProjectsHeading(resume))];
      projects.forEach((p) => {
        const dateRange = p.showDates
          ? formatDateRange(p.startMonth, p.startYear, p.endMonth, p.endYear, p.current)
          : "";
        const linkRuns = projectLinkRuns(p.githubUrl, p.liveUrl);
        if (dateRange) {
          nodes.push(entryHeadPara(p.name || "Project", dateRange));
          if (linkRuns.length > 0) {
            nodes.push(new Paragraph({ spacing: { after: 20 }, children: linkRuns }));
          }
        } else {
          nodes.push(entryHeadPara(p.name || "Project", linkRuns));
        }
        if (p.description) nodes.push(...descriptionParas(p.description, p.bullets));
        if (p.techStack?.trim()) {
          nodes.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({ text: "Tech Stack: ", bold: true, size: bodySize, color: COLOR_BLACK }),
                new TextRun({ text: p.techStack, size: bodySize, color: COLOR_BODY }),
              ],
            })
          );
        }
      });
      return nodes;
    },

    skills: () => {
      if (!skillsEnabled || skills.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle(getSkillsHeading(resume))];
      (resume.skillCategories ?? []).forEach((cat) => {
        const items = skills.filter((s) => s.category === cat.id);
        if (items.length === 0) return;
        if (isModern) {
          nodes.push(
            new Paragraph({
              spacing: { after: 10 },
              children: [
                new TextRun({ text: cat.label, bold: true, size: bodySize - 1, color: COLOR_BLACK }),
              ],
            }),
            new Paragraph({
              spacing: { after: 30 },
              children: [
                new TextRun({ text: items.map((s) => s.label).join(", "), size: bodySize - 1, color: COLOR_BODY }),
              ],
            })
          );
        } else {
          nodes.push(
            new Paragraph({
              spacing: { after: 40 },
              children: [
                new TextRun({ text: `${cat.label}: `, bold: true, size: bodySize, color: COLOR_BLACK }),
                new TextRun({ text: items.map((s) => s.label).join(", "), size: bodySize, color: COLOR_BODY }),
              ],
            })
          );
        }
      });
      return nodes;
    },

    certifications: () => {
      if (!certificationsEnabled || certifications.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle(getCertificationsHeading(resume))];
      certifications.forEach((c) => {
        if (isModern) {
          nodes.push(
            new Paragraph({
              spacing: { after: 10 },
              children: [
                new TextRun({ text: c.name || "Certification", bold: true, size: bodySize - 1, color: COLOR_BLACK }),
              ],
            }),
            new Paragraph({
              spacing: { after: 20 },
              children: [
                new TextRun({
                  text: c.organization || "",
                  size: bodySize - 2,
                  color: COLOR_MUTED,
                }),
                ...(c.month || c.year
                  ? [
                      new TextRun({
                        text: ` (${joinNonEmpty([c.month, c.year])})`,
                        size: bodySize - 2,
                        color: COLOR_BLACK,
                        bold: true,
                      }),
                    ]
                  : []),
              ],
            })
          );
        } else {
          const title = `${c.name || "Certification"}${c.organization ? ` — ${c.organization}` : ""}`;
          nodes.push(entryHeadPara(title, joinNonEmpty([c.month, c.year])));
        }
      });
      return nodes;
    },

    achievements: () => {
      if (!achievementsEnabled || achievements.length === 0) return [];
      const nodes: DocxNode[] = [sectionTitle(getAchievementsHeading(resume))];
      achievements.forEach((a) => {
        nodes.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 20 },
            children: [new TextRun({ text: a.text, size: bodySize, color: COLOR_BODY })],
          })
        );
      });
      return nodes;
    },

    languages: () => {
      if (!languagesEnabled || languages.length === 0) return [];
      return [sectionTitle(getLanguagesHeading(resume)), bodyPara(languages.map((l) => l.label).join(", "), { color: COLOR_BODY })];
    },

    declaration: () => {
      if (!declaration.enabled || !declaration.text.trim()) return [];
      const nodes: DocxNode[] = [sectionTitle(getDeclarationHeading(resume)), bodyPara(declaration.text, { color: COLOR_BODY })];

      const { showPlace, showDate, showSignature, showSignatureName, signatureName } = declaration;
      if (showPlace || showDate || showSignature) {
        const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
        const tableBorders = {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
        };
        const hasLeft = showPlace || showDate;

        const leftCellChildren: Paragraph[] = [];
        if (showPlace) {
          leftCellChildren.push(
            new Paragraph({
              spacing: { after: showDate ? 20 : 0 },
              children: [
                new TextRun({ text: `Place: ${declaration.place || "_______________"}`, size: bodySize - 2, color: COLOR_MUTED }),
              ],
            })
          );
        }
        if (showDate) {
          leftCellChildren.push(
            new Paragraph({
              children: [
                new TextRun({ text: `Date: ${declaration.date || "_______________"}`, size: bodySize - 2, color: COLOR_MUTED }),
              ],
            })
          );
        }

        const signatureCellChildren: Paragraph[] = [
          ...(showSignatureName && signatureName?.trim()
            ? [
                new Paragraph({
                  alignment: "center" as const,
                  spacing: { after: 20 },
                  children: [
                    new TextRun({ text: signatureName, italics: true, bold: true, size: bodySize, color: COLOR_BLACK }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: "center",
            spacing: { after: 20 },
            border: { top: { style: BorderStyle.SINGLE, size: 3, color: "666666", space: 1 } },
            children: [new TextRun({ text: "", size: 2 })],
          }),
          new Paragraph({
            alignment: "center",
            children: [
              new TextRun({ text: "SIGNATURE", size: bodySize - 4, color: COLOR_MUTED, characterSpacing: 20 }),
            ],
          }),
        ];

        // Only a real two-column table when both sides are present -- a
        // single Paragraph is used instead when just one side is shown, so
        // it stays naturally left- or right-aligned rather than sitting in
        // an oversized table cell.
        if (hasLeft && showSignature) {
          nodes.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: tableBorders,
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      verticalAlign: VerticalAlign.BOTTOM,
                      margins: { top: 200, right: 200 },
                      children: leftCellChildren,
                    }),
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      verticalAlign: VerticalAlign.BOTTOM,
                      margins: { top: 200, left: 200 },
                      children: signatureCellChildren,
                    }),
                  ],
                }),
              ],
            })
          );
        } else if (hasLeft) {
          nodes.push(new Paragraph({ spacing: { before: 200 }, children: [] }), ...leftCellChildren);
        } else if (showSignature) {
          nodes.push(
            new Table({
              width: { size: 40, type: WidthType.PERCENTAGE },
              borders: tableBorders,
              alignment: "right",
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 100, type: WidthType.PERCENTAGE },
                      margins: { top: 200 },
                      children: signatureCellChildren,
                    }),
                  ],
                }),
              ],
            })
          );
        }
      }

      return nodes;
    },

    custom: () => customSectionNodes(custom, "Custom Section"),

    custom2: () => customSectionNodes(custom2, "Custom Section 2"),

    custom3: () => customSectionNodes(custom3, "Custom Section 3"),
  };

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

  if (isModern) {
    const sidebarNodes: DocxNode[] = [];
    sidebarOrder.forEach((id) => {
      sidebarNodes.push(...sectionBuilders[id]());
    });

    const mainNodes: DocxNode[] = [];
    mainOrder.forEach((id) => {
      mainNodes.push(...sectionBuilders[id]());
    });

    const twoColTable = new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.NONE },
        bottom: { style: BorderStyle.NONE },
        left: { style: BorderStyle.NONE },
        right: { style: BorderStyle.NONE },
        insideHorizontal: { style: BorderStyle.NONE },
        insideVertical: { style: BorderStyle.NONE },
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 35, type: WidthType.PERCENTAGE },
              children: ensureClosingParagraph(sidebarNodes.length > 0 ? sidebarNodes : [new Paragraph({})]),
              margins: { right: 160 },
            }),
            new TableCell({
              width: { size: 65, type: WidthType.PERCENTAGE },
              children: ensureClosingParagraph(mainNodes.length > 0 ? mainNodes : [new Paragraph({})]),
              margins: { left: 160 },
            }),
          ],
        }),
      ],
    });
    children.push(twoColTable);
  } else {
    sectionOrder.forEach((id) => {
      children.push(...sectionBuilders[id]());
    });
    if (children.length > 0 && children[children.length - 1] instanceof Table) {
      children.push(new Paragraph({}));
    }
  }

  return new Document({
    title: `${personal.fullName || "Resume"} — Resume`,
    styles: {
      default: {
        document: {
          run: { font: FONT },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: {
              top: pageMarginVertical,
              bottom: pageMarginVertical,
              left: pageMarginHorizontal,
              right: pageMarginHorizontal,
            },
          },
        },
        children,
      },
    ],
  });
}
