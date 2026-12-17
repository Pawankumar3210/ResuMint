import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  EMPTY_RESUME,
  DEFAULT_PHONE_PREFIX,
  DEFAULT_SKILL_CATEGORIES,
  normalizeResumeStore,
  migrateResumeStore,
} = await load("constants/resume-defaults.ts");

test("resume normalization repairs every malformed persisted field", () => {
  const loaded = {
    resumes: [
      {
        id: "first",
        name: "   ",
        updatedAt: Number.NaN,
        data: {
          personal: null,
          summary: { title: 42, text: [] },
          education: [null, "bad", { id: 7, institution: 42, degree: null }],
          experience: [
            {
              id: "experience-1",
              type: "Alien",
              description: null,
              bullets: "yes",
              current: "yes",
            },
          ],
          projects: [
            {
              id: "project-1",
              name: 42,
              bullets: "no",
              showDates: 1,
              current: "yes",
            },
          ],
          skills: [
            { id: "duplicate", label: 42, category: null },
            { id: "duplicate", label: "React", category: "frameworks" },
          ],
          skillCategories: [],
          certifications: "not-an-array",
          achievements: [{ id: "achievement-1", text: 42 }],
          languages: [{ id: "language-1", label: null }],
          declaration: {
            enabled: "yes",
            showSignatureName: 1,
            signatureName: null,
          },
          custom: {
            layout: "something-else",
            column: "middle",
            entries: [
              {
                id: "custom-entry-1",
                title: 42,
                bullets: "yes",
                current: "yes",
              },
            ],
          },
          sectionOrder: ["experience", "not-a-section", "experience"],
          hideEmptySections: "yes",
          template: "unknown",
          classicFont: "comic-sans",
          modernFont: "unknown",
          density: "huge",
        },
      },
    ],
    activeId: "first",
  };

  const store = normalizeResumeStore(loaded);
  assert.ok(store);
  assert.equal(store.activeId, "first");
  assert.equal(store.resumes.length, 1);

  const saved = store.resumes[0];
  assert.equal(saved.name, "Untitled Resume");
  assert.equal(Number.isFinite(saved.updatedAt), true);

  const resume = saved.data;
  assert.equal(resume.personal.fullName, "");
  assert.equal(resume.personal.phone, DEFAULT_PHONE_PREFIX);
  assert.equal(resume.summary.title, "Professional Summary");
  assert.equal(resume.summary.text, "");

  assert.equal(resume.education.length, 1);
  assert.equal(typeof resume.education[0].id, "string");
  assert.equal(resume.education[0].institution, "");

  assert.equal(resume.experience[0].type, "Internship");
  assert.equal(resume.experience[0].description, "");
  assert.equal(resume.experience[0].bullets, true);
  assert.equal(resume.experience[0].current, false);

  assert.equal(resume.projects[0].name, "");
  assert.equal(resume.projects[0].bullets, true);
  assert.equal(resume.projects[0].showDates, false);
  assert.equal(resume.projects[0].current, false);

  assert.equal(resume.skills.length, 2);
  assert.equal(resume.skills[0].label, "");
  assert.equal(resume.skills[0].category, "other");
  assert.equal(resume.skills[1].label, "React");
  assert.notEqual(resume.skills[0].id, resume.skills[1].id);
  assert.deepEqual(
    resume.skillCategories,
    DEFAULT_SKILL_CATEGORIES.map((category) => ({ ...category }))
  );

  assert.deepEqual(resume.certifications, []);
  assert.equal(resume.achievements[0].text, "");
  assert.equal(resume.languages[0].label, "");

  assert.equal(resume.declaration.enabled, false);
  assert.equal(resume.declaration.showSignatureName, false);
  assert.equal(resume.declaration.signatureName, "");

  assert.equal(resume.custom.layout, "text");
  assert.equal(resume.custom.column, "right");
  assert.equal(resume.custom.entries[0].title, "");
  assert.equal(resume.custom.entries[0].bullets, true);
  assert.equal(resume.custom.entries[0].current, false);

  assert.equal(resume.sectionOrder[0], "experience");
  assert.equal(new Set(resume.sectionOrder).size, resume.sectionOrder.length);
  assert.equal(resume.sectionOrder.includes("custom3"), true);
  assert.equal(resume.sectionOrder.includes("not-a-section"), false);

  assert.equal(resume.hideEmptySections, false);
  assert.equal(resume.template, "classic");
  assert.equal(resume.classicFont, "computer-modern");
  assert.equal(resume.modernFont, "computer-modern");
  assert.equal(resume.density, "standard");
});

