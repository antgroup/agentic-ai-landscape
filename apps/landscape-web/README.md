# Agentic AI Landscape web app

The Next.js application behind [insights.inclusion-ai.org](https://insights.inclusion-ai.org/). The homepage runs CNCF landscape2 with live OpenDigger data. The earlier CSV-based explorer is preserved at [`/landscape_archive`](https://insights.inclusion-ai.org/landscape_archive); reports and presentations use their existing Next.js routes.

## Local development

From the repository root, with Node.js 22:

```bash
npm --prefix apps/landscape-web ci
npm run web:dev
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). This command uses Webpack polling. Its pre-development step builds the pinned landscape2 shell and assets; the first run downloads and verifies the CLI binary.

For repository language and commit-date queries, put `GITHUB_TOKEN` in this application's ignored `.env.local`. The local repository lookup also supports the monorepo root's `.env` in development. Production must supply the token through server-side environment configuration. Never use a `NEXT_PUBLIC_` prefix for credentials.

The live homepage does not need private ClickHouse access.

## Live homepage data

```text
Browser → Next.js landscape-live routes → OpenDigger public data / GitHub API
```

- `lib/server/opendigger-landscape.ts` resolves the taxonomy, project leaderboard and affiliations.
- `lib/server/landscape2-live.ts` adapts that data to landscape2's base, full and statistics datasets.
- `app/api/landscape-live/` serves the shell, data, logos and project-detail sections.
- `public/landscape2-opendigger.js` renders the project dialog. Profile, monthly metrics and representative-repository information load independently and use caches.
- `landscape2/` contains framework settings, local layout adapters and reviewed curation configuration.

Project metrics can describe a whole GitHub organization. Repository language and commit dates describe the linked representative repository. Failed lookups must remain distinguishable from zero activity or absent data.

See the [landscape2 integration guide](landscape2/README.md) for label corrections, deduplication and portable builds.

## Archived explorer and research data

The archived explorer reads `../../data/agentic-ai-projects.csv`. It does not determine the live homepage's inventory.

Its additional project insights use `GET /api/projects/[owner]/[repo]/insights`, including monthly activity, contributor rankings and public contributor profiles. In production this route calls the separate [Insights API service](services/insights-api/README.md):

```text
Browser → Next.js insights route → HTTPS Insights API → private ClickHouse
```

Only that production service needs ClickHouse credentials. The Next.js proxy requires these server-side variables when enabling archive insights:

```text
INSIGHTS_API_URL=https://insights-api.example.com
INSIGHTS_API_TOKEN=your_server_side_token
```

The token must contain at least 32 characters. Do not put ClickHouse credentials in Vercel.

Local archive insights can query ClickHouse directly using `CLICKHOUSE_HOST`, `CLICKHOUSE_USER` and `CLICKHOUSE_PASSWORD`. A full HTTPS `CLICKHOUSE_URL` is preferred; `CLICKHOUSE_PROTOCOL` and `CLICKHOUSE_PORT` are optional. See the service guide for authentication, network requirements and deployment checks.

## Validation

```bash
npm --prefix apps/landscape-web run lint
npm --prefix apps/landscape-web run build
```

For service changes, also run `npm run typecheck`, `npm test` and `npm run build` in `apps/landscape-web/services/insights-api`.

To serve an already-built application, run `npm --prefix apps/landscape-web run start`. This is not a hot-reloading development server.

## Deployment

Vercel uses `apps/landscape-web` as its Root Directory and `main` as its Production Branch. Keep the existing domain assignment.

Vercel restores a verified portable landscape2 shell archive rather than running the native CLI. Changes to the shell's inputs need a matching archive and manifest; follow the [portable build instructions](landscape2/README.md#vercel-builds). Public OpenDigger data updates are fetched at runtime and do not need a new shell archive.

Environment changes require a new deployment. Review and validate website changes locally before publishing.
