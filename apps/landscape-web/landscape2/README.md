# Agentic AI Landscape with landscape2

The new homepage uses the actual [CNCF landscape2](https://github.com/cncf/landscape2)
static application, pinned to **v1.1.0** (Apache-2.0). The Next.js report,
presentation and project-insights routes remain in the same application. The
previous homepage is available at `/landscape_archive` with its original
explorer, rankings and community section.

## Development

From the repository root:

```sh
npm run web:dev
```

The development and production build commands first generate the landscape.
The first run downloads the platform-specific landscape2 release into the
ignored `.cache/landscape2/tools/` directory and checks its SHA-256 against the
upstream release checksum. Later runs reuse that binary. To use an existing
v1.1.0 binary, set `LANDSCAPE2_BIN` to its full path.

After changing the project CSV or settings while the dev server is running:

```sh
npm --prefix apps/landscape-web run landscape:build
```

## Data mapping

`scripts/build-landscape2.mjs` calls the existing `getLandscapeProjects()`
selector, so the new and archived explorers share project inclusion rules,
display names, category ordering and taxonomy. It does not maintain a separate
editable project list. For this migration the selector returns 145 projects in
25 subcategories.

| Existing layer | landscape2 group | landscape2 categories |
| --- | --- | --- |
| Agent Infra | Agent Infra | Agent Application, Agent Framework, Agent Runtime Infra |
| Model Infra | Model Infra | Model Infrastructure |

The default `Agent & Model Infra` group shows both layers together, with Agent
Infra above Model Infra. The narrower group filters remain available. A small
local layout adapter (`layout.js` and `theme.css`) assigns pink to Agent Infra
and purple to Model Infra, and packs subcategories into balanced rows with
widths informed by project counts. It preserves the original category names,
project membership and upstream card/detail interactions. Native category
overrides are deliberately omitted because they force one full-width row per
subcategory. On phones the upstream stacked layout remains, using the same
semantic colors.

Each existing zone becomes a subcategory without renaming. All entries have
the neutral `open-source` project type; this does not assign CNCF maturity or
foundation membership. NEW/RISING signals and topics are carried as summary
tags. OpenRank, snapshot provenance, selection reasoning and other source
fields are retained in the API item's annotations. The old OpenRank-weighted
layout and live project-insights UI remain accessible in the archive.

No GitHub metrics or Crunchbase records are refreshed, even when API
credentials are present in the environment. Snapshot metrics are preserved in
API annotations and in the archive. The native GitHub metrics panel is left
unpopulated pending the data-refresh design: it requires first/latest commit
records which the existing CSV cannot supply. Partial cache records were
tested and cause the upstream detail renderer to fail, so the adapter does
not invent commit dates, release history, weekly activity or language bytes.
After generation the adapter removes the optional repository totals from
`data/stats.json` and its embedded `window.statsDS` copy, so unavailable Stars,
contributor and source-code totals are not presented as zero. The upstream
JavaScript and CSS are not modified.
The generated header's report/archive links use native page navigation
(`target="_top"`), so landscape2's client router does not intercept Next.js
pages. This is applied to the embedded base dataset after Markdown rendering.

Logos use the existing local artwork. For uncached organizations, their public
GitHub avatar is downloaded once and cached; if unavailable, initials are used
and reported in the build output.

## Files and routing

- `settings.json`: branding, groups, palette and report/archive navigation.
- `brand.svg`: landscape header artwork.
- `.cache/landscape2/`: generated data/settings, CLI, cached logos, metric cache
  and `migration.json` for checking source-to-output coverage. Not committed.
- `public/landscape2/`: upstream-generated static site. Not committed; rebuilt
  by `prebuild` on the hosting provider.
- `next.config.ts`: serves the generated HTML at `/` and maps its assets and
  supported SPA paths, while retaining existing Next.js routes. Existing
  report fonts and embed pages take precedence over upstream fallback routes.

The build itself does not publish or deploy. Review changes locally before
committing or pushing to the production branch.

## Vercel builds

The upstream Linux CLI passed Ubuntu CI but did not start in the Vercel build
environment. Vercel therefore restores the portable static-site archive
published as an asset of GitHub Release `v2026.12.01` instead of executing the
native CLI. The generated site is identical to the locally reviewed output.
No compiled site bundle is committed to Git.

Before deploying changes to the CSV, taxonomy, logos, settings or layout:

```sh
npm --prefix apps/landscape-web run landscape:snapshot
```

Upload the printed `.tar.gz` path to the release, then commit the updated
`landscape2/site-snapshot.json` along with the source changes. The manifest
contains the archive URL, SHA-256 checksum and a fingerprint of the source
inputs. A Vercel build fails if the inputs or downloaded archive differ, so
stale site content cannot be deployed silently. `--portable` on the generator
can be used to test this exact restore path locally. Normal local development
and Ubuntu CI continue to generate directly with landscape2.
