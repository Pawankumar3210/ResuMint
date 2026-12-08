import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const {
  MAX_IMPORT_FILE_BYTES,
  MAX_IMPORT_PDF_PAGES,
  MAX_IMPORT_TEXT_CHARACTERS,
  ResumeImportError,
  assertImportFileSize,
  assertPdfPageLimit,
  assertTextLength,
  getImportErrorMessage,
} = await load("utils/importLimits.ts");

test("import file size limit accepts the boundary and rejects larger files", () => {
  assert.doesNotThrow(() => assertImportFileSize({ size: MAX_IMPORT_FILE_BYTES }));
  assert.throws(
    () => assertImportFileSize({ size: MAX_IMPORT_FILE_BYTES + 1 }),
    (error) => error instanceof ResumeImportError && /larger than 10 MB/.test(error.message)
  );
});

test("PDF page limit accepts the boundary and reports the actual page count", () => {
  assert.doesNotThrow(() => assertPdfPageLimit(MAX_IMPORT_PDF_PAGES));
  assert.throws(
    () => assertPdfPageLimit(MAX_IMPORT_PDF_PAGES + 3),
    (error) =>
      error instanceof ResumeImportError &&
      error.message.includes(`${MAX_IMPORT_PDF_PAGES + 3} pages`) &&
      error.message.includes(`${MAX_IMPORT_PDF_PAGES} pages or fewer`)
  );
});

test("extracted text limit rejects unusually large resumes", () => {
  assert.doesNotThrow(() => assertTextLength(MAX_IMPORT_TEXT_CHARACTERS));
  assert.throws(
    () => assertTextLength(MAX_IMPORT_TEXT_CHARACTERS + 1),
    (error) => error instanceof ResumeImportError && /too much text/.test(error.message)
  );
});

test("import error messages stay friendly and specific", () => {
  assert.match(getImportErrorMessage(new ResumeImportError("Specific")), /Specific/);
  assert.match(getImportErrorMessage(new Error("Unsupported file type")), /PDF, DOCX, or JSON/);
  assert.match(getImportErrorMessage(new Error("random failure")), /Unable to import/);
});
