# landscape2 integration

The homepage runs [CNCF landscape2](https://github.com/cncf/landscape2), pinned to **v1.1.0** (Apache-2.0). Its upstream UI bundle is unmodified; Next.js supplies live datasets and local adapters handle layout and project details.

## Runtime data

The [OpenDigger Agentic AI taxonomy](https://github.com/X-lab2017/open-digger/tree/master/labeled_data/technology/agentic_ai) defines project membership and categories. The latest available completed-month project leaderboard supplies activity signals. Labels need a GitHub repository or organization; a missing monthly rank does not by itself exclude a project. Layer-level labels need an explicit technical placement; unclassified entries are omitted rather than shown in an Other projects bucket. If taxonomy loading fails, the live dataset reports an error rather than inventing categories.

`lib/server/opendigger-landscape.ts` resolves labels, metadata, affiliations and metrics. `lib/server/landscape2-live.ts` converts them to landscape2's `baseDS`, `statsDS` and on-demand JSON datasets. Equivalent labels with the same name and GitHub scope are deduplicated; the reviewed Ant Group mapping also resolves matching representative repositories.

The live map adds these curation layers:

| File | Purpose |
| --- | --- |
| [display-exclusions.json](display-exclusions.json) | Records project-specific display exclusions, such as archival or technical scope. Does not delete upstream labels. |
| [project-overrides.json](project-overrides.json) | Records sourced corrections, display replacements, representative repositories and temporary local project definitions. |
| [antgroup-projects.json](antgroup-projects.json) | Adds a reviewed Ant Group ecosystem selection and category mapping. Its footer is a display marker, not a governance claim. |

Foundation affiliations take precedence over company highlights and use featured tiles at the start of each category. Ordinary projects follow, then non-foundation Ant Group projects. Within each group, projects use descending OpenRank from the latest available month, with missing values last and names breaking ties. Ordinary tiles have a consistent size. Agent Infra is pink and Model Infra is purple. `layout.js` and `theme.css` adapt category widths and mobile layout.

Ant Group project labels are recognized by their canonical company identifier as well as the reviewed supplementary roster, so labels such as OpenSPG do not depend on a manually maintained highlight list. OpenInfra's organization membership is also resolved: Kata Containers uses the OpenInfra label, not an Ant Group footer.

### Project identity and scope

A label can describe one repository or an entire organization. Project-level activity follows that scope; the language and commit dates in the dialog refer to the linked representative repository's default branch.

Agent Substrate uses the upstream label `:companies/google/agent_substrate` and its whole-organization scope. The display replacement from Agent Sandbox points to that canonical label, keeping one Substrate tile even when both upstream labels are in the category. This is a map selection decision, not a claim that the two projects are aliases.

The former local `foundations/linux_foundation/cncf/agent_substrate` definition has been removed. Keeping it alongside the official organization label would create a second project with a different GitHub scope. When upstream accepts a supplemental project, retire its temporary definition and point any remaining display replacement at the canonical label. Do not copy metrics across scopes.

MCP uses the existing protocol organization label, not the single MCP Servers repository. Representative-repository overrides affect language and commit dates only.

### Loading and caching

The project dialog loads Profile, monthly metrics and repository information independently. Profile data already present in the homepage dataset is shown immediately. Browser session caching, server request coalescing and CDN caching reduce repeat requests; failed repository lookups offer a retry.

Visible tiles share one latest-commit request per primary subcategory, with two groups in flight per browser and four lookups in parallel per group. Complete groups are cached at the CDN for a day, partial groups for an hour. A failed group is never cached. When the representative repository's default branch has no commit within 365 days, the tile shows Inactive and the last commit date. A missing date stays unknown. This measures the linked representative repository only.

In production, the Next.js data cache shares the assembled OpenDigger inventory across instances with hourly revalidation. The deployment commit scopes this cache so curation changes take effect on deploy. Successful public shell and data responses have a five-minute CDN cache window with background revalidation. The shell and base data share one rendering per in-memory dataset. Development skips the shared inventory cache. Monthly detail metrics revalidate daily. Updates need no CSV refresh or website rebuild and can take time to appear.

The interactive grid loads OpenDigger artwork directly. Missing images use the same-origin logo route, which also serves the named fallbacks, standalone embeds and API clients. The upstream JavaScript and CSS bundles are unchanged.

## Shell build versus live inventory

The CLI generates the upstream HTML shell and static assets from `settings.json` and the CSV-based `getLandscapeProjects()` selector. Those embedded project datasets are replaced by the live adapter when Next.js serves the homepage. CLI build counts describe the static shell snapshot, not the current public map.

The archived explorer at `/landscape_archive` and dated reports retain their own datasets. Editing the research CSV does not add a project to the live homepage taxonomy.

From the repository root:

```sh
npm --prefix apps/landscape-web ci
npm run web:dev
```

The first run downloads the platform-specific CLI and verifies its SHA-256 checksum. Later runs reuse the binary in `.cache/landscape2/tools/`. To use an existing v1.1.0 binary, set `LANDSCAPE2_BIN` to its full path.

After changing shell inputs such as the CSV, settings or layout adapters, regenerate assets:

```sh
npm --prefix apps/landscape-web run landscape:build
```

Generated output lives in `public/landscape2/`; build intermediates live in `.cache/landscape2/`. Both are ignored by Git.

## Files and routing

- `settings.json` and `brand.svg`: shell branding, navigation and framework settings.
- `layout.js` and `theme.css`: local layout adapters, copied into the generated site.
- `public/landscape2-opendigger.js` and `.css`: live project-detail UI.
- `app/api/landscape-live/`: live shell, datasets, logos and detail routes.
- `next.config.ts`: maps the homepage and supported SPA paths to the live shell, serves generated assets and preserves Next.js report/presentation routes.
- `site-snapshot.json`: portable archive URL, source fingerprint and SHA-256 checksum.

Report and archive links use native page navigation so landscape2's client router does not intercept Next.js pages.

## Vercel builds

Vercel restores the portable static-site archive identified by `site-snapshot.json` rather than executing the native Linux CLI. It still fetches live project datasets at runtime. No compiled site bundle is committed to Git.

Before publishing changes to the shell's fingerprinted inputs, create a matching archive:

```sh
npm --prefix apps/landscape-web run landscape:snapshot
```

Upload the printed archive to the release named in the manifest, then include the updated `site-snapshot.json` with the source changes. A Vercel build fails if the input fingerprint or downloaded archive checksum differs. Consult `scripts/landscape2-snapshot.mjs` for the exact input list.

Test the portable restore path locally with:

```sh
npm --prefix apps/landscape-web run landscape:build -- --portable
```

Normal local development generates the shell directly. The build itself does not publish or deploy; review local changes before committing or pushing.
