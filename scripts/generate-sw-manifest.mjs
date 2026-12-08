import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const staticDir = path.join(root, ".next", "static");
const publicDir = path.join(root, "public");
const outputFile = path.join(publicDir, "sw-assets.json");

const INCLUDED_EXTENSIONS = new Set([
  ".js",
  ".mjs",
  ".css",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
  ".svg",
  ".ico",
]);

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFiles(absolute)));
    } else if (entry.isFile() && INCLUDED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(absolute);
    }
  }

  return files;
}

async function main() {
  try {
    await stat(staticDir);
  } catch {
    console.warn("[generate-sw-manifest] .next/static not found -- skipping");
    return;
  }

  const files = await listFiles(staticDir);
  const urls = files
    .map((file) => `/_next/static/${path.relative(staticDir, file).split(path.sep).join("/")}`)
    .sort();

  await mkdir(publicDir, { recursive: true });
  await writeFile(outputFile, `${JSON.stringify(urls, null, 2)}\n`);
  console.log(`[generate-sw-manifest] Wrote ${urls.length} build assets to public/sw-assets.json`);
}

main().catch((error) => {
  console.error("[generate-sw-manifest] Failed:", error);
  process.exitCode = 1;
});
