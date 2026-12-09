import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { createJiti } from "jiti";

const root = process.cwd();
const jiti = createJiti(import.meta.url, { alias: { "@": root } });
const load = (file) => jiti.import(path.join(root, file));

const { getPageLimit, exceedsPageLimit } = await load("utils/pdfPageCount.ts");
const { generateLatexResume } = await load("utils/latexExport.ts");
const { EMPTY_RESUME } = await load("constants/resume-defaults.ts");

test("page limits match the one-page and two-page targets", () => {
  assert.equal(getPageLimit("one"), 1);
  assert.equal(getPageLimit("two"), 2);
  assert.equal(exceedsPageLimit(1, "one"), false);
  assert.equal(exceedsPageLimit(2, "one"), true);
  assert.equal(exceedsPageLimit(2, "two"), false);
  assert.equal(exceedsPageLimit(3, "two"), true);
});

test("LaTeX export uses A4 and page-sensitive margins", () => {
  const onePage = generateLatexResume(EMPTY_RESUME, "one");
  const twoPage = generateLatexResume(EMPTY_RESUME, "two");

  assert.match(onePage, /\\documentclass\[a4paper,10pt\]\{article\}/);
  assert.match(onePage, /top=0\.42in,bottom=0\.42in,left=0\.5in,right=0\.5in/);
  assert.match(twoPage, /\\documentclass\[a4paper,11pt\]\{article\}/);
  assert.match(twoPage, /top=0\.56in,bottom=0\.56in,left=0\.58in,right=0\.58in/);
});
