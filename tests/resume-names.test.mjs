import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const { buildUniqueResumeName } = await jiti.import(path.join(root, "utils/resumeNames.ts"));

test("unique resume names preserve an unused name", () => {
  assert.equal(buildUniqueResumeName(["My Resume"], "Shared Person"), "Shared Person");
});

test("duplicate shared resumes receive a stable numeric suffix", () => {
  assert.equal(
    buildUniqueResumeName(["Shared Person", "Shared Person (2)"], "Shared Person"),
    "Shared Person (3)"
  );
});

test("blank desired names fall back and names are matched case-insensitively", () => {
  assert.equal(buildUniqueResumeName([], "   "), "Untitled Resume");
  assert.equal(buildUniqueResumeName(["shared person"], "Shared Person"), "Shared Person (2)");
});
