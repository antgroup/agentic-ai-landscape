# Agentic AI Landscape with landscape2

The homepage runs the original [CNCF landscape2](https://github.com/cncf/landscape2)
application, pinned to **v1.1.0** (Apache-2.0). Its upstream UI bundle is unmodified.
Next.js supplies landscape2's `baseDS`, `statsDS`, and on-demand JSON datasets
from the [upstream OpenDigger Agentic AI label](https://github.com/X-lab2017/open-digger/tree/master/labeled_data/technology/agentic_ai)
and its [latest project leaderboard](https://selfoss.open-digger.cn/open_leaderboard/meta.json).
The taxonomy defines the inventory, including projects without a monthly rank.
Only labels with a GitHub repository or organization are eligible; the map
shows project labels, not every repository in a declared organization.
Equivalent labels with the same name and GitHub scope are counted once.
[Display exclusions](display-exclusions.json) apply only to the live map and
record project-specific judgments about archival, sustained low activity or
technical scope. Monthly rank alone never removes a project, and upstream
labels remain unchanged. The leaderboard is the fallback inventory if the
taxonomy is temporarily unavailable.
Verified foundation affiliations use landscape2's featured tiles within each category.
The [Ant Group project list](antgroup-projects.json) adds a reviewed ecosystem
mapping on top of the live taxonomy. Its `antgroup` footer is a display marker,
not a governance or ownership claim. These projects stay at the end of their
categories and use the same logo size as ordinary projects.
The native item dialog shows six calendar months of OpenRank and the latest
leaderboard participant count. Language and commit dates use the representative
GitHub repository linked in the dialog, with dates from its default branch.
If an OpenDigger logo is unavailable, the image endpoint uses the GitHub avatar
of the first repository owner or organization listed in the project's metadata.
Metrics are revalidated hourly and taxonomy every six hours. A new OpenDigger
publication needs no CSV refresh or website rebuild.

The CLI still generates the upstream HTML shell and assets. Its embedded
project snapshot is replaced at runtime on public landscape2 routes. The
earlier explorer is at `/landscape_archive`; historical reports and presentations
retain their own data. The instructions below describe the shell build and its
static snapshot, not the live project's data sources.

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

### Local taxonomy corrections awaiting upstream sync

`project-overrides.json` records source-backed display corrections. It does
not edit the OpenDigger repository. As checked on 2026-12-06:

- The upstream interoperability category still references `mcp_servers`.
  This site selects the existing `modelcontextprotocol` label instead;
  OpenDigger already associates that label with AAIF.
- The upstream sandbox category still references `agent_sandbox` and has no
  `agent_substrate` project label. This site replaces that display entry with
  Agent Substrate using CNCF and the project's official repository. The local
  identifier is not published as an OpenDigger label or linked to OpenShare.
  Its metrics are fetched from `github/agent-substrate/substrate`, never copied
  from `kubernetes-sigs/agent-sandbox`. The projects are not aliases.

Remove these corrections when the upstream taxonomy expresses the intended
project selection; do not carry historical metrics across different projects.
