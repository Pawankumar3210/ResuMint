import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  applicationImportKey,
  applicationStats,
  applicationsToCsv,
  createApplicationMatchSnapshot,
  createApplicationRecord,
  createApplicationSnapshot,
  migrateApplicationStore,
  normalizeApplicationSnapshot,
  parseApplicationsCsv,
  parseApplicationsImport,
  parseApplicationsJson,
  serializeApplications,
} = await load("utils/applications.ts");
const { EMPTY_RESUME } = await load("constants/resume-defaults.ts");

function draft(overrides = {}) {
  return {
    company: "Acme",
    role: "Frontend Engineer",
    stage: "applied",
    appliedAt: "2026-01-02",
    location: "Remote",
    source: "Referral",
    jobUrl: "https://example.com/job",
    resumeId: "resume-1",
    resumeName: "My Resume",
    jobDescription: "Build accessible interfaces",
    notes: "Referred by Sam",
    nextAction: "Follow up",
    nextActionDate: "2026-01-10",
    ...overrides,
  };
}

test("application records trim input and preserve linked resume names", () => {
  const record = createApplicationRecord(
    draft({ company: "  Acme  ", role: "  Engineer  " }),
    "app-1",
    123
  );

  assert.equal(record.company, "Acme");
  assert.equal(record.role, "Engineer");
  assert.equal(record.resumeName, "My Resume");
  assert.equal(record.createdAt, 123);
});

test("migration repairs malformed records and rejects incomplete ones", () => {
  const store = migrateApplicationStore({
    version: 1,
    applications: [
      { id: "ok", company: "Acme", role: "Engineer", stage: "unknown" },
      { id: "missing-role", company: "Acme" },
      null,
      "bad",
    ],
  });

  assert.equal(store.applications.length, 1);
  assert.equal(store.applications[0].stage, "saved");
  assert.equal(store.applications[0].appliedAt, "");
});

test("migration replaces duplicate ids and invalid timestamps", () => {
  const store = migrateApplicationStore({
    version: 1,
    applications: [
      {
        id: "same",
        company: "Acme",
        role: "Engineer",
        updatedAt: Number.NaN,
      },
      {
        id: "same",
        company: "Beta",
        role: "Designer",
        createdAt: Infinity,
        updatedAt: 123,
      },
    ],
  });

  assert.equal(store.applications.length, 2);
  assert.notEqual(store.applications[0].id, store.applications[1].id);
  for (const application of store.applications) {
    assert.equal(Number.isFinite(application.createdAt), true);
    assert.equal(Number.isFinite(application.updatedAt), true);
  }
});

test("application stats separate active, interview, offer, and due follow-ups", () => {
  const today = new Date().toISOString().slice(0, 10);
  const applications = [
    createApplicationRecord(draft(), "1"),
    createApplicationRecord(draft({ stage: "interviewing", nextActionDate: today }), "2"),
    createApplicationRecord(draft({ stage: "offer", nextActionDate: "2000-01-01" }), "3"),
    createApplicationRecord(draft({ stage: "rejected", nextActionDate: today }), "4"),
  ];

  const stats = applicationStats(applications);
  assert.equal(stats.total, 4);
  assert.equal(stats.active, 2);
  assert.equal(stats.interviewing, 1);
  assert.equal(stats.offers, 1);
  assert.equal(stats.followUpsDue, 2);
});

test("CSV export quotes fields and neutralizes spreadsheet formulas", () => {
  const record = createApplicationRecord(
    draft({
      company: "=HYPERLINK(\"https://bad\")",
      role: "Engineer, \"Platform\"",
      notes: "line one\nline two",
    }),
    "app-1"
  );
  const csv = applicationsToCsv([record]);

  assert.match(csv, /"'=HYPERLINK\(""https:\/\/bad""\)"/);
  assert.match(csv, /"Engineer, ""Platform"""/);
  assert.match(csv, /"line one\nline two"/);
  assert.match(csv, /^"Company","Role","Stage"/);
});

