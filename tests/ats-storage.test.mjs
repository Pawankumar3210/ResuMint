import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  normalizeAtsCheckpoint,
  normalizeAtsCheckpoints,
  normalizeAtsTargets,
} = await load("utils/ats/storage.ts");
const { buildAtsProgressComparison } = await load("utils/ats/progress.ts");
const { buildAtsReportText } = await load("utils/ats/report.ts");

function emptyAnalysis() {
  return {
    roleTitle: "",
    jdWordCount: 0,
    requirements: [],
    keywords: [],
    priority: {
      critical: { total: 0, matched: 0 },
      preferred: { total: 0, matched: 0 },
      standard: { total: 0, matched: 0 },
    },
    readiness: [],
    suggestions: [],
    actionPlan: [],
    scores: {
      jobMatch: 0,
      criticalCoverage: 0,
      readiness: 0,
      matchedKeywords: 0,
      totalKeywords: 0,
      criticalMatched: 0,
      criticalTotal: 0,
      strongEvidence: 0,
    },
  };
}

test("ATS targets ignore malformed entries and unsafe keys", () => {
  const loaded = JSON.parse(`{
    "__proto__": { "jobDescription": "prototype pollution" },
    "bad-type": { "jobDescription": 42 },
    "blank": { "jobDescription": "   " },
    "good": { "jobDescription": "  Build APIs  ", "savedAt": "yesterday" },
    "good-time": { "jobDescription": "Role", "savedAt": 123 }
  }`);

  const targets = normalizeAtsTargets(loaded);
  assert.deepEqual(Object.keys(targets).sort(), ["good", "good-time"]);
  assert.equal(targets.good.jobDescription, "Build APIs");
  assert.equal(targets.good.savedAt, 0);
  assert.equal(targets["good-time"].savedAt, 123);
  assert.equal({}.jobDescription, undefined);
});

test("ATS checkpoints drop invalid dates and repair invalid fields", () => {
  assert.equal(normalizeAtsCheckpoint(null), null);
  assert.equal(normalizeAtsCheckpoint({ createdAt: Number.NaN }), null);
  assert.equal(normalizeAtsCheckpoint({ createdAt: Infinity }), null);

  const normalized = normalizeAtsCheckpoint({
    id: "",
    createdAt: 123,
    jobFingerprint: 42,
    source: "other",
    jobMatch: Number.NaN,
    readiness: "high",
    criticalMatched: Infinity,
    criticalTotal: 4,
    matchedKeywords: 2,
    totalKeywords: 5,
    missingCritical: ["A", 42, null, "B"],
  });

  assert.ok(normalized);
  assert.equal(typeof normalized.id, "string");
  assert.equal(normalized.createdAt, 123);
  assert.equal(normalized.jobFingerprint, "");
  assert.equal(normalized.source, undefined);
  assert.equal(normalized.jobMatch, 0);
  assert.equal(normalized.readiness, 0);
  assert.equal(normalized.criticalMatched, 0);
  assert.equal(normalized.criticalTotal, 4);
  assert.deepEqual(normalized.missingCritical, ["A", "B"]);

  const map = normalizeAtsCheckpoints({
    good: { createdAt: 123, missingCritical: ["A"] },
    bad: { createdAt: "yesterday" },
  });
  assert.deepEqual(Object.keys(map), ["good"]);
});

test("ATS reports and progress comparisons tolerate unnormalized checkpoints", () => {
  const checkpoint = {
    id: "cp",
    createdAt: Number.NaN,
    jobFingerprint: "job",
    jobMatch: 0,
    readiness: 0,
    criticalMatched: 0,
    criticalTotal: 0,
    matchedKeywords: 0,
    totalKeywords: 0,
    missingCritical: null,
  };

  assert.doesNotThrow(() => buildAtsProgressComparison(checkpoint, emptyAnalysis()));
  assert.deepEqual(buildAtsProgressComparison(checkpoint, emptyAnalysis()), {
    fixed: [],
    remaining: [],
    newlyMissing: [],
  });

  const report = buildAtsReportText({
    analysis: emptyAnalysis(),
    resumeName: "My Resume",
    checkpoint,
    checkpointMatchesJob: true,
  });
  assert.match(report, /Saved: Unknown date/);
  assert.match(report, /Missing must-haves: 0 -> 0/);
});
