import "server-only";

import { load } from "js-yaml";
import projectOverrides from "@/landscape2/project-overrides.json";
import antGroupProjects from "@/landscape2/antgroup-projects.json";
import type {
  LandscapeGroup,
  OpenDiggerLandscape,
  OpenDiggerProject,
  OpenDiggerProjectDetail,
  ProjectTrend,
} from "@/lib/opendigger-landscape-types";
import { getLandscapeRepositoryHealth, getLatestLandscapeCommit, knownLandscapeRepository } from "./landscape-repository-health";

const leaderboardBase = "https://selfoss.open-digger.cn/open_leaderboard/";
const detailBase = "https://oss.open-digger.cn/";
const taxonomyRoot = "labeled_data/technology/agentic_ai";
const githubProject = "X-lab2017/open-digger";
const hour = 3600;
const monthPattern = /^20\d\d-(?:0[1-9]|1[0-2])$/;
const segmentPattern = /^(?!\.{1,2}$)[\w.-]+$/;
const labelRoots = new Set([
  "projects", "companies", "foundations", "universities", "institutions", "agencies", "communities",
]);

export function isProjectLabel(parts: string[]) {
  return parts.length >= 2 && parts.length <= 8 && labelRoots.has(parts[0]) &&
    parts.every((part) => segmentPattern.test(part) && part.length <= 100);
}

type AntGroupProject = { name: string; repo: string; categories: string[]; description: string; local?: boolean; foundation?: string };
const antGroupRoster: Record<string, AntGroupProject> = antGroupProjects;
const antGroupRepositories = new Set(Object.values(antGroupRoster).map(({ repo }) => repo.toLowerCase()));
export function isAntGroupLandscapeProject(id: string, aliases: string[] = []) {
  return [id, ...aliases].some((label) => label.startsWith(":companies/antgroup/") || Object.hasOwn(antGroupRoster, label));
}

type LocalProject = NonNullable<OpenDiggerProjectDetail["metadata"]> & { website: string; logo?: string; metricPath: string };
export function getLocalLandscapeProject(parts: string[]): LocalProject | undefined {
  const path = parts.join("/");
  const preset = (projectOverrides.localProjects as Record<string, LocalProject>)[path];
  if (preset) return preset;
  const ant = antGroupRoster[`:${path}`];
  if (!ant?.local) return;
  return {
    name: ant.name, description: ant.description,
    website: `https://github.com/${ant.repo}`, metricPath: `github/${ant.repo}`,
    repos: [{ platform: "GitHub", name: ant.repo }],
  };
}

function fetchPublic(url: string, revalidate = hour, headers?: HeadersInit) {
  return fetch(url, { headers, next: { revalidate }, signal: AbortSignal.timeout(7000) });
}

async function getJson<T>(url: string, revalidate = hour): Promise<T | null> {
  const response = await fetchPublic(url, revalidate);
  if (response.status === 404 || response.status === 403 && url.startsWith(detailBase)) return null;
  if (!response.ok) throw new Error(`OpenDigger returned HTTP ${response.status}`);
  return response.json();
}

function monthOffset(date: Date, offset: number) {
  const shanghai = new Date(date.getTime() + 8 * hour * 1000);
  return new Date(Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth() + offset, 1))
    .toISOString().slice(0, 7);
}

async function getRankedProjects() {
  const meta = await getJson<{ updatedAt?: number }>(leaderboardBase + "meta.json");
  const updatedAt = typeof meta?.updatedAt === "number" ? meta.updatedAt : null;
  const now = new Date();
  for (let offset = -1; offset >= -4; offset--) {
    const month = monthOffset(now, offset);
    const url = new URL(`agentic%20ai/project/month/${month.replace("-", "")}/data.json`, leaderboardBase);
    // OpenShare versions the snapshot with the metadata timestamp.
    if (updatedAt !== null) url.searchParams.set("v", String(updatedAt));
    const data = await getJson<{ data: OpenDiggerProject[] }>(url.href);
    if (data && !Array.isArray(data.data)) throw new Error("Unexpected OpenDigger leaderboard format");
    if (data?.data.length) return { month, updatedAt, projects: data.data };
  }
  throw new Error("No recently published Agentic AI project leaderboard");
}

