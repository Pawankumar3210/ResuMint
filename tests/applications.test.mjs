import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  applicationStats,
  applicationsToCsv,
  createApplicationRecord,
  migrateApplicationStore,
  serializeApplications,
} = await load("utils/applications.ts");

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

test("JSON export is versioned and contains every application", () => {
  const record = createApplicationRecord(draft(), "app-1");
  const parsed = JSON.parse(serializeApplications([record]));

  assert.equal(parsed.format, "resumint-applications");
  assert.equal(parsed.version, 1);
  assert.equal(parsed.count, 1);
  assert.equal(parsed.applications[0].id, "app-1");
});