test("CSV export neutralizes formulas hidden behind leading whitespace", () => {
  const record = createApplicationRecord(draft(), "app-1");
  record.company = "   =HYPERLINK(\"https://bad\")";
  record.role = "  -Engineer";

  const csv = applicationsToCsv([record]);
  assert.match(csv, /"'   =HYPERLINK\(""https:\/\/bad""\)"/);
  assert.match(csv, /"'  -Engineer"/);

  const drafts = parseApplicationsCsv(csv);
  assert.equal(drafts[0].company, '=HYPERLINK("https://bad")');
  assert.equal(drafts[0].role, "-Engineer");
});

test("CSV export never throws for invalid stored timestamps", () => {
  const record = createApplicationRecord(draft(), "app-1");
  record.updatedAt = Number.NaN;

  assert.doesNotThrow(() => applicationsToCsv([record]));
  assert.equal(applicationsToCsv([record]).endsWith(',""'), true);
});

test("JSON export is versioned and contains every application", () => {
  const record = createApplicationRecord(draft(), "app-1");
  const parsed = JSON.parse(serializeApplications([record]));

  assert.equal(parsed.format, "resumint-applications");
  assert.equal(parsed.version, 1);
  assert.equal(parsed.count, 1);
  assert.equal(parsed.applications[0].id, "app-1");
});

test("JSON export round-trips through the importer", () => {
  const record = createApplicationRecord(
    draft({ stage: "interviewing", nextActionDate: "2026-02-01" }),
    "app-1"
  );
  const drafts = parseApplicationsImport(
    serializeApplications([record]),
    "ResuMint_Applications_2026-01-01.json"
  );

  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].company, "Acme");
  assert.equal(drafts[0].role, "Frontend Engineer");
  assert.equal(drafts[0].stage, "interviewing");
  assert.equal(drafts[0].nextActionDate, "2026-02-01");
  assert.equal("id" in drafts[0], false);
});

test("JSON import accepts an array and skips incomplete entries", () => {
  const drafts = parseApplicationsJson(
    JSON.stringify([
      { company: "Beta", role: "Designer", stage: "Applied" },
      { company: "Missing role" },
      null,
    ])
  );

  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].company, "Beta");
  assert.equal(drafts[0].stage, "applied");
});

test("CSV import handles BOM, quoted fields, and exported formula protection", () => {
  const original = createApplicationRecord(
    draft({
      company: "=HYPERLINK(\"https://bad\")",
      role: "Engineer, \"Platform\"",
      stage: "interviewing",
      notes: "line one\nline two",
    }),
    "app-1"
  );
  const csv = `\uFEFF${applicationsToCsv([original])}\r\n`;
  const drafts = parseApplicationsImport(csv, "applications.csv");

  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].company, '=HYPERLINK("https://bad")');
  assert.equal(drafts[0].role, 'Engineer, "Platform"');
  assert.equal(drafts[0].stage, "interviewing");
  assert.equal(drafts[0].notes, "line one\nline two");
  assert.equal(drafts[0].jobDescription, "Build accessible interfaces");
});

test("CSV import supports stage labels and skips rows without a company or role", () => {
  const drafts = parseApplicationsCsv(
    [
      "Company,Role,Stage,Next action date",
      "Gamma,Analyst,Interviewing,2026-03-04",
      ",No company,Applied,",
      "Delta,,Applied,",
    ].join("\n")
  );

  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].company, "Gamma");
  assert.equal(drafts[0].stage, "interviewing");
  assert.equal(drafts[0].nextActionDate, "2026-03-04");
});

test("import helpers reject empty, malformed, and unsupported files", () => {
  assert.throws(() => parseApplicationsImport("   ", "empty.json"), /empty/i);
  assert.throws(() => parseApplicationsImport("{bad", "bad.json"), /valid JSON/i);
  assert.throws(() => parseApplicationsJson('{"applications":[]}'), /No valid/i);
  assert.throws(() => parseApplicationsCsv("Name,Role\nAcme,Engineer"), /Company and Role/i);
  assert.throws(() => parseApplicationsCsv('Company,Role\n"Acme,Engineer'), /unclosed quote/i);
});

