import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const { decodeResumeFromHash, encodeResumeToHash } = await load(
  "utils/shareResume.ts"
);
const { EMPTY_RESUME } = await load("constants/resume-defaults.ts");

test("share links round-trip a resume through the URL hash", () => {
  const encoded = encodeResumeToHash({
    ...EMPTY_RESUME,
    personal: { ...EMPTY_RESUME.personal, fullName: "Aarav Mehta" },
  });

  const decoded = decodeResumeFromHash(encoded);
  assert.ok(decoded);
  assert.equal(decoded.personal.fullName, "Aarav Mehta");
});

test("share decoding rejects malformed, non-resume, and oversized payloads", () => {
  assert.equal(decodeResumeFromHash(""), null);
  assert.equal(decodeResumeFromHash("not-a-share-link"), null);
  assert.equal(decodeResumeFromHash(`data=${"a".repeat(2_000_001)}`), null);

  const arrayPayload = encodeResumeToHash([{ personal: {} }]);
  assert.equal(decodeResumeFromHash(arrayPayload), null);
});
