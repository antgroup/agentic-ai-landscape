import "server-only";
import ecosystem from "../../../../data/landscape-ecosystem.json";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import displayExclusions from "@/landscape2/display-exclusions.json";
import projectOverrides from "@/landscape2/project-overrides.json";
import type { OpenDiggerLandscape } from "@/lib/opendigger-landscape-types";
import { getLocalLandscapeProject, getOpenDiggerLandscape, isAntGroupLandscapeProject, isProjectLabel } from "./opendigger-landscape";

const stages: Record<string, string> = {
  agentic_coding: "Agent Application",
  coding_workflows_and_harnesses: "Agent Application",
  personal_ai_assistants: "Agent Application",
  chatbot_workspaces: "Agent Application",
  agent_interfaces: "Agent Application",
  code_first_frameworks: "Agent Framework",
  multi_agent_orchestration: "Agent Framework",
  workflow_and_agent_builders: "Agent Framework",
  memory_knowledge_and_context: "Agent Runtime Infra",
  protocols_and_interoperability: "Agent Runtime Infra",
  tools_web_and_computer_use: "Agent Runtime Infra",
  observability_and_evaluation: "Agent Runtime Infra",
  development_sandboxes: "Agent Runtime Infra",
  security_and_trust: "Agent Runtime Infra",
};

const stageOrder = ["Agent Application", "Agent Framework", "Agent Runtime Infra", "Agent Infra", "Model Infrastructure"];
const openShare = "https://open-share.com/insight";
const taxonomy = "https://github.com/X-lab2017/open-digger/tree/master/labeled_data/technology/agentic_ai";
const excludedLabels = new Set(Object.keys(displayExclusions));
const slug = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}+]+/gu, "-").replace(/-$/, "");
const order = (name: string) => stageOrder.includes(name) ? stageOrder.indexOf(name) : stageOrder.length;
const logo = (avatar: string) => avatar?.startsWith("https://oss.open-digger.cn/logos/") ? avatar : "images/brand.svg";

type Location = { category: string; subcategory: string };

