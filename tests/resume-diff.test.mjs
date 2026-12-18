import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const { buildResumeDiff } = await load("utils/resumeDiff.ts");
const { EMPTY_RESUME, normalizeResumeStore } = await load("constants/resume-defaults.ts");

function baselineResume() {
  const resume = structuredClone(EMPTY_RESUME);
  resume.personal.fullName = "Ada Lovelace";
  resume.summary.text = "Backend engineer focused on reliable APIs.";
  resume.skills = [
    { id: "s1", label: "Node.js", category: "frameworks" },
    { id: "s2", label: "Docker", category: "tools" },
  ];
  resume.experience = [
    {
      id: "e1",
      type: "Full-Time",
      role: "Software Engineer",
      organization: "Acme",
      location: "Remote",
      description: "Built APIs.\nImproved test reliability.\nMentored two interns.",
      bullets: true,
      startMonth: "Jan",
      startYear: "2024",
      endMonth: "",
      endYear: "",
      current: true,
    },
  ];
  resume.projects = [
    {
      id: "p1",
      name: "Ledger",
      description: "Built an open-source accounting tool.",
      bullets: true,
      techStack: "TypeScript, SQLite",
      githubUrl: "github.com/ada/ledger",
      liveUrl: "",
      showDates: false,
      startMonth: "",
      startYear: "",
      endMonth: "",
      endYear: "",
      current: false,
    },
  ];
  return resume;
}

test("identical resumes produce no diff", () => {
  const baseline = baselineResume();
  const diff = buildResumeDiff(baseline, structuredClone(baseline));
  assert.equal(diff.unchanged, true);
  assert.equal(diff.totalChanges, 0);
  assert.deepEqual(diff.skills, { added: [], removed: [] });
  assert.equal(diff.summary, null);
  assert.deepEqual(diff.experience, []);
  assert.deepEqual(diff.projects, []);
  assert.deepEqual(diff.otherChanges, []);
});

test("diff reports edited, rewritten, added, and removed content", () => {
  const baseline = baselineResume();
  const current = structuredClone(baseline);
  current.summary.text = "Full-stack engineer building accessible products.";
  current.skills = [
    { id: "s1", label: "Node.js", category: "frameworks" },
    { id: "s3", label: "Kubernetes", category: "tools" },
  ];
  current.experience[0].location = "New York";
  current.experience[0].description =
    "Built APIs.\nReduced test runtime by 30%.\nMentored two interns.\nLed code reviews.";
  current.experience.push({
    id: "e2",
    type: "Part-Time",
    role: "Instructor",
    organization: "Community College",
    location: "",
    description: "Taught web development.",
    bullets: true,
    startMonth: "Sep",
    startYear: "2025",
    endMonth: "Dec",
    endYear: "2025",
    current: false,
  });
  current.projects = [];
  current.languages = [{ id: "l1", label: "French" }];

  const diff = buildResumeDiff(baseline, current);

  assert.deepEqual(diff.skills.added, ["Kubernetes"]);
  assert.deepEqual(diff.skills.removed, ["Docker"]);
  assert.equal(diff.summary?.before, "Backend engineer focused on reliable APIs.");
  assert.equal(diff.summary?.after, "Full-stack engineer building accessible products.");

  const exp = diff.experience.find((entry) => entry.id === "e1");
  assert.ok(exp);
  assert.equal(exp.status, "changed");
  assert.ok(exp.fieldChanges.some((field) => field.label === "Location" && field.after === "New York"));
  assert.deepEqual(exp.bullets.rewritten, [
    { before: "Improved test reliability.", after: "Reduced test runtime by 30%." },
  ]);
  assert.deepEqual(exp.bullets.added, ["Led code reviews."]);
  assert.deepEqual(exp.bullets.removed, []);

  const addedExp = diff.experience.find((entry) => entry.id === "e2");
  assert.ok(addedExp);
  assert.equal(addedExp.status, "added");
  assert.deepEqual(addedExp.bullets.added, ["Taught web development."]);

  const removedProject = diff.projects.find((entry) => entry.id === "p1");
  assert.ok(removedProject);
  assert.equal(removedProject.status, "removed");
  assert.deepEqual(removedProject.bullets.removed, ["Built an open-source accounting tool."]);

  assert.ok(diff.otherChanges.some((change) => change.includes("French")));
  assert.ok(!diff.unchanged);
  assert.ok(diff.totalChanges >= 8);
});

test("tailored origin metadata is normalized and preserved in the resume store", () => {
  const baseline = baselineResume();
  const current = structuredClone(baseline);
  current.summary.text = "Tailored summary.";

  const store = normalizeResumeStore({
    resumes: [
      {
        id: "tailored-1",
        name: "Ada — Backend",
        data: current,
        updatedAt: 200,
        tailoredFrom: {
          sourceResumeId: "source-1",
          sourceResumeName: "Ada — Original",
          createdAt: 100,
          baseline,
        },
      },
      {
        id: "bad-origin",
        name: "Bad origin",
        data: structuredClone(baseline),
        updatedAt: 150,
        tailoredFrom: { sourceResumeId: "source-1", createdAt: 0, baseline: null },
      },
    ],
    activeId: "tailored-1",
  });

  assert.ok(store);
  assert.equal(store.resumes[0].tailoredFrom.sourceResumeId, "source-1");
  assert.equal(store.resumes[0].tailoredFrom.sourceResumeName, "Ada — Original");
  assert.equal(store.resumes[0].tailoredFrom.baseline.summary.text, baseline.summary.text);
  assert.equal(store.resumes[1].tailoredFrom, undefined);

  const diff = buildResumeDiff(store.resumes[0].tailoredFrom.baseline, store.resumes[0].data);
  assert.equal(diff.summary?.after, "Tailored summary.");
});