type TaxonomyNode = {
  name?: string;
  name_zh?: string;
  description?: string;
  data?: { labels?: string[]; platforms?: { name: string; repos?: { name: string }[]; orgs?: { name: string }[] }[] };
};

const foundationNames = new Map([
  [":foundations/apache", "Apache"],
  [":foundations/linux_foundation/cncf", "CNCF"],
  [":foundations/linux_foundation/aaif", "AAIF"],
  [":foundations/linux_foundation/lfai", "LF AI & Data"],
  [":foundations/linux_foundation/pytorch", "PyTorch Foundation"],
  [":foundations/farama", "Farama Foundation"],
  [":foundations/openinfra", "OpenInfra"],
  [":foundations/linux_foundation", "Linux Foundation"],
]);
const verifiedFoundations: Record<string, string> = projectOverrides.foundationAffiliations;
const representatives: Record<string, string> = projectOverrides.representativeRepositories;
const representativeFor = (path: string) => antGroupRoster[`:${path}`]?.repo ?? representatives[path];
const supplementalCategories = [
  ["agent_infra", "security_and_trust", "Security & trust"],
  ["model_infra", "cloud_native_configuration", "Cloud-native configuration"],
  ["model_infra", "serving_artifacts_and_distribution", "Serving · Artifacts & distribution"],
  ["model_infra", "data_processing", "Data · Processing"],
  ["model_infra", "data_privacy_and_federated_learning", "Data · Privacy & federated learning"],
] as const;

function addAntGroupCategories(groups: LandscapeGroup[]) {
  for (const [layer, id, name] of supplementalCategories) {
    const group = groups.find((entry) => entry.id === layer);
    if (group && !group.categories.some((category) => category.id === id)) group.categories.push({ id, name, projectIds: [] });
  }
  for (const group of groups) {
    for (const category of group.categories) {
      const additions = Object.entries(antGroupRoster).filter(([, project]) => project.categories.includes(category.id)).map(([id]) => id);
      const assignments = Object.entries(projectOverrides.categoryAssignments).filter(([, ids]) => (ids as string[]).includes(category.id)).map(([id]) => id);
      category.projectIds = [...new Set([...category.projectIds, ...additions, ...assignments])];
    }
  }
  return groups;
}

