import "server-only";
import path from "node:path";

import type { LandscapeRepositoryHealth, OpenDiggerProjectDetail } from "@/lib/opendigger-landscape-types";

const githubApi = "https://api.github.com";
const loginPattern = /^[\da-z][\da-z-]{0,38}$/i;
const repoPattern = /^(?!\.{1,2}$)[\da-z_.-]{1,100}$/i;

// Next starts in apps/landscape-web; the research credentials live at the repo
// root locally. Never read or bundle that file in production.
if (process.env.NODE_ENV !== "production" && !process.env.GITHUB_TOKEN) {
  try { process.loadEnvFile(path.resolve(process.cwd(), "../../.env")); } catch { /* Optional local credentials. */ }
}

function githubRepo(name: string) {
  const [owner, repo, extra] = name.split("/");
  return !extra && loginPattern.test(owner) && repo && repoPattern.test(repo) ? `${owner}/${repo}` : null;
}

function githubFetch(url: URL, revalidate: number) {
  const headers: HeadersInit = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = fetch(url, { headers, next: { revalidate }, signal: AbortSignal.timeout(10000) });
  return response.then((result) => {
    if (!result.ok) throw new Error(`GitHub repository lookup failed (${result.status})`);
    return result;
  });
}

async function fallbackRepo(owner: string) {
  const url = new URL("/search/repositories", githubApi);
  url.search = new URLSearchParams({ q: `org:${owner} fork:false archived:false`, sort: "stars", order: "desc", per_page: "1" }).toString();
  const response = await githubFetch(url, 6 * 3600);
  if (!response.ok) return null;
  const data = await response.json() as { items?: { full_name: string }[] };
  const name = data.items?.[0]?.full_name;
  return name ? githubRepo(name) : null;
}

export function knownLandscapeRepository(metadata: NonNullable<OpenDiggerProjectDetail["metadata"]>, preferred?: string) {
  if (preferred && githubRepo(preferred)) return preferred;
  return (metadata.repos ?? []).find(({ platform, name }) => platform.toLowerCase() === "github" && githubRepo(name.trim()))?.name.trim();
}

async function representativeRepo(metadata: NonNullable<OpenDiggerProjectDetail["metadata"]>, month: string) {
  const names = (metadata.repos ?? []).filter(({ platform }) => platform.toLowerCase() === "github").map(({ name }) => name.trim());
  const owners = names.filter((name) => loginPattern.test(name));
  if (!owners.length) return null;

  // OpenDigger may export an organization instead of its individual repositories.
  const board = await fetch(`https://selfoss.open-digger.cn/open_leaderboard/agentic%20ai/repo/month/${month.replace("-", "")}/data.json`, {
    next: { revalidate: 3600 }, signal: AbortSignal.timeout(3500),
  }).then(async (response) => response.ok ? await response.json() as { data?: { name: string; platform: string }[] } : null).catch(() => null);
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z\d]/g, "");
  for (const owner of owners) {
    const prefix = `${owner.toLowerCase()}/`;
    const candidates = board?.data?.filter(({ platform, name }) => platform === "GitHub" && name.toLowerCase().startsWith(prefix) && githubRepo(name)) ?? [];
    const sameName = candidates.find(({ name }) => normalize(name.split("/")[1]) === normalize(metadata.name ?? owner));
    if (sameName ?? candidates[0]) return (sameName ?? candidates[0]).name;
  }
  return fallbackRepo(owners[0]);
}

type Commit = { commit?: { committer?: { date?: string }; author?: { date?: string } } };

function commitDate(item: Commit | undefined) {
  const date = item?.commit?.committer?.date ?? item?.commit?.author?.date;
  return date && Number.isFinite(Date.parse(date)) ? date : null;
}

export async function getLatestLandscapeCommit(metadata: NonNullable<OpenDiggerProjectDetail["metadata"]>, month: string, preferredRepo?: string) {
  const name = knownLandscapeRepository(metadata, preferredRepo) ?? await representativeRepo(metadata, month);
  if (!name) throw new Error("Repository not resolved");
  const response = await githubFetch(new URL(`/repos/${name}/commits?per_page=1`, githubApi), 86400);
  const latestCommitAt = commitDate((await response.json() as Commit[])[0]);
  if (!latestCommitAt) throw new Error("Latest commit unavailable");
  return { name, latestCommitAt };
}

async function commitDates(repo: string) {
  const url = new URL(`/repos/${repo}/commits?per_page=1`, githubApi);
  const latest = await githubFetch(url, 3600);
  if (!latest.ok) return { firstCommitAt: null, latestCommitAt: null };
  const latestCommitAt = commitDate((await latest.json() as Commit[])[0]);
  const links = latest.headers.get("link") ?? "";
  const last = links.match(/<([^>]+)>;\s*rel="last"/)?.[1];
  if (!last) return { firstCommitAt: links ? null : latestCommitAt, latestCommitAt };
  const firstUrl = new URL(last);
  if (firstUrl.origin !== githubApi) return { firstCommitAt: null, latestCommitAt };
  const first = await githubFetch(firstUrl, 6 * 3600).catch(() => null);
  return { firstCommitAt: first?.ok ? commitDate((await first.json() as Commit[])[0]) : null, latestCommitAt };
}

export async function getLandscapeRepositoryHealth(metadata: NonNullable<OpenDiggerProjectDetail["metadata"]>, month: string, preferredRepo?: string): Promise<LandscapeRepositoryHealth | null> {
  const name = knownLandscapeRepository(metadata, preferredRepo) ?? await representativeRepo(metadata, month);
  if (!name) return null;
  const [repository, dates] = await Promise.all([
    githubFetch(new URL(`/repos/${name}`, githubApi), 6 * 3600)
      .then(async (response) => ({
        ...await response.json() as { full_name?: string; language?: string; stargazers_count?: number },
        month: new Date(response.headers.get("date") || Date.now()).toISOString().slice(0, 7),
      })).catch(() => null),
    commitDates(name).catch(() => ({ firstCommitAt: null, latestCommitAt: null })),
  ]);
  return { name: githubRepo(repository?.full_name ?? "") ?? name, language: repository?.language ?? null,
    stars: repository?.stargazers_count ?? null, starsMonth: repository?.month ?? "", ...dates };
}
