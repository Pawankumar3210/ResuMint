import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  DEFAULT_ACHIEVEMENTS_TITLE,
  DEFAULT_CERTIFICATIONS_TITLE,
  DEFAULT_DECLARATION_TITLE,
  DEFAULT_EXPERIENCE_TITLE,
  DEFAULT_LANGUAGES_TITLE,
  DEFAULT_PROJECTS_TITLE,
  DEFAULT_SKILLS_TITLE,
  DEMO_RESUME,
  EMPTY_RESUME,
  mergeResumeWithDefaults,
} = await load("constants/demo-resume.ts").then(async (demo) => ({
  ...(await load("constants/resume-defaults.ts")),
  DEMO_RESUME: demo.DEMO_RESUME,
}));
const {
  getAchievementsHeading,
  getCertificationsHeading,
  getDeclarationHeading,
  getExperienceHeading,
  getLanguagesHeading,
  getProjectsHeading,
  getSkillsHeading,
} = await load("utils/helpers.ts");
const { buildResumePlainText } = await load("utils/plainTextExport.ts");
const { generateLatexResume } = await load("utils/latexExport.ts");
const { exportToJsonResume, parseJsonResume } = await load("utils/jsonResume.ts");
const { getSectionStatus } = await load("utils/resumeCompletion.ts");
const { buildResumeEvidence } = await load("utils/ats/resumeIndex.ts");
const { estimateExperienceMonths } = await load("utils/ats/requirements.ts");

test("legacy resumes keep experience, projects, and skills visible after normalization", () => {
  const normalized = mergeResumeWithDefaults(
    {
      ...DEMO_RESUME,
      experienceTitle: undefined,
      experienceEnabled: undefined,
      projectsEnabled: undefined,
      skillsEnabled: undefined,
    },
    EMPTY_RESUME
  );

  assert.equal(normalized.experienceTitle, DEFAULT_EXPERIENCE_TITLE);
  assert.equal(normalized.experienceEnabled, true);
  assert.equal(normalized.projectsEnabled, true);
  assert.equal(normalized.skillsEnabled, true);
  assert.equal(getExperienceHeading(normalized), "Experience");

  const hidden = mergeResumeWithDefaults(
    {
      ...DEMO_RESUME,
      experienceTitle: "Work History",
      experienceEnabled: false,
      projectsEnabled: false,
      skillsEnabled: false,
    },
    EMPTY_RESUME
  );
  assert.equal(hidden.experienceTitle, "Work History");
  assert.equal(hidden.experienceEnabled, false);
  assert.equal(hidden.projectsEnabled, false);
  assert.equal(hidden.skillsEnabled, false);
});

test("custom Experience heading and hidden sections flow through text and LaTeX exports", () => {
  const custom = { ...DEMO_RESUME, experienceTitle: "Work History" };
  const text = buildResumePlainText(custom);
  assert.match(text, /^WORK HISTORY$/m);
  assert.doesNotMatch(text, /^EXPERIENCE$/m);

  const latex = generateLatexResume(custom, "two");
  assert.match(latex, /\\section\{Work History\}/);
  assert.doesNotMatch(latex, /\\section\{Experience\}/);

  const hidden = {
    ...custom,
    experienceEnabled: false,
    projectsEnabled: false,
    skillsEnabled: false,
  };
  const hiddenText = buildResumePlainText(hidden);
  assert.doesNotMatch(hiddenText, /^WORK HISTORY$/m);
  assert.doesNotMatch(hiddenText, /^PROJECTS$/m);
  assert.doesNotMatch(hiddenText, /^SKILLS$/m);

  const hiddenLatex = generateLatexResume(hidden, "two");
  assert.doesNotMatch(hiddenLatex, /\\section\{Work History\}/);
  assert.doesNotMatch(hiddenLatex, /\\section\{Projects\}/);
  assert.doesNotMatch(hiddenLatex, /\\section\{Technical Skills\}/);
});

test("JSON Resume export omits disabled work, projects, and skills", () => {
  const hidden = {
    ...DEMO_RESUME,
    experienceEnabled: false,
    projectsEnabled: false,
    skillsEnabled: false,
  };
  const exported = exportToJsonResume(hidden);
  assert.deepEqual(exported.work, []);
  assert.deepEqual(exported.projects, []);
  assert.deepEqual(exported.skills, []);
});

test("completion and ATS signals ignore disabled sections", () => {
  const hidden = {
    ...DEMO_RESUME,
    experienceEnabled: false,
    projectsEnabled: false,
    skillsEnabled: false,
  };

  assert.equal(getSectionStatus(DEMO_RESUME, "experience"), "complete");
  assert.equal(getSectionStatus(DEMO_RESUME, "projects"), "complete");
  assert.equal(getSectionStatus(DEMO_RESUME, "skills"), "complete");
  assert.equal(getSectionStatus(hidden, "experience"), "empty");
  assert.equal(getSectionStatus(hidden, "projects"), "empty");
  assert.equal(getSectionStatus(hidden, "skills"), "empty");

  const evidenceSections = new Set(
    buildResumeEvidence(hidden).map((segment) => segment.section)
  );
  assert.equal(evidenceSections.has("experience"), false);
  assert.equal(evidenceSections.has("projects"), false);
  assert.equal(evidenceSections.has("skills"), false);

  assert.ok(estimateExperienceMonths(DEMO_RESUME).months > 0);
  assert.deepEqual(estimateExperienceMonths(hidden), { months: 0, incomplete: 0 });
});