async function readTaxonomy(path: string, revalidate = 300): Promise<TaxonomyNode | null> {
  const response = await fetchPublic(
    // Version the cache key so labels previously cached as missing are read
    // again. Keep taxonomy freshness aligned with the five-minute dataset cache.
    `https://raw.githubusercontent.com/${githubProject}/master/${path}?source=agentic-ai-landscape-v2`,
    revalidate,
  ).catch(() => null);
  const source = response?.ok || response?.status === 404 ? response : await fetchPublic(
    `https://api.github.com/repos/${githubProject}/contents/${path}?ref=master`,
    revalidate,
    { Accept: "application/vnd.github.raw+json", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
  );
  if (source.status === 404) return null;
  if (!source.ok) throw new Error(`OpenDigger taxonomy returned HTTP ${source.status}`);
  const node = load(await source.text()) as TaxonomyNode | null;
  if (typeof node?.name !== "string" || (node.data?.labels && !Array.isArray(node.data.labels))) {
    throw new Error("Unexpected OpenDigger taxonomy format");
  }
  return node;
}

function childLabels(node: TaxonomyNode) {
  return (node.data?.labels ?? []).filter((id) => typeof id === "string" && segmentPattern.test(id));
}

function projectLabels(node: TaxonomyNode) {
  return (node.data?.labels ?? []).filter((id) => typeof id === "string" && id.startsWith(":") &&
    isProjectLabel(id.slice(1).split("/")));
}

async function readCategory(path: string, id: string, depth = 0): Promise<LandscapeGroup["categories"][number]> {
  if (depth > 4) throw new Error("OpenDigger taxonomy nesting limit reached");
  const node = await readTaxonomy(`${path}.yml`) ?? await readTaxonomy(`${path}/index.yml`);
  if (!node?.name) throw new Error(`Missing OpenDigger category ${id}`);
  const children = await Promise.all(childLabels(node).map((child) => readCategory(`${path}/${child}`, child, depth + 1)));
  const replacements: Record<string, string> = projectOverrides.labelReplacements;
  return { id, name: node.name, projectIds: [...projectLabels(node), ...children.flatMap((child) => child.projectIds)]
    .map((label) => replacements[label] ?? label) };
}

async function getTaxonomy(): Promise<LandscapeGroup[]> {
  const root = await readTaxonomy(`${taxonomyRoot}/index.yml`);
  if (!root || !childLabels(root).length) throw new Error("Missing OpenDigger Agentic AI taxonomy");
  return addAntGroupCategories(await Promise.all(childLabels(root).map(async (id) => {
    const path = `${taxonomyRoot}/${id}`;
    const group = await readTaxonomy(`${path}/index.yml`) ?? await readTaxonomy(`${path}.yml`);
    if (!group?.name) throw new Error(`Missing OpenDigger layer ${id}`);
    const categories = await Promise.all(childLabels(group).map((child) => readCategory(`${path}/${child}`, child)));
    // Direct layer-level labels need a reviewed technical placement. Never
    // invent an Other projects bucket; explicit assignments are added below.
    return { id, name: group.name, categories };
  })));
}

export async function getOpenDiggerLandscape(): Promise<OpenDiggerLandscape> {
  const [board, groups, affiliations] = await Promise.all([
    getRankedProjects().catch(() => ({ month: monthOffset(new Date(), -1), updatedAt: null, projects: [] })),
    getTaxonomy().catch(() => null), getFoundationAffiliations(),
  ]);
  const ranked = new Map(board.projects.map((project) => [project.id, project]));
  const included = new Set(groups
    ? groups.flatMap((group) => group.categories.flatMap((category) => category.projectIds))
    : ranked.keys());
  const ids = [...new Set([...ranked.keys(), ...included])];
  const projects: ({ project: OpenDiggerProject; identity: string; included: boolean } | null)[] = Array(ids.length).fill(null);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(16, ids.length) }, async () => {
    while (cursor < ids.length) {
      const index = cursor++;
      const id = ids[index];
      const parts = id.slice(1).split("/");
      if (!isProjectLabel(parts)) continue;
      const published = ranked.get(id);
      const metadata = await getOpenDiggerProjectMetadata(parts).catch(() => null);
      const scope = [...new Set((metadata?.repos ?? []).filter(({ platform }) => platform === "GitHub").map(({ name }) => name.toLowerCase()))].sort();
      if (!metadata || !scope.length) continue;
      const foundations = projectFoundations(id, metadata, affiliations);
      const profile = { labels: metadata.labels, description: metadata.description };
      const repositoryName = knownLandscapeRepository(metadata, representativeFor(parts.join("/")));
      const project = published ? { ...published, foundations, profile, repositoryName } : {
        id, name: metadata.name ?? parts.at(-1)!, name_zh: "", description: metadata.description ?? "",
        avatar: `${detailBase}logos/${parts.map(encodeURIComponent).join("/")}.png`,
        rank: null, rankDelta: null, openrank: null, openrankDelta: null,
        participants: null, participantsDelta: null, foundations, profile, repositoryName,
      };
      const repoKey = repositoryName?.toLowerCase();
      const identity = repoKey && antGroupRepositories.has(repoKey) ? `repo:${repoKey}` : JSON.stringify([project.name.toLowerCase(), scope]);
      projects[index] = { project, identity, included: included.has(id) };
    }
  }));
  const identities = new Set(projects.flatMap((entry) => entry?.included ? [entry.identity] : []));
  if (!identities.size) throw new Error("No GitHub projects could be resolved from the Agentic AI label");
  const unique = new Map<string, OpenDiggerProject>();
  // Ranked labels arrive first. Keep their metrics while resolving equivalent labels.
  for (const entry of projects) {
    if (!entry || !identities.has(entry.identity)) continue;
    const primary = unique.get(entry.identity);
    if (!primary) unique.set(entry.identity, entry.project);
    else {
      primary.aliases = [...primary.aliases ?? [], entry.project.id];
      primary.foundations = [...new Set([...primary.foundations ?? [], ...entry.project.foundations ?? []])].sort();
    }
  }
  return { ...board, groups, projects: [...unique.values()] };
}