test("import duplicate keys ignore case and extra whitespace", () => {
  const first = draft({
    company: "  Acme  Corp ",
    role: " Frontend   Engineer ",
    jobUrl: "https://EXAMPLE.com/job",
    appliedAt: "2026-01-02",
  });
  const second = draft({
    company: "acme corp",
    role: "frontend engineer",
    jobUrl: "https://example.com/job",
    appliedAt: "2026-01-02",
  });

  assert.equal(applicationImportKey(first), applicationImportKey(second));
});

test("application snapshots survive creation, migration, and JSON round-trips", () => {
  const resume = structuredClone(EMPTY_RESUME);
  resume.personal.fullName = "Ada Lovelace";
  resume.summary.text = "Backend engineer building reliable APIs.";
  resume.skills = [{ id: "s1", label: "Node.js", category: "frameworks" }];

  const snapshot = createApplicationSnapshot({
    resume,
    resumeName: "Ada — Backend",
    jobDescription: "Build reliable Node.js APIs.",
    match: createApplicationMatchSnapshot({
      jobMatch: 82,
      readiness: 74,
      matchedKeywords: 12,
      totalKeywords: 20,
      criticalMatched: 4,
      criticalTotal: 5,
      roleTitle: "Backend Engineer",
    }),
    capturedAt: 1767225600000,
  });
  const record = createApplicationRecord(draft({ snapshot }), "app-snapshot", 123);
  assert.equal(record.snapshot.capturedAt, 1767225600000);
  assert.equal(record.snapshot.resume.personal.fullName, "Ada Lovelace");
  assert.equal(record.snapshot.match.jobMatch, 82);
  assert.equal(record.snapshot.match.criticalTotal, 5);

  resume.summary.text = "Changed after applying.";
  assert.equal(record.snapshot.resume.summary.text, "Backend engineer building reliable APIs.");

  const migrated = migrateApplicationStore({
    version: 1,
    applications: [JSON.parse(JSON.stringify(record))],
  });
  assert.equal(migrated.applications.length, 1);
  assert.equal(migrated.applications[0].snapshot.resumeName, "Ada — Backend");
  assert.equal(migrated.applications[0].snapshot.match.matchedKeywords, 12);

  const drafts = parseApplicationsImport(
    serializeApplications([record]),
    "ResuMint_Applications_2026-01-01.json"
  );
  assert.equal(drafts[0].snapshot.jobDescription, "Build reliable Node.js APIs.");
  assert.equal(drafts[0].snapshot.match.roleTitle, "Backend Engineer");
  assert.equal(drafts[0].snapshot.resume.skills[0].label, "Node.js");
});

test("malformed snapshots are dropped without discarding the application", () => {
  const invalid = normalizeApplicationSnapshot({
    version: 1,
    capturedAt: "not-a-date",
    resume: {},
    resumeName: "Broken",
    jobDescription: "",
  });
  assert.equal(invalid, null);

  const missingResume = normalizeApplicationSnapshot({
    version: 1,
    capturedAt: 123,
    resume: "not an object",
    resumeName: "Broken",
    jobDescription: "",
  });
  assert.equal(missingResume, null);

  const store = migrateApplicationStore({
    version: 1,
    applications: [
      {
        id: "keep-me",
        company: "Acme",
        role: "Engineer",
        snapshot: { version: 1, capturedAt: null, resume: {}, resumeName: "Bad" },
      },
    ],
  });
  assert.equal(store.applications.length, 1);
  assert.equal(store.applications[0].company, "Acme");
  assert.equal(store.applications[0].snapshot, undefined);

  const record = createApplicationRecord(
    draft({ snapshot: { version: 1, capturedAt: 0, resume: {}, resumeName: "Bad", jobDescription: "" } }),
    "app-invalid"
  );
  assert.equal(record.snapshot, undefined);
});