export function buildDatasets(data: OpenDiggerLandscape) {
  if (!data.groups) throw new Error("Landscape classification is temporarily unavailable");
  const locations = new Map<string, Location[]>();
  const layers = new Map<string, Set<string>>();
  for (const group of data.groups ?? []) {
    const names = new Set<string>();
    layers.set(group.name, names);
    for (const sub of group.categories) {
      if (sub.id === "other" || sub.name === "Other projects") continue;
      const category = group.id === "agent_infra" ? stages[sub.id] ?? group.name :
        group.id === "model_infra" ? "Model Infrastructure" : group.name;
      names.add(category);
      for (const id of new Set(sub.projectIds)) {
        const values = locations.get(id) ?? [];
        if (!values.some((entry) => entry.category === category && entry.subcategory === sub.name)) {
          values.push({ category, subcategory: sub.name });
        }
        locations.set(id, values);
      }
    }
  }

  const groupsByCategory = new Map<string, Map<string, Set<string>>>();
  const itemIds = new Set<string>();
  const selected = data.projects.map((project) => ({ project, antGroup: !project.foundations?.length && isAntGroupLandscapeProject(project.id, project.aliases) }))
    .filter(({ project }) => ![project.id, ...project.aliases ?? []].some((id) => excludedLabels.has(id)) &&
      [project.id, ...project.aliases ?? []].some((id) => locations.has(id)))
    .sort((a, b) => {
      const tier = (entry: typeof a) => entry.project.foundations?.length ? 0 : entry.antGroup ? 2 : 1;
      return tier(a) - tier(b) || (b.project.openrank ?? -Infinity) - (a.project.openrank ?? -Infinity) || a.project.name.localeCompare(b.project.name);
    });
  const items = selected.map(({ project, antGroup }, displayOrder) => {
    const matched = [...new Map([project.id, ...project.aliases ?? []].flatMap((id) => locations.get(id) ?? [])
      .map((location) => [JSON.stringify(location), location])).values()];
    const memberships = matched.sort((a, b) => order(a.category) - order(b.category));
    const [primary, ...additionalCategories] = memberships;
    let id = [primary.category, primary.subcategory, project.name].map(slug).join("--");
    if (itemIds.has(id)) id += `--${project.id.slice(1).split("/").map(slug).join("--")}`;
    itemIds.add(id);
    for (const membership of memberships) {
      const subcategories = groupsByCategory.get(membership.category) ?? new Map<string, Set<string>>();
      const projects = subcategories.get(membership.subcategory) ?? new Set<string>();
      projects.add(id);
      subcategories.set(membership.subcategory, projects);
      groupsByCategory.set(membership.category, subcategories);
    }
    const label = project.id.startsWith(":") ? project.id.slice(1).split("/") : [];
    const labelPath = isProjectLabel(label) ? label.map(encodeURIComponent).join("/") : undefined;
    const local = getLocalLandscapeProject(label);
    const projectUrl = local?.website ?? (labelPath ? `${openShare}/${labelPath}` : undefined);
    const annotations = {
      opendigger_label: local ? "" : project.id,
      ...(local ? { local_label: project.id, metadata_source: local.website } : {}),
      ...(antGroup ? { landscape_highlight: "antgroup" } : {}),
      openrank: String(project.openrank ?? ""),
      rank: String(project.rank ?? ""),
      participants: String(project.participants ?? ""),
      period: data.month,
      metrics_source: local ? `OpenDigger repository metrics: ${local.metricPath}` : "OpenDigger Agentic AI Project leaderboard",
    };
    return {
      id, ...primary, name: project.name, displayOrder,
      logo: local?.logo ?? (labelPath ? `api/landscape-live/logo/${labelPath}?v=4` : logo(project.avatar)),
      ...(additionalCategories.length ? { additional_categories: additionalCategories } : {}),
      ...(project.foundations?.length ? { featured: { label: project.foundations.join(" / "), order: displayOrder } } : {}),
      ...(antGroup ? { antGroup: { foundations: project.foundations ?? [] } } : {}),
      oss: true, maturity: "open-source",
      description: project.description === project.name ? "" : project.description,
      ...(projectUrl ? { other_links: [{ name: local ? "Project website" : "OpenShare project", url: projectUrl }] } : {}),
      annotations,
      open_digger: {
        ...(labelPath ? { path: labelPath } : {}),
        activityGroup: `${slug(primary.category)}/${slug(primary.subcategory)}`,
        participants: project.participants,
        openrank: project.openrank,
        profile: project.profile,
        repositoryName: project.repositoryName,
        projectUrl,
      },
    };
  });

  const categories = [...groupsByCategory].sort(([a], [b]) => order(a) - order(b)).map(([name, subs]) => ({
    name, normalized_name: slug(name),
    subcategories: [...subs.keys()].sort((a, b) => a.localeCompare(b)).map((name) => ({ name, normalized_name: slug(name) })),
  }));
  const groups = [{ name: "All projects", normalized_name: "agent-model-infra", categories: categories.map((category) => category.name) },
    ...[...layers].map(([name, names]) => ({ name, normalized_name: slug(name), categories: [...names].filter((name) => groupsByCategory.has(name)) }))
      .filter((group) => group.categories.length)];
  const stats = { projects: {
    category: Object.fromEntries([...groupsByCategory].map(([name, subs]) => [name, {
      projects: new Set([...subs.values()].flatMap((ids) => [...ids])).size,
      subcategories: Object.fromEntries([...subs].map(([key, ids]) => [key, ids.size])),
    }])),
    maturity: { "open-source": items.length }, projects: items.length,
  } };
  const baseItems = items.map((item) => ({
    id: item.id, category: item.category, subcategory: item.subcategory, name: item.name, displayOrder: item.displayOrder,
    // Only the interactive grid has the client-side image fallback. Preserve
    // same-origin logo URLs for standalone embeds and external API consumers.
    logo: item.open_digger.path && item.logo.startsWith("api/landscape-live/logo/") &&
      !Object.hasOwn(projectOverrides.namedLogoFallbacks, item.open_digger.path)
      ? `https://oss.open-digger.cn/logos/${item.open_digger.path}.png` : item.logo,
    oss: item.oss, maturity: item.maturity, description: item.description,
    additional_categories: item.additional_categories, open_digger: item.open_digger, featured: item.featured, antGroup: item.antGroup,
  }));
  const apiItems = items.map((item) => ({
    id: item.id, category: item.category, subcategory: item.subcategory, name: item.name, displayOrder: item.displayOrder,
    logo_url: item.logo, oss: item.oss, maturity: item.maturity, description: item.description,
    additional_categories: item.additional_categories, annotations: item.annotations, other_links: item.other_links, featured: item.featured, antGroup: item.antGroup,
  }));
  const dataParts = { categories, groups, items: baseItems, openDiggerMonth: data.month, ecosystem };
  const leaderboard = `${openShare}/open-leaderboard?scope=Agentic%20AI&amp;unit=Project&amp;timeType=month&amp;time=${data.month}&amp;search=&amp;page=1`;
  const metrics = data.projects.some((project) => project.rank !== null) ? `OpenDigger ${data.month}` : "OpenDigger leaderboard";
  const banner = `<a href="${leaderboard}" target="_blank" rel="noreferrer">${metrics}</a> · ${items.length} selected GitHub projects · <a href="${taxonomy}" target="_blank" rel="noreferrer">Labels</a>${data.groups ? "" : " · Classification unavailable"} · `;
  return { dataParts, full: { items }, stats, apiItems, banner };
}

// Share the resolved public inventory across cold instances and routes. Cache
// only the upstream inputs, not the larger duplicated UI and API payloads.
const readInventory = unstable_cache(async () => {
  const inventory = await getOpenDiggerLandscape();
  if (!inventory.groups) throw new Error("Landscape classification is temporarily unavailable");
  return inventory;
}, ["landscape-inventory-v1", process.env.VERCEL_GIT_COMMIT_SHA ?? "local"], { revalidate: 3600 });