async function getFoundationAffiliations() {
  const roots = [...foundationNames.keys()].filter((id) => id !== ":foundations/linux_foundation");
  const definitions = await Promise.all(roots.map(async (id) => {
    const path = `labeled_data/${id.slice(1)}`;
    const node = await (async () => await readTaxonomy(`${path}/index.yml`) ?? await readTaxonomy(`${path}.yml`))().catch(() => null);
    return { id, node };
  }));
  return definitions.flatMap(({ id, node }) => [
    ...projectLabels(node ?? {}).map((project) => ({ id, project, scopes: [] as string[] })),
    { id, project: "", scopes: (node?.data?.platforms ?? []).filter((p) => p.name === "GitHub")
      .flatMap((p) => [...p.orgs ?? [], ...p.repos ?? []].map(({ name }) => name.toLowerCase())) },
  ]);
}

function projectFoundations(id: string, metadata: NonNullable<OpenDiggerProjectDetail["metadata"]>, affiliations: { id: string; project: string; scopes: string[] }[]) {
  const labels = metadata.labels ?? [];
  const repositories = (metadata.repos ?? []).filter((p) => p.platform === "GitHub").map((p) => p.name.toLowerCase());
  const evidence = [
    ...labels.filter((label) => label.type === "Foundation" && label.id.startsWith(":foundations/")),
    ...affiliations.filter((entry) => entry.project === id || entry.scopes.some((scope) => repositories.some((repo) => repo === scope || (!scope.includes("/") && repo.startsWith(`${scope}/`)))))
      .map((entry) => ({ id: entry.id, name: foundationNames.get(entry.id)! })),
  ];
  const ownedBy = [...foundationNames].find(([prefix]) => id.startsWith(`${prefix}/`));
  if (ownedBy) evidence.push({ id: ownedBy[0], name: ownedBy[1] });
  const specific = evidence.filter((label) => !evidence.some((other) => other.id.startsWith(`${label.id}/`)));
  return [...new Set(specific.map((label) => foundationNames.get(label.id) ?? label.name))].sort();
}

function monthlyPoints(data: Record<string, number> | null, month: string): ProjectTrend {
  const end = new Date(`${month}-01T00:00:00Z`);
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 5, 1)).toISOString().slice(0, 7);
  return Object.entries(data ?? {})
    .filter(([key, value]) => monthPattern.test(key) && key >= start && key <= month && Number.isFinite(value))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, value]) => ({ month, value }));
}