test("editable titles for the six selected sections survive normalization and exports", () => {
  const custom = mergeResumeWithDefaults(
    {
      ...DEMO_RESUME,
      projectsTitle: "Selected Projects",
      skillsTitle: "Technical Skills",
      certificationsTitle: "Certifications & Courses",
      achievementsTitle: "Key Achievements",
      languagesTitle: "Spoken Languages",
      declarationTitle: "Candidate Declaration",
    },
    EMPTY_RESUME
  );

  assert.equal(custom.projectsTitle, "Selected Projects");
  assert.equal(custom.skillsTitle, "Technical Skills");
  assert.equal(custom.certificationsTitle, "Certifications & Courses");
  assert.equal(custom.achievementsTitle, "Key Achievements");
  assert.equal(custom.languagesTitle, "Spoken Languages");
  assert.equal(custom.declarationTitle, "Candidate Declaration");
  assert.equal(getProjectsHeading(custom), "Selected Projects");
  assert.equal(getSkillsHeading(custom), "Technical Skills");
  assert.equal(getCertificationsHeading(custom), "Certifications & Courses");
  assert.equal(getAchievementsHeading(custom), "Key Achievements");
  assert.equal(getLanguagesHeading(custom), "Spoken Languages");
  assert.equal(getDeclarationHeading(custom), "Candidate Declaration");

  const evidenceLabels = new Set(
    buildResumeEvidence(custom).map((segment) => segment.sectionLabel)
  );
  for (const heading of [
    "Selected Projects",
    "Technical Skills",
    "Certifications & Courses",
    "Key Achievements",
    "Spoken Languages",
  ]) {
    assert.equal(evidenceLabels.has(heading), true);
  }

  const text = buildResumePlainText(custom);
  for (const heading of [
    "SELECTED PROJECTS",
    "TECHNICAL SKILLS",
    "CERTIFICATIONS & COURSES",
    "KEY ACHIEVEMENTS",
    "SPOKEN LANGUAGES",
    "CANDIDATE DECLARATION",
  ]) {
    assert.match(text, new RegExp(`^${heading}$`, "m"));
  }

  const latex = generateLatexResume(custom, "two");
  for (const heading of [
    "Selected Projects",
    "Technical Skills",
    "Certifications \\& Courses",
    "Key Achievements",
    "Spoken Languages",
    "Candidate Declaration",
  ]) {
    assert.ok(latex.includes(`\\section{${heading}}`));
  }

  const parsed = parseJsonResume(
    JSON.stringify({
      personal: custom.personal,
      projects: [],
      skills: [],
      certification: [],
      achievements: [],
      languages: [],
      declaration: { enabled: true, text: "I confirm the details are accurate." },
      projectsTitle: "Selected Projects",
      skillsTitle: "Technical Skills",
      certificationsTitle: "Certifications & Courses",
      achievementsTitle: "Key Achievements",
      languagesTitle: "Spoken Languages",
      declarationTitle: "Candidate Declaration",
    })
  );
  assert.equal(parsed.data.projectsTitle, "Selected Projects");
  assert.equal(parsed.data.skillsTitle, "Technical Skills");
  assert.equal(parsed.data.certificationsTitle, "Certifications & Courses");
  assert.equal(parsed.data.achievementsTitle, "Key Achievements");
  assert.equal(parsed.data.languagesTitle, "Spoken Languages");
  assert.equal(parsed.data.declarationTitle, "Candidate Declaration");
});

test("legacy resumes normalize the six new section titles to their defaults", () => {
  const normalized = mergeResumeWithDefaults(
    {
      ...DEMO_RESUME,
      projectsTitle: undefined,
      skillsTitle: undefined,
      certificationsTitle: undefined,
      achievementsTitle: undefined,
      languagesTitle: undefined,
      declarationTitle: undefined,
    },
    EMPTY_RESUME
  );

  assert.equal(normalized.projectsTitle, DEFAULT_PROJECTS_TITLE);
  assert.equal(normalized.skillsTitle, DEFAULT_SKILLS_TITLE);
  assert.equal(normalized.certificationsTitle, DEFAULT_CERTIFICATIONS_TITLE);
  assert.equal(normalized.achievementsTitle, DEFAULT_ACHIEVEMENTS_TITLE);
  assert.equal(normalized.languagesTitle, DEFAULT_LANGUAGES_TITLE);
  assert.equal(normalized.declarationTitle, DEFAULT_DECLARATION_TITLE);
});
