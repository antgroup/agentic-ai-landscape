import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { spawnSync } from "node:child_process";
import vm from "node:vm";
import ts from "typescript";
import { createSiteSnapshot, restoreSiteSnapshot } from "./landscape2-snapshot.mjs";

// Use the same selector, taxonomy, ordering and display names as the archive.
// Only build intermediates are written; the CSV remains the source of truth.
const appDir = path.resolve(import.meta.dirname, "..");
const workDir = path.join(appDir, ".cache/landscape2");
const outputDir = path.join(appDir, "public/landscape2");
const version = "1.1.0";

if ((process.env.VERCEL || process.argv.includes("--portable")) && !process.argv.includes("--snapshot")) {
  await restoreSiteSnapshot(outputDir);
  process.exit(0);
}

function loadTypeScript(relativePath) {
  const filename = path.join(appDir, relativePath);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const compiled = { exports: {} };
  vm.runInNewContext(outputText, {
    module: compiled,
    exports: compiled.exports,
    require: createRequire(filename),
    process: { ...process, cwd: () => appDir },
  }, { filename });
  return compiled.exports;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`);
}

async function getBinary() {
  if (process.env.LANDSCAPE2_BIN) return process.env.LANDSCAPE2_BIN;
  const targets = {
    "darwin-arm64": "aarch64-apple-darwin",
    "darwin-x64": "x86_64-apple-darwin",
    "linux-x64": "x86_64-unknown-linux-gnu",
  };
  const target = targets[`${process.platform}-${process.arch}`];
  if (!target) throw new Error("Set LANDSCAPE2_BIN to a landscape2 1.1.0 executable on this platform.");
  const name = `landscape2-${target}`;
  const toolDir = path.join(workDir, `tools/v${version}`);
  const binary = path.join(toolDir, name, "landscape2");
  if (existsSync(binary)) return binary;
  await mkdir(toolDir, { recursive: true });
  const archive = path.join(toolDir, `${name}.tar.xz`);
  const base = `https://github.com/cncf/landscape2/releases/download/v${version}/${name}.tar.xz`;
  run("curl", ["--fail", "--location", "--retry", "3", base, "--output", archive]);
  run("curl", ["--fail", "--location", "--retry", "3", `${base}.sha256`, "--output", `${archive}.sha256`]);
  const expected = (await readFile(`${archive}.sha256`, "utf8")).trim().split(/\s+/)[0];
  const actual = createHash("sha256").update(await readFile(archive)).digest("hex");
  if (expected !== actual) throw new Error("landscape2 release checksum mismatch");
  run("tar", ["-xJf", archive, "-C", toolDir]);
  return binary;
}

const { getLandscapeProjects } = loadTypeScript("lib/landscape-data.ts");
const { PROJECT_LOGO_FILES } = loadTypeScript("lib/project-logo-manifest.ts");
const projects = getLandscapeProjects();
if (!projects.length) throw new Error("No selected landscape projects found");
const stages = {
  application: "Agent Application",
  framework: "Agent Framework",
  runtime: "Agent Runtime Infra",
  model: "Model Infrastructure",
};
const categories = [];
const logosDir = path.join(workDir, "logos");
await mkdir(logosDir, { recursive: true });
const artworkDir = path.join(workDir, "artwork");
await mkdir(artworkDir, { recursive: true });
await mkdir(path.join(workDir, "cache/landscape"), { recursive: true });
const missingLogos = [];