export const landscapeCacheControl = "public, max-age=0, s-maxage=300, stale-while-revalidate=3600";
let cached: { expires: number; promise: Promise<ReturnType<typeof buildDatasets>> } | undefined;

export function getLandscape2Datasets() {
  if (cached && cached.expires > Date.now()) return cached.promise;
  const inventory = process.env.NODE_ENV === "development" ? getOpenDiggerLandscape() : readInventory();
  const promise = inventory.then(buildDatasets).catch((error: unknown) => {
    if (cached?.promise === promise) cached = undefined;
    throw error;
  });
  cached = { expires: Date.now() + 300_000, promise };
  return promise;
}

export function getLandscape2Json(dataset: Awaited<ReturnType<typeof getLandscape2Datasets>>, resource: string[], origin: string) {
  const { full, stats, apiItems, dataParts } = dataset;
  const [kind, ...rest] = resource;
  if (resource.length === 1) {
    // landscape2 replaces the initial grid with full.json when search loads.
    // Keep the same image URLs to avoid a second download through the proxy.
    if (kind === "full.json") return {
      items: full.items.map((item, index) => ({ ...item, logo: dataParts.items[index].logo })),
    };
    if (kind === "stats.json") return stats;
    const view = /^embed_(full_)?(category|maturity)_(.+)\.json$/.exec(kind);
    if (!view) return null;
    const [, extended, type, key] = view;
    if (type === "maturity") {
      if (key !== "all" && key !== "open-source") return null;
      return extended ? full : { classification: { maturity: [{ name: "open-source", normalized_name: "open-source" }] }, foundation: "Agentic AI", items: full.items };
    }
    const section = findSection(dataParts, key.split("--"));
    if (!section) return null;
    const { category, subcategory, matches } = section;
    const items = full.items.filter(matches);
    return extended ? { items } : { classification: { category: {
      ...category, subcategories: subcategory ? [subcategory] : category.subcategories,
    } }, foundation: "Agentic AI", items };
  }
  const file = rest.at(-1);
  if (file !== "all.json" && file !== "count.json") return null;
  const section = kind === "categories" ? findSection(dataParts, rest.slice(0, -1)) : null;
  const items = kind === "projects" && rest.length === 1 ? apiItems : section ? apiItems.filter(section.matches) : null;
  return items && (file === "count.json" ? { count: items.length } : items.map((item) => ({
    ...item, logo_url: new URL(item.logo_url, origin).href,
  })));
}

function findSection(dataParts: ReturnType<typeof buildDatasets>["dataParts"], slugs: string[]) {
  if (slugs.length < 1 || slugs.length > 2) return null;
  const category = dataParts.categories.find((item) => item.normalized_name === slugs[0]);
  const subcategory = category?.subcategories.find((item) => item.normalized_name === slugs[1]);
  if (!category || (slugs.length === 2 && !subcategory)) return null;
  const matches = (item: Location & { additional_categories?: Location[] }) => [item, ...item.additional_categories ?? []]
    .some((location) => location.category === category.name && (!subcategory || location.subcategory === subcategory.name));
  return { category, subcategory, matches };
}

type ShellBase = { header: { motd: string }; [key: string]: unknown };
const baseAssignment = /window\.baseDS\s*=\s*(\{[^\n]*\});/;
const statsAssignment = /window\.statsDS\s*=\s*[^\n]+/;

export function readLandscape2Shell() {
  return readFile(path.join(process.cwd(), "public/landscape2/index.html"), "utf8");
}

const rendered = new WeakMap<ReturnType<typeof buildDatasets>, Promise<ReturnType<typeof applyLandscape2Datasets>>>();

export function renderLandscape2Shell(dataset: ReturnType<typeof buildDatasets>) {
  let result = rendered.get(dataset);
  if (!result) {
    result = readLandscape2Shell().then((html) => applyLandscape2Datasets(html, dataset)).catch((error) => {
      rendered.delete(dataset);
      throw error;
    });
    rendered.set(dataset, result);
  }
  return result;
}

export function applyLandscape2Datasets(html: string, dataset: Awaited<ReturnType<typeof getLandscape2Datasets>>) {
  const match = html.match(baseAssignment);
  if (!match || !statsAssignment.test(html) || !html.includes("</head>")) throw new Error("Unexpected landscape2 shell format");
  const base = JSON.parse(match[1]) as ShellBase;
  Object.assign(base, dataset.dataParts);
  base.header.motd = base.header.motd.replace(/<p>/, `<p>${dataset.banner}`);
  const scriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
  return {
    base,
    html: html.replace(baseAssignment, () => `window.baseDS = ${scriptJson(base)};`)
      .replace(statsAssignment, () => `window.statsDS = ${scriptJson(dataset.stats)};`)
      .replace("</head>", '<link rel="stylesheet" href="/landscape2-opendigger.css?v=6"><script src="/landscape2-opendigger.js?v=8" defer></script></head>'),
  };
}
