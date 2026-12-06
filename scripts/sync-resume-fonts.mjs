// Keeps public/fonts/* byte-identical to the installed font packages.
// Runs automatically via the "postinstall" npm script -- both the
// on-screen resume preview (CSS @font-face) and the PDF export
// (react-pdf Font.register) load these from static /public paths, so
// they must always match whatever font packages are installed.
//
// EB Garamond uses WOFF (not WOFF2) deliberately: react-pdf's font
// subsetter is unreliable with WOFF2. Computer Modern ships TTF for
// PDF and WOFF2 for the browser.
import { copyFileSync, existsSync, mkdirSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nodeModules = path.join(__dirname, "..", "node_modules");
const destDir = path.join(__dirname, "..", "public", "fonts");

mkdirSync(destDir, { recursive: true });

const garamondDir = path.join(nodeModules, "@fontsource", "eb-garamond", "files");
const garamondFiles = [
  ["eb-garamond-latin-400-normal.woff", "EBGaramond-Regular.woff"],
  ["eb-garamond-latin-500-normal.woff", "EBGaramond-Medium.woff"],
  ["eb-garamond-latin-600-normal.woff", "EBGaramond-SemiBold.woff"],
  ["eb-garamond-latin-700-normal.woff", "EBGaramond-Bold.woff"],
  ["eb-garamond-latin-400-italic.woff", "EBGaramond-Italic.woff"],
  ["eb-garamond-latin-700-italic.woff", "EBGaramond-BoldItalic.woff"],
];

if (!existsSync(garamondDir)) {
  // EB Garamond is vendored in public/fonts; only refresh it when the
  // optional @fontsource package happens to be installed.
} else {
  for (const [from, to] of garamondFiles) {
    copyFileSync(path.join(garamondDir, from), path.join(destDir, to));
  }
  console.log(`[sync-resume-fonts] Copied ${garamondFiles.length} EB Garamond files to public/fonts/`);
}

const cmDir = path.join(nodeModules, "computer-modern", "fonts");
const cmFiles = [
  ["cmu-serif-500-roman.ttf", "CMUSerif-Regular.ttf"],
  ["cmu-serif-700-roman.ttf", "CMUSerif-Bold.ttf"],
  ["cmu-serif-500-italic.ttf", "CMUSerif-Italic.ttf"],
  ["cmu-serif-700-italic.ttf", "CMUSerif-BoldItalic.ttf"],
  ["cmu-serif-500-roman.woff2", "CMUSerif-Regular.woff2"],
  ["cmu-serif-700-roman.woff2", "CMUSerif-Bold.woff2"],
  ["cmu-serif-500-italic.woff2", "CMUSerif-Italic.woff2"],
  ["cmu-serif-700-italic.woff2", "CMUSerif-BoldItalic.woff2"],
];

if (!existsSync(cmDir)) {
  console.warn("[sync-resume-fonts] computer-modern not found -- skipping (is it installed?)");
} else {
  for (const [from, to] of cmFiles) {
    copyFileSync(path.join(cmDir, from), path.join(destDir, to));
  }
  copyFileSync(
    path.join(nodeModules, "computer-modern", "OFL.txt"),
    path.join(destDir, "CMUSerif-OFL.txt")
  );
  console.log(`[sync-resume-fonts] Copied ${cmFiles.length} Computer Modern files to public/fonts/`);
}