for (const p of projects) {
  let category = categories.find((c) => c.name === stages[p.stage]);
  if (!category) {
    category = { name: stages[p.stage], subcategories: [] };
    categories.push(category);
  }
  let subcategory = category.subcategories.find((s) => s.name === p.zone);
  if (!subcategory) {
    subcategory = { name: p.zone, items: [] };
    category.subcategories.push(subcategory);
  }
  const cachedLogo = PROJECT_LOGO_FILES[p.owner.toLowerCase()];
  let logo = cachedLogo ?? `${p.owner.toLowerCase()}.svg`;
  if (cachedLogo) {
    await copyFile(path.join(appDir, "public/project-logos", cachedLogo), path.join(logosDir, logo));
  } else {
    const artwork = path.join(artworkDir, `${p.owner.toLowerCase()}.png`);
    if (!existsSync(artwork)) {
      spawnSync("curl", ["--fail", "--location", "--silent", "--show-error", "--max-time", "20",
        `https://github.com/${encodeURIComponent(p.owner)}.png?size=200`, "--output", artwork], { stdio: "inherit" });
    }
    if (existsSync(artwork)) {
      logo = `${p.owner.toLowerCase()}.png`;
      await copyFile(artwork, path.join(logosDir, logo));
    } else {
      // Missing artwork is explicit, never replaced with an unrelated brand.
      const initials = p.owner.slice(0, 2).toUpperCase().replace(/[^A-Z0-9]/g, "");
      await writeFile(path.join(logosDir, logo), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="15" fill="#f3eefb"/><text x="50" y="62" text-anchor="middle" font-family="Arial" font-size="38" fill="#7050e8">${initials}</text></svg>`);
      missingLogos.push(p.repo);
    }
  }
  const url = `https://github.com/${p.repo}`;
  subcategory.items.push({
    name: p.name,
    homepage_url: url,
    repo_url: url,
    project: "open-source",
    description: p.description,
    logo,
    ...(p.license !== "—" && p.license !== "NOASSERTION" ? { license: p.license } : {}),
    extra: {
      summary_tags: [...p.topics, ...p.trendSignals].join(", "),
      annotations: {
        repository: p.repo,
        layer: p.categories[0],
        language: p.language,
        openrank: String(p.openrank ?? ""),
        participants: String(p.participants ?? ""),
        stars: String(p.stars),
        forks: String(p.forks),
        open_issues: String(p.openIssues),
        trend_signals: p.trendSignals.join(","),
        trend_signal_reason: p.trendSignalReason,
        selection_reason: p.selectionReason,
        selection_caveat: p.selectionCaveat,
        created_at: p.createdAt,
        pushed_at: p.pushedAt,
        metrics_source: "Existing repository CSV snapshot; not refreshed during migration",
      },
    },
  });
}

await writeFile(path.join(workDir, "data.json"), JSON.stringify({ categories }, null, 2));
// The upstream details UI requires first/latest commit history for GitHub
// metrics. The existing CSV cannot supply it, so keep its snapshot metrics in
// annotations instead of constructing an incomplete or invented history.
await writeFile(path.join(workDir, "cache/landscape/github.json"), "{}");
const settings = JSON.parse(await readFile(path.join(appDir, "landscape2/settings.json"), "utf8"));
// Do not set the upstream category override: it forces one full-width row
// per subcategory, even where only a few projects are present.
await writeFile(path.join(workDir, "settings.json"), JSON.stringify(settings, null, 2));

const binary = await getBinary();
const result = spawnSync(binary, ["--version"], { encoding: "utf8" });
if (result.status !== 0 || result.stdout.trim() !== `landscape2 ${version}`) {
  throw new Error(`Expected landscape2 ${version}: ${result.error?.message ?? result.stderr ?? result.stdout}`);
}
run(binary, [
  "build", "--data-file", path.join(workDir, "data.json"),
  "--settings-file", path.join(workDir, "settings.json"),
  "--logos-path", logosDir, "--cache-dir", path.join(workDir, "cache"),
  "--output-dir", outputDir,
], {
  cwd: path.join(appDir, "landscape2"),
  // This migration is deliberately offline: ignore ambient API credentials.
  env: { ...process.env, GITHUB_TOKENS: "", CRUNCHBASE_API_KEY: "" },
});
const upstreamLicense = path.join(path.dirname(binary), "LICENSE");
if (existsSync(upstreamLicense)) await copyFile(upstreamLicense, path.join(outputDir, "LICENSE"));
// Unknown repository-history totals must not appear as zero in the stats UI.
// The project's actual category distribution remains available.
const statsPath = path.join(outputDir, "data/stats.json");
const stats = JSON.parse(await readFile(statsPath, "utf8"));
delete stats.repositories;
await writeFile(statsPath, JSON.stringify(stats));
const indexPath = path.join(outputDir, "index.html");
const html = await readFile(indexPath, "utf8");
const statsAssignment = /window\.statsDS\s*=\s*[^\n]+/;
if (!statsAssignment.test(html)) throw new Error("Upstream stats template changed; review snapshot compatibility");
const baseAssignment = /window\.baseDS\s*=\s*(\{[^\n]+\});/;
const baseMatch = html.match(baseAssignment);
if (!baseMatch) throw new Error("Upstream base template changed; review route integration");
const baseData = JSON.parse(baseMatch[1]);
// Solid's router must not capture links to pages owned by Next.js. The
// generator escapes raw HTML in Markdown, so add native navigation to the
// rendered anchor data rather than changing the upstream application bundle.
baseData.header.motd = baseData.header.motd.replace(
  /<a href="(\/(?:landscape_archive|presentations\/[^"\s]+))">/g,
  '<a href="$1" target="_top">',
);
await writeFile(indexPath, html
  .replace(statsAssignment, `window.statsDS = ${JSON.stringify(stats)};`)
  .replace(baseAssignment, () => `window.baseDS = ${JSON.stringify(baseData)};`)
  .replace('</head>', '<link rel="stylesheet" href="/landscape2/theme.css?v=2"><script src="/landscape2/layout.js?v=2" defer></script></head>'));
await copyFile(path.join(appDir, "landscape2/theme.css"), path.join(outputDir, "theme.css"));
await copyFile(path.join(appDir, "landscape2/layout.js"), path.join(outputDir, "layout.js"));
await writeFile(path.join(workDir, "migration.json"), JSON.stringify({
  landscape2: version,
  projects: projects.length,
  categories: categories.map((c) => ({ name: c.name, subcategories: c.subcategories.map((s) => ({ name: s.name, projects: s.items.length })) })),
  repositories: projects.map((p) => p.repo),
  missingLogos,
}, null, 2));
console.log(`landscape2 ${version}: ${projects.length} projects, ${categories.length} categories, ${categories.reduce((n, c) => n + c.subcategories.length, 0)} subcategories.`);
if (missingLogos.length) console.warn(`Initials used for ${missingLogos.length} uncached logos: ${missingLogos.join(", ")}`);
if (process.argv.includes("--snapshot")) await createSiteSnapshot(outputDir);