test("duplicate saved-resume ids are repaired without dropping resumes", () => {
  const store = normalizeResumeStore({
    resumes: [
      { id: "same", name: "First", data: {}, updatedAt: 1 },
      { id: "same", name: "Second", data: {}, updatedAt: 2 },
    ],
    activeId: "same",
  });

  assert.ok(store);
  assert.equal(store.resumes.length, 2);
  assert.equal(store.resumes[0].id, "same");
  assert.notEqual(store.resumes[1].id, "same");
  assert.equal(store.activeId, "same");
  assert.equal(store.resumes[1].name, "Second");
});

test("empty resumes and fallbacks stay intact", () => {
  const store = normalizeResumeStore({
    resumes: [{ id: "only", name: "Mine", data: {}, updatedAt: 1 }],
    activeId: "missing",
  });

  assert.ok(store);
  assert.equal(store.activeId, "only");
  assert.deepEqual(store.resumes[0].data, EMPTY_RESUME);
});

test("unsafe resume ids are replaced so object-keyed UI state stays safe", () => {
  const store = normalizeResumeStore({
    resumes: [
      { id: "__proto__", name: "Unsafe", data: {}, updatedAt: 1 },
      { id: "constructor", name: "Also unsafe", data: {}, updatedAt: 2 },
    ],
    activeId: "__proto__",
  });

  assert.ok(store);
  assert.equal(store.resumes.length, 2);
  for (const saved of store.resumes) {
    assert.notEqual(saved.id, "__proto__");
    assert.notEqual(saved.id, "constructor");
    assert.notEqual(saved.id, "prototype");
  }
  assert.equal(store.activeId, store.resumes[0].id);
});


test("Computer Modern is the default font for both templates unless a valid font was saved", () => {
  assert.equal(EMPTY_RESUME.classicFont, "computer-modern");
  assert.equal(EMPTY_RESUME.modernFont, "computer-modern");

  const store = normalizeResumeStore({
    resumes: [
      {
        id: "custom-fonts",
        name: "Custom Fonts",
        data: { classicFont: "lora", modernFont: "geist" },
        updatedAt: 1,
      },
    ],
    activeId: "custom-fonts",
  });

  assert.ok(store);
  assert.equal(store.resumes[0].data.classicFont, "lora");
  assert.equal(store.resumes[0].data.modernFont, "geist");
});


test("the stored legacy default fonts migrate once and later choices are kept", () => {
  const legacy = migrateResumeStore(
    {
      resumes: [
        {
          id: "legacy",
          name: "Legacy",
          data: { classicFont: "garamond", modernFont: "inter" },
          updatedAt: 1,
        },
      ],
      activeId: "legacy",
    },
    {
      resumes: [{ id: "fallback", name: "Fallback", data: EMPTY_RESUME, updatedAt: 0 }],
      activeId: "fallback",
    }
  );

  assert.equal(legacy.resumes[0].data.classicFont, "computer-modern");
  assert.equal(legacy.resumes[0].data.modernFont, "computer-modern");
  assert.equal(typeof legacy.fontDefaultsVersion, "number");

  const chosen = migrateResumeStore(
    {
      resumes: [
        {
          id: "chosen",
          name: "Chosen",
          data: { classicFont: "garamond", modernFont: "inter" },
          updatedAt: 1,
        },
      ],
      activeId: "chosen",
      fontDefaultsVersion: legacy.fontDefaultsVersion,
    },
    legacy
  );

  assert.equal(chosen.resumes[0].data.classicFont, "garamond");
  assert.equal(chosen.resumes[0].data.modernFont, "inter");
});
