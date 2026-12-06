import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const appDir = path.resolve(import.meta.dirname, "..");
const manifestPath = path.join(appDir, "landscape2/site-snapshot.json");

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`);
}

export async function inputFingerprint() {
  const files = [
    "../../data/agentic-ai-projects.csv",
    "lib/landscape-data.ts", "lib/landscape-types.ts", "lib/project-logo-manifest.ts",
    "scripts/build-landscape2.mjs", "scripts/landscape2-snapshot.mjs",
    "landscape2/settings.json", "landscape2/brand.svg",
    "landscape2/layout.js", "landscape2/theme.css",
    ...(await readdir(path.join(appDir, "public/project-logos")))
      .filter((name) => /\.(png|jpg|jpeg|svg|webp|gif)$/i.test(name))
      .map((name) => `public/project-logos/${name}`),
  ].sort();
  const hash = createHash("sha256");
  for (const file of files) {
    const contents = await readFile(path.resolve(appDir, file));
    hash.update(`${file}\0${contents.length}\0`).update(contents);
  }
  return hash.digest("hex");
}

export async function createSiteSnapshot(outputDir) {
  const inputsSha256 = await inputFingerprint();
  const releaseDir = path.join(appDir, ".cache/landscape2/releases");
  await mkdir(releaseDir, { recursive: true });
  const pendingArchive = path.join(releaseDir, `landscape2-site-${process.pid}.tmp.tar.gz`);
  run("tar", ["-czf", pendingArchive, "-C", outputDir, "."]);
  const sha256 = createHash("sha256").update(await readFile(pendingArchive)).digest("hex");
  const filename = `landscape2-site-${inputsSha256.slice(0, 16)}-${sha256.slice(0, 16)}.tar.gz`;
  const archive = path.join(releaseDir, filename);
  await rename(pendingArchive, archive);
  await writeFile(manifestPath, `${JSON.stringify({
    landscape2: "1.1.0", inputsSha256, sha256,
    url: `https://github.com/antgroup/agentic-ai-landscape/releases/download/v2026.12.01/${filename}`,
  }, null, 2)}\n`);
  console.log(`Upload this verified portable site archive to GitHub Release v2026.12.01: ${archive}`);
}

export async function restoreSiteSnapshot(outputDir) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  if (manifest.inputsSha256 !== await inputFingerprint()) {
    throw new Error("Landscape sources changed. Run npm run landscape:snapshot on a supported machine and upload the new archive before deploying.");
  }
  const archive = path.join(appDir, ".cache/landscape2/portable-site.tar.gz");
  await mkdir(path.dirname(archive), { recursive: true });
  run("curl", ["--fail", "--location", "--retry", "3", "--max-time", "120", manifest.url, "--output", archive]);
  const actual = createHash("sha256").update(await readFile(archive)).digest("hex");
  if (actual !== manifest.sha256) throw new Error("Portable landscape site checksum mismatch");
  // outputDir is exclusively the ignored, generated public/landscape2 tree.
  if (outputDir !== path.join(appDir, "public/landscape2")) throw new Error("Unexpected static site output path");
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });
  run("tar", ["-xzf", archive, "-C", outputDir]);
  console.log(`Restored verified landscape2 ${manifest.landscape2} static site for Vercel (no native CLI required).`);
}