export async function getOpenDiggerProjectMetadata(parts: string[]) {
  // Explicit, source-backed additions awaiting an OpenDigger taxonomy update.
  const local = getLocalLandscapeProject(parts);
  if (local) return local;
  const path = parts.map(encodeURIComponent).join("/");
  const published = await getJson<NonNullable<OpenDiggerProjectDetail["metadata"]>>(`${detailBase}${path}/meta.json`).catch(() => null);
  const id = `:${parts.join("/")}`;
  const ant = antGroupRoster[id];
  const verified = ant?.foundation ?? verifiedFoundations[id];
  const withFoundation = (metadata: OpenDiggerProjectDetail["metadata"]) => {
    const excluded = (projectOverrides.excludedAffiliations as Record<string, string[]>)[id] ?? [];
    if (metadata && excluded.length) metadata = { ...metadata, labels: metadata.labels?.filter((label) => !excluded.includes(label.id)) };
    if (!metadata || !verified || metadata.labels?.some(({ id }) => id === verified)) return metadata;
    return { ...metadata, labels: [...metadata.labels ?? [], { id: verified, name: foundationNames.get(verified) ?? verified, type: "Foundation" }] };
  };
  if (published?.repos?.some(({ platform }) => platform === "GitHub") && (published.name || ant?.name)) return withFoundation({ ...published,
    name: published.name ?? ant?.name ?? parts.at(-1), description: published.description ?? ant?.description });
  const label = await (async () => await readTaxonomy(`labeled_data/${path}.yml`) ??
    await readTaxonomy(`labeled_data/${path}/index.yml`))().catch(() => null);
  if (!label) return withFoundation(published ?? (ant ? {
    name: ant.name, description: ant.description, repos: [{ platform: "GitHub", name: ant.repo }],
  } : null));
  const repos = (label.data?.platforms ?? []).filter(({ name }) => name === "GitHub")
    .flatMap((platform) => [...platform.repos ?? [], ...platform.orgs ?? []].map(({ name }) => ({ platform: "GitHub", name })));
  return withFoundation({ ...published, name: published?.name ?? label.name, description: published?.description ?? label.description,
    repos: [...published?.repos ?? [], ...repos] });
}

export async function getOpenDiggerProjectSection(parts: string[], month: string, section: string) {
  if (section === "activity") {
    const preferred = representativeFor(parts.join("/"));
    const metadata = preferred ? {} : await getOpenDiggerProjectMetadata(parts);
    if (!metadata) throw new Error("Repository metadata unavailable");
    return { activity: await getLatestLandscapeCommit(metadata, month, preferred) };
  }
  if (section === "profile") {
    const metadata = await getOpenDiggerProjectMetadata(parts);
    if (!metadata) throw new Error("Profile unavailable");
    return { metadata: { labels: metadata.labels, description: metadata.description } };
  }
  if (section === "repository") {
    const preferred = representativeFor(parts.join("/"));
    const metadata = preferred ? {} : await getOpenDiggerProjectMetadata(parts);
    const repository = metadata ? await getLandscapeRepositoryHealth(metadata, month, preferred) : null;
    if (!repository?.firstCommitAt || !repository.latestCommitAt) throw new Error("Repository temporarily unavailable");
    return { repository };
  }
  const base = detailBase + (getLocalLandscapeProject(parts)?.metricPath ?? parts.map(encodeURIComponent).join("/")) + "/";
  const [series, participation] = await Promise.all([
    getJson<Record<string, number>>(`${base}openrank.json`, 24 * hour),
    getJson<Record<string, number>>(`${base}participants.json`, 24 * hour),
  ]);
  return { openrank: monthlyPoints(series, month), participants: participation?.[month] ?? null };
}

export async function getOpenDiggerProjectDetail(parts: string[], month: string): Promise<OpenDiggerProjectDetail> {
  const base = detailBase + (getLocalLandscapeProject(parts)?.metricPath ?? parts.map(encodeURIComponent).join("/")) + "/";
  const [profile, series, participation] = await Promise.allSettled([
    getOpenDiggerProjectMetadata(parts), getJson<Record<string, number>>(`${base}openrank.json`),
    getJson<Record<string, number>>(`${base}participants.json`),
  ]);
  const metadata = profile.status === "fulfilled" ? profile.value : null;
  if (!metadata && series.status === "rejected") {
    throw new Error("OpenDigger project details unavailable");
  }
  return {
    metadata: metadata && { labels: metadata.labels, description: metadata.description },
    openrank: monthlyPoints(series.status === "fulfilled" ? series.value : null, month),
    repository: metadata ? await getLandscapeRepositoryHealth(metadata, month, representativeFor(parts.join("/"))).catch(() => null) : null,
    participants: participation.status === "fulfilled" ? participation.value?.[month] ?? null : null,
  };
}

export function isLandscapeMonth(month: string) {
  return monthPattern.test(month) && month <= monthOffset(new Date(), -1);
}
