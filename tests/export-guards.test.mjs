import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const { getPageLimit, exceedsPageLimit } = await load("utils/pdfPageCount.ts");
const { generateLatexResume } = await load("utils/latexExport.ts");
const { buildResumePlainText } = await load("utils/plainTextExport.ts");
const { exportToJsonResume, parseJsonResume } = await load("utils/jsonResume.ts");
const { EMPTY_RESUME } = await load("constants/resume-defaults.ts");
const { getPdfWorkerUrl } = await load("utils/a4Preview.ts");
const { splitDescriptionBullets } = await load("utils/helpers.ts");

test("page limits match the one-page and two-page targets", () => {
  assert.equal(getPageLimit("one"), 1);
  assert.equal(getPageLimit("two"), 2);
  assert.equal(exceedsPageLimit(1, "one"), false);
  assert.equal(exceedsPageLimit(2, "one"), true);
  assert.equal(exceedsPageLimit(2, "two"), false);
  assert.equal(exceedsPageLimit(3, "two"), true);
});

test("wrapped PDF continuation lines are rejoined before export", () => {
  assert.deepEqual(
    splitDescriptionBullets(
      "• Built an end-to-end firewall layer for adversarial prompt\ndetection, while contributing to a FastAPI backend.\n• Built a second system."
    ),
    [
      "Built an end-to-end firewall layer for adversarial prompt detection, while contributing to a FastAPI backend.",
      "Built a second system.",
    ]
  );
  assert.deepEqual(
    splitDescriptionBullets("• Completed the migration.\nnext item should stay separate"),
    ["Completed the migration.", "next item should stay separate"]
  );
});

test("PDF worker URLs are versioned and retries get a fresh URL", () => {
  assert.equal(getPdfWorkerUrl("6.2.108"), "/pdf.worker.min.mjs?v=6.2.108");
  assert.equal(
    getPdfWorkerUrl("6.2.108", 2),
    "/pdf.worker.min.mjs?v=6.2.108&retry=2"
  );
});

test("LaTeX export uses A4 and page-sensitive margins", () => {
  const onePage = generateLatexResume(EMPTY_RESUME, "one");
  const twoPage = generateLatexResume(EMPTY_RESUME, "two");

  assert.match(onePage, /\\documentclass\[a4paper,10pt\]\{article\}/);
  assert.match(onePage, /top=0\.42in,bottom=0\.42in,left=0\.5in,right=0\.5in/);
  assert.match(twoPage, /\\documentclass\[a4paper,11pt\]\{article\}/);
  assert.match(twoPage, /top=0\.56in,bottom=0\.56in,left=0\.58in,right=0\.58in/);
});

test("custom sections render structured entries in text and LaTeX exports", () => {
  const resume = {
    ...EMPTY_RESUME,
    custom: {
      enabled: true,
      title: "Volunteering",
      body: "Mentor Program Mentee\nClub Experience\nRemote\nFeb 2026 — Jun 2026\nSelected amongst top 100",
      layout: "entries",
      column: "right",
      entries: [
        {
          id: "entry-1",
          title: "Mentor Program Mentee",
          organization: "",
          type: "Club Experience",
          location: "Remote",
          startMonth: "Feb",
          startYear: "2026",
          endMonth: "Jun",
          endYear: "2026",
          current: false,
          description: "Selected amongst top 100\n• Engaged in technical mentorship",
          bullets: true,
        },
      ],
    },
    sectionOrder: ["custom"],
  };

  const text = buildResumePlainText(resume);
  assert.match(text, /VOLUNTEERING/);
  assert.match(text, /Mentor Program Mentee/);
  assert.match(text, /Club Experience/);
  assert.match(text, /Remote \| Feb 2026 — Jun 2026/);
  assert.match(text, /- Selected amongst top 100/);
  assert.match(text, /- Engaged in technical mentorship/);

  const latex = generateLatexResume(resume, "one");
  assert.match(latex, /\\section\{Volunteering\}/);
  assert.match(latex, /\\textbf\{Mentor Program Mentee\}/);
  assert.match(latex, /\\emph\{\\small Club Experience\}/);
  assert.match(latex, /Feb 2026 -- Jun 2026/);
  assert.match(latex, /Engaged in technical mentorship/);
});

test("text-style custom sections keep their free-text body", () => {
  const resume = {
    ...EMPTY_RESUME,
    custom: {
      enabled: true,
      title: "Hobbies",
      body: "Long-distance running and film photography.",
      layout: "text",
      column: "right",
      entries: [],
    },
    sectionOrder: ["custom"],
  };

  const text = buildResumePlainText(resume);
  assert.match(text, /HOBBIES/);
  assert.match(text, /Long-distance running and film photography\./);
  assert.doesNotMatch(text, /Entry/);
});

test("JSON Resume round-trips an optional coding profile without treating it as a portfolio", () => {
  const resume = {
    ...EMPTY_RESUME,
    personal: {
      ...EMPTY_RESUME.personal,
      codingProfile: "leetcode.com/u/aaravmehta",
    },
  };

  const exported = exportToJsonResume(resume);
  const profiles = exported.basics.profiles;
  const codingProfile = profiles.find((profile) => profile.network === "LeetCode");
  assert.equal(codingProfile.url, "https://leetcode.com/u/aaravmehta");
  assert.equal(codingProfile.username, "aaravmehta");

  const imported = parseJsonResume(JSON.stringify(exported));
  assert.equal(imported.data.personal?.codingProfile, "leetcode.com/u/aaravmehta");
  assert.equal(imported.data.personal?.portfolio, "");
});

test("JSON Resume export is safe for prototype-named custom skill categories", () => {
  const resume = {
    ...EMPTY_RESUME,
    skills: [{ id: "skill-1", label: "React", category: "__proto__" }],
    skillCategories: [{ id: "__proto__", label: "Custom Stack" }],
    sectionOrder: ["skills"],
  };

  let exported;
  assert.doesNotThrow(() => {
    exported = exportToJsonResume(resume);
  });
  assert.deepEqual(exported.skills, [
    { name: "Custom Stack", keywords: ["React"] },
  ]);
});
