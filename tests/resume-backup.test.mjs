import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  RESUME_BACKUP_FORMAT,
  RESUME_BACKUP_VERSION,
  createResumeBackup,
  parseResumeBackup,
  resumeBackupFilename,
  serializeResumeBackup,
} = await load("utils/resumeBackup.ts");
const { EMPTY_RESUME, normalizeResumeStore } = await load("constants/resume-defaults.ts");

function makeResume(overrides = {}) {
  return {
    ...EMPTY_RESUME,
    ...overrides,
    personal: { ...EMPTY_RESUME.personal, ...(overrides.personal ?? {}) },
    summary: { ...EMPTY_RESUME.summary, ...(overrides.summary ?? {}) },
    declaration: { ...EMPTY_RESUME.declaration, ...(overrides.declaration ?? {}) },
  };
}

function makeStore() {
  return {
    resumes: [
      {
        id: "first",
        name: "First Resume",
        data: makeResume({ personal: { fullName: "Ada Lovelace" } }),
        updatedAt: 1,
      },
      {
        id: "second",
        name: "Second Resume",
        data: makeResume({ personal: { fullName: "Grace Hopper" } }),
        updatedAt: 2,
      },
    ],
    activeId: "second",
  };
}

test("backup envelope includes format, version, count, and store", () => {
  const store = makeStore();
  const backup = createResumeBackup(store);

  assert.equal(backup.app, "ResuMint");
  assert.equal(backup.format, RESUME_BACKUP_FORMAT);
  assert.equal(backup.version, RESUME_BACKUP_VERSION);
  assert.equal(backup.resumeCount, 2);
  assert.equal(backup.store, store);
  assert.ok(!Number.isNaN(Date.parse(backup.exportedAt)));
});

test("serialized backup round-trips every resume and the active selection", () => {
  const store = makeStore();
  const restored = parseResumeBackup(serializeResumeBackup(store));

  assert.equal(restored.resumes.length, 2);
  assert.equal(restored.activeId, "second");
  assert.equal(restored.resumes[0].name, "First Resume");
  assert.equal(restored.resumes[0].data.personal.fullName, "Ada Lovelace");
  assert.equal(restored.resumes[1].data.personal.fullName, "Grace Hopper");
});

test("raw store JSON is accepted and repaired with current defaults", () => {
  const store = makeStore();
  delete store.resumes[0].data.declaration.showSignatureName;
  store.activeId = "missing";

  const restored = parseResumeBackup(JSON.stringify(store));

  assert.equal(restored.activeId, "first");
  assert.equal(restored.resumes[0].data.declaration.showSignatureName, false);
  assert.ok(restored.resumes[0].data.sectionOrder.includes("custom3"));
});

test("backup filename is dated and filesystem-safe", () => {
  const filename = resumeBackupFilename(new Date("2026-12-07T12:00:00.000Z"));

  assert.equal(filename, "ResuMint_Backup_2026-12-07.json");
});

test("invalid and incompatible backups are rejected with useful messages", () => {
  assert.throws(() => parseResumeBackup(""), /empty/i);
  assert.throws(() => parseResumeBackup("{"), /valid JSON/i);
  assert.throws(() => parseResumeBackup("[]"), /isn't a ResuMint backup/i);
  assert.throws(
    () => parseResumeBackup(JSON.stringify({ format: "other", version: 1, store: makeStore() })),
    /isn't a ResuMint backup/i
  );
  assert.throws(
    () =>
      parseResumeBackup(
        JSON.stringify({ format: RESUME_BACKUP_FORMAT, version: 99, store: makeStore() })
      ),
    /newer version/i
  );
  assert.throws(
    () => parseResumeBackup(JSON.stringify({ resumes: [], activeId: "" })),
    /valid resumes/i
  );
  assert.throws(
    () => parseResumeBackup(JSON.stringify({ resumes: [{ id: 42 }], activeId: "x" })),
    /valid resumes/i
  );
});

test("normalizeResumeStore rejects empty or malformed stores", () => {
  assert.equal(normalizeResumeStore(null), null);
  assert.equal(normalizeResumeStore({}), null);
  assert.equal(normalizeResumeStore({ resumes: [], activeId: "x" }), null);
  assert.equal(normalizeResumeStore({ resumes: [{}], activeId: "x" }), null);
});
