/* Project profile inside the upstream landscape2 dialog. */
(() => {
  const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
  const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const monthDate = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });
  const shortMonth = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
  const dayDate = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const base = window.baseDS;
  const month = base?.openDiggerMonth;
  if (!month) return;

  const values = new Map();
  const cacheKey = (url) => `od-detail-v5:${url}`;
  function readCache(url) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey(url)));
      return cached && Date.now() - cached.time < 86400000 ? cached : null;
    } catch { return null; }
  }
  function load(url, receive = () => {}) {
    const cached = readCache(url);
    if (cached) {
      receive(cached.data);
      if (Date.now() - cached.time < 300000) return Promise.resolve();
    }
    if (!values.has(url)) values.set(url, fetch(url, { priority: url.endsWith("section=repository") ? "high" : "auto" }).then(async (response) => {
      if (!response.ok) throw new Error("Project data unavailable");
      const data = await response.json();
      try { sessionStorage.setItem(cacheKey(url), JSON.stringify({ time: Date.now(), data })); } catch { /* Best-effort cache. */ }
      return data;
    }).finally(() => values.delete(url)));
    return values.get(url).then(receive).catch((error) => {
      if (!cached || Date.now() - cached.time >= 86400000) throw error;
    });
  }
  const projectRoot = "https://open-share.com/insight/";
  const projects = new Map((base.items ?? []).filter(({ open_digger }) => open_digger?.path)
    .map((item) => [item.open_digger.projectUrl ?? projectRoot + item.open_digger.path, item]));
  const itemsByName = new Map((base.items ?? []).map((item) => [item.name, item]));
  const sectionUrl = (project, section) =>
    `/api/landscape-live/project/${project.path}?month=${encodeURIComponent(month)}&section=${section}`;

  // Normal logos load directly from OpenDigger. Try the same-origin fallback
  // once before landscape2 replaces a missing image with its generic icon.
  const logoFallbacks = new Map();
  for (const { logo, open_digger: project } of itemsByName.values()) {
    if (project?.path && logo === `https://oss.open-digger.cn/logos/${project.path}.png`) {
      logoFallbacks.set(logo, `/api/landscape-live/logo/${project.path}?v=4`);
    }
  }
  document.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    const fallback = logoFallbacks.get(image.src);
    if (!fallback) return;
    event.stopPropagation();
    image.src = fallback;
  }, true);

  // Request each visible primary subcategory once. Results are keyed by label
  // so repeated tiles and cross-category projects share their status.
  const activityByPath = new Map();
  const observedTiles = new WeakSet();
  const activityQueued = new Set();
  const activityQueue = [];
  let activityRequests = 0;
  function tileItem(tile) {
    const name = tile.getAttribute("aria-label") ?? tile.querySelector('img[alt$=" logo"]')?.alt.slice(0, -5);
    return itemsByName.get(name);
  }
  function showActivity(tile, activity) {
    const timestamp = Date.parse(activity.latestCommitAt);
    const inactive = Number.isFinite(timestamp) && Date.now() - timestamp > 365 * 86400000;
    tile.querySelector('[data-inactive-caption]')?.remove();
    tile.toggleAttribute('data-inactive-project', inactive);
    if (!inactive) return;
    const caption = el('span', null, 'od-inactive-caption');
    caption.dataset.inactiveCaption = '';
    caption.title = `No commits on ${activity.name}'s default branch for over 12 months. Last commit: ${activity.latestCommitAt.slice(0, 10)}`;
    caption.setAttribute('aria-label', caption.title);
    const date = el('time', activity.latestCommitAt.slice(0, 10));
    date.dateTime = activity.latestCommitAt;
    caption.append(el('strong', 'Inactive'), date);
    tile.append(caption);
  }
  function drainActivity() {
    while (activityRequests < 2 && activityQueue.length) {
      const group = activityQueue.shift();
      activityRequests++;
      load(`/api/landscape-live/activity/${group}`, (dates) => {
        for (const [path, activity] of Object.entries(dates)) {
          if (activity?.latestCommitAt) activityByPath.set(path, activity);
        }
        document.querySelectorAll('main [role="listitem"]').forEach((tile) => {
          const path = tileItem(tile)?.open_digger?.path;
          if (dates[path]?.latestCommitAt) showActivity(tile, dates[path]);
        });
      }).catch(() => {}).finally(() => { activityRequests--; drainActivity(); });
    }
  }
  const activityObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      activityObserver.unobserve(entry.target);
      const project = tileItem(entry.target)?.open_digger;
      const group = project?.activityGroup;
      if (!group || !project.path) continue;
      if (activityByPath.has(project.path)) showActivity(entry.target, activityByPath.get(project.path));
      else if (!activityQueued.has(group)) { activityQueued.add(group); activityQueue.push(group); }
    }
    drainActivity();
  }, { rootMargin: '120px' }) : null;
  function observeActivity() {
    if (!activityObserver) return;
    document.querySelectorAll('main [role="listitem"]').forEach((tile) => {
      if (observedTiles.has(tile)) return;
      observedTiles.add(tile);
      activityObserver.observe(tile);
    });
  }

  const prefetching = new Set();
  function prefetch(tile) {
    const name = tile.getAttribute("aria-label") ?? tile.querySelector("img[alt$=' logo']")?.alt.slice(0, -5);
    const project = itemsByName.get(name)?.open_digger;
    if (!project?.path || prefetching.size >= 2 || navigator.connection?.saveData) return;
    const url = sectionUrl(project, "repository");
    if (prefetching.has(url)) return;
    prefetching.add(url);
    load(url).catch(() => {}).finally(() => prefetching.delete(url));
  }

  const projectTile = (target) => target instanceof Element ? target.closest('main [role="listitem"]') : null;
  for (const event of ["focusin", "pointerdown"]) document.addEventListener(event, (e) => {
    const tile = projectTile(e.target);
    if (tile) prefetch(tile);
  });
  const originTypes = new Set(["Company", "Foundation", "University-0", "Institution-0", "Agency-0", "Community"]);
  const format = (value) => Number.isFinite(value) ? number.format(value) : "Not available";
  const asMonth = (period) => new Date(`${period}-01T00:00:00Z`);
  const end = asMonth(month);
  const months = Array.from({ length: 6 }, (_, index) => new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + index - 5, 1))
    .toISOString().slice(0, 7));

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function section(title, context) {
    const group = el("section", null, "od-section");
    const header = el("div", null, "od-section-head");
    header.append(el("h3", title));
    if (context) header.append(context);
    group.append(header);
    return group;
  }

  function field(label, value, context) {
    const entry = el("div", null, "od-field");
    const content = el("dd");
    content.append(value || "Not available");
    if (context) content.append(el("span", context, "od-field-context"));
    entry.append(el("dt", label), content);
    return entry;
  }

  function profileSection(metadata, repository) {
    const profile = section("Project profile");
    const labels = metadata?.labels ?? [];
    const names = (test) => [...new Set(labels.filter(({ type }) => test(type)).map(({ name }) => name))].join(", ");
    const list = el("dl", null, "od-profile");
    list.append(field("Initiator / foundation", names((type) => originTypes.has(type))),
      field("Country / region", names((type) => type === "Division-0")), field("Primary language", repository?.language));
    profile.append(list);
    return profile;
  }

  function commitTime(value) {
    if (!value) return null;
    const time = el("time", dayDate.format(new Date(value)));
    time.dateTime = value;
    time.title = "Default branch";
    return time;
  }

  function linkRepo(title, name, platform = "github") {
    if (!name || !/^[\w.-]+\/[\w.-]+$/.test(name)) return;
    const link = el("a", null, "od-repo");
    link.href = "https://" + platform + ".com/" + name;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.title = (platform === "github" ? "GitHub: " : "Gitee: ") + name;
    link.setAttribute("aria-label", link.title);
    const icon = svgNode("svg", {viewBox:"0 0 16 16", width:23, height:23, fill:"currentColor"});
    icon.append(svgNode("path", {d: platform === "github"
      ? "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.81.06 1.23.82 1.23.82.71 1.22 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.22 2.2.82a7.65 7.65 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.74.54 1.49l-.01 2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"
      : "M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0M12 5H6v5h4V9H7V7h5v4q0 1-1 1H5q-1 0-1-1V5q0-2 2-2h6Z", "fill-rule":"evenodd"}));
    link.append(icon);
    title.querySelector(".od-repo")?.remove();
    title.append(link);
  }

  function ecosystem(name) {
    const group = section("Ecosystem");
    const graph = base.ecosystem;
    for (const [direction, counterpart, label] of [["consumer","provider","Uses"], ["provider","consumer","Used by"]]) {
      const rows = (graph?.edges ?? []).filter(edge => edge[direction] === name && itemsByName.has(edge[counterpart]));
      if (!rows.length) continue;
      const score = edge => {
        const other = edge[counterpart];
        return Math.log1p(graph.stars[other]?.[1] ?? 0) + Math.log1p(itemsByName.get(other).open_digger.openrank ?? 0);
      };
      group.append(el("h4", label));
      const more = el("details");
      more.append(el("summary", "Show " + (rows.length - 4) + " more"));
      for (const [index,edge] of rows.sort((a,b) => score(b)-score(a)).entries()) {
        const row = el("div", null, "od-edge");
        const source = el("a", edge[counterpart], "od-repo");
        source.href = edge.source;
        source.target = "_blank";
        source.rel = "noreferrer";
        source.title = "View evidence · " + edge.checked;
        const prefix = {protocol:"Protocol support: ", integration:"Integration: "}[edge.type] ?? "";
        row.append(source, el("span", prefix + edge.usage));
        (index < 4 ? group : more).append(row);
      }
      if (rows.length > 4) group.append(more);
    }
    if (!group.querySelector("h4")) group.append(el("p","No verified connections to other landscape projects yet.", "od-empty"));
    return group;
  }

  function healthSection(project, repository, state = "ready") {
    const health = section("Project health");
    const list = el("dl", null, "od-health");
    const missing = state === "loading" ? "Loading…" : "Temporarily unavailable";
    const stars = repository?.stars;
    list.append(field("Stars", Number.isFinite(stars) ? compact.format(stars) : missing,
      repository?.starsMonth ? monthDate.format(asMonth(repository.starsMonth)) : null),
      field("Participants", format(project.participants), monthDate.format(end)),
      field("First commit", commitTime(repository?.firstCommitAt) ?? missing), field("Latest commit", commitTime(repository?.latestCommitAt) ?? missing));
    health.append(list);
    return health;
  }

  function svgNode(tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  function trendSection(points) {
    const group = section("OpenRank", el("span", "Past 6 months", "od-period"));
    const series = new Map(points.map(({ month, value }) => [month, value]));
    if (!series.size) {
      group.append(el("p", "No OpenRank data for this period.", "od-empty"));
      return group;
    }
    const width = 600;
    const height = 180;
    const max = Math.max(1, ...series.values());
    const unit = 10 ** Math.floor(Math.log10(max));
    const top = Math.ceil(max / unit * 2) * unit / 2;
    const x = (index) => (index + 0.5) * width / months.length;
    const y = (value) => height - value / top * (height - 9);
    const plot = el("div", null, "od-plot");
    const svg = svgNode("svg", { viewBox: `0 0 ${width} ${height}`, preserveAspectRatio: "none", "aria-hidden": "true" });
    let path = "";
    let previous = false;
    months.forEach((period, index) => {
      const value = series.get(period);
      if (!Number.isFinite(value)) { previous = false; return; }
      path += `${previous ? "L" : "M"}${x(index)},${y(value)} `;
      previous = true;
    });
    svg.append(svgNode("path", { d: path.trim(), class: "od-line", "vector-effect": "non-scaling-stroke" }));
    const guide = svgNode("line", { y1: 0, y2: height, class: "od-guide", "vector-effect": "non-scaling-stroke" });
    svg.append(guide);

    const targets = el("div", null, "od-points");
    const ticks = el("div", null, "od-x-ticks");
    const axis = el("div", null, "od-y-axis");
    [top, top / 2, 0].forEach((value) => axis.append(el("span", compact.format(value))));
    const readout = el("p", null, "od-readout");
    const currentMonth = el("span");
    const currentValue = el("strong");
    readout.append(currentMonth, currentValue);

    const buttons = months.map((period, index) => {
      const value = series.get(period);
      const button = el("button", null, "od-point-target");
      button.type = "button";
      button.setAttribute("aria-label", `${monthDate.format(asMonth(period))}: OpenRank ${format(value)}`);
      if (Number.isFinite(value)) {
        const dot = el("span", null, "od-point");
        dot.style.setProperty("--od-y", `${y(value) / height * 100}%`);
        button.append(dot);
      }
      for (const event of ["pointerenter", "focus", "click"]) button.addEventListener(event, () => select(index));
      button.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? months.length - 1 : index + (event.key === "ArrowLeft" ? -1 : 1);
        buttons[Math.min(months.length - 1, Math.max(0, next))].focus();
      });
      targets.append(button);
      ticks.append(el("span", shortMonth.format(asMonth(period))));
      return button;
    });

    function select(index) {
      const period = months[index];
      buttons.forEach((button, i) => { button.tabIndex = i === index ? 0 : -1; button.dataset.active = String(i === index); });
      guide.setAttribute("x1", x(index));
      guide.setAttribute("x2", x(index));
      currentMonth.textContent = monthDate.format(asMonth(period));
      currentValue.textContent = format(series.get(period));
    }

    const chart = el("div", null, "od-chart");
    chart.setAttribute("role", "group");
    chart.setAttribute("aria-label", "OpenRank over the past 6 months");
    const graph = el("div", null, "od-graph");
    plot.append(svg, targets);
    graph.append(axis, plot, ticks);
    chart.append(readout, graph);
    group.append(chart);
    select(months.length - 1);
    return group;
  }

  function showBadge(item, panel) {
    const dialog = el("dialog", null, "od-badge-dialog");
    dialog.setAttribute("aria-label", "Item badge");
    const label = `${base.foundation ?? "Agentic AI"} Landscape`;
    const badgeUrl = `https://img.shields.io/badge/${encodeURIComponent(label)}-5699C6`;
    const projectUrl = new URL("/", location.origin);
    projectUrl.searchParams.set("item", item.id);
    const format = el("select");
    format.setAttribute("aria-label", "Badge format");
    for (const value of ["Markdown", "AsciiDoc"]) format.append(el("option", value));
    const code = el("textarea");
    code.readOnly = true;
    code.rows = 4;
    code.setAttribute("aria-label", "Badge code");
    const update = () => { code.value = format.value === "Markdown"
      ? `[![${label}](${badgeUrl})](${projectUrl})`
      : `${projectUrl}[image:${badgeUrl}[${label}]]`; };
    format.addEventListener("change", update);
    update();
    const copy = el("button", "Copy", "od-badge-action");
    copy.type = "button";
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(code.value); copy.textContent = "Copied"; }
      catch { code.focus(); code.select(); }
    });
    const close = el("button", "Close", "od-badge-action");
    close.type = "button";
    close.addEventListener("click", () => dialog.close());
    const image = el("img");
    image.src = badgeUrl;
    image.alt = label;
    const actions = el("div", null, "od-badge-controls");
    actions.append(copy, close);
    dialog.append(el("h3", "Item badge"), image, format, code, actions);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    panel.append(dialog);
    dialog.showModal();
  }

  function attach() {
    observeActivity();
    // The upstream summary repeats shared landscape membership and OSS status.
    // Use the actual technical category in that existing badge position.
    document.querySelectorAll('.badge[title="Agentic AI"]').forEach((badge) => {
      const container = badge.parentElement;
      const text = container.parentElement.textContent;
      const item = [...itemsByName.values()].find((item) => text.includes(item.name));
      badge.hidden = true;
      const secondary = container.querySelector('[title="open-source"]');
      if (secondary && item) {
        secondary.textContent = item.subcategory;
        secondary.title = item.subcategory;
        secondary.classList.remove("text-uppercase");
      } else if (secondary) secondary.hidden = true;
    });
    const body = document.querySelector("#item-view .modal-body");
    if (!body) return;
    const current = body.querySelector("[data-opendigger-item]");
    // The native dialog can finish rendering before its URL is updated.
    const link = [...body.querySelectorAll('a[href]')]
      .find((anchor) => projects.has(anchor.href));
    const item = link && projects.get(link.href);
    if (!item) {
      current?.parentElement?.removeAttribute("data-opendigger-content");
      current?.remove();
      return;
    }
    if (current?.dataset.opendiggerItem === item.id) return;
    current?.remove();
    const root = link.parentElement.parentElement;
    const panel = el("article", null, "od-project");
    panel.dataset.opendiggerItem = item.id;
    const nativeDialog = body.closest('[role="dialog"]');
    nativeDialog?.removeAttribute("aria-hidden");
    nativeDialog?.setAttribute("aria-labelledby", "od-project-title");
    const header = el("header", null, "od-heading");
    const avatar = el("img", null, "od-avatar");
    avatar.src = new URL(item.logo, location.origin).href;
    avatar.alt = "";
    avatar.addEventListener("error", () => { avatar.hidden = true; }, { once: true });
    const title = el("h2", item.name);
    title.id = "od-project-title";
    header.append(avatar, title);
    const nativeBadge = nativeDialog?.querySelector('button[aria-label="Get badge"]');
    const badge = el("button", "Get badge", "od-badge-action");
    badge.type = "button";
    badge.addEventListener("click", () => {
      if (nativeBadge?.isConnected) nativeBadge.click();
      else showBadge(item, panel);
    });
    header.append(badge);
    if (nativeBadge) {
      const menu = nativeBadge.closest("ul")?.parentElement;
      if (menu?.querySelector('button[aria-label="Open dropdown"]')) menu.dataset.opendiggerBadgeMenu = "";
    }
    const description = el("p", item.description, "od-description");
    description.hidden = !item.description;
    panel.append(header, description);
    root.dataset.opendiggerContent = "";
    root.append(panel);

    const project = item.open_digger;
    const repositoryUrl = sectionUrl(project, "repository");
    let metadata = project.profile ?? null;
    const warmRepository = readCache(repositoryUrl)?.data.repository;
    const snapshot = base.ecosystem?.stars[item.name];
    let repository = warmRepository ?? { name: project.repositoryName ?? snapshot?.[0] };
    function syncRepo() {
      if (snapshot && repository?.name?.toLowerCase() === snapshot[0].toLowerCase() && repository.stars == null)
        repository = { ...repository, stars: snapshot[1], starsMonth: base.ecosystem.month };
      if (repository?.name) linkRepo(title, repository.name);
      else linkRepo(title, metadata?.repos?.find(r => r.platform.toLowerCase() === "gitee")?.name, "gitee");
    }
    syncRepo();
    let participants = project.participants;
    let profile = metadata ? profileSection(metadata, repository) : section("Project profile");
    if (!metadata) profile.append(el("p", "Loading profile…", "od-empty"));
    let repositoryState = warmRepository ? "ready" : "loading";
    let health = healthSection(project, repository, repositoryState);
    let trend = section("OpenRank");
    trend.append(el("p", "Loading OpenRank…", "od-empty"));
    panel.append(profile, health, trend, ecosystem(item.name));
    const renderProfile = () => { const next = profileSection(metadata, repository); profile.replaceWith(next); profile = next; };
    const renderHealth = () => { const next = healthSection({ participants }, repository, repositoryState); health.replaceWith(next); health = next; };
    load(sectionUrl(project, "profile"), (data) => {
      if (!panel.isConnected) return;
      metadata = data.metadata ?? metadata;
      syncRepo();
      if (metadata?.description && metadata.description !== item.name) {
        description.textContent = metadata.description;
        description.hidden = false;
      }
      renderProfile();
    }).catch(() => {
      if (panel.isConnected && !metadata) profile.replaceChildren(el("h3", "Project profile"), el("p", "Profile temporarily unavailable. Reopen to retry.", "od-empty"));
    });
    load(sectionUrl(project, "metrics"), (data) => {
      if (!panel.isConnected) return;
      participants = project.participants ?? data.participants;
      renderHealth();
      const next = trendSection(data.openrank);
      trend.replaceWith(next); trend = next;
    }).catch(() => {
      if (panel.isConnected) trend.replaceChildren(el("h3", "OpenRank"), el("p", "Metrics temporarily unavailable. Reopen to retry.", "od-empty"));
    });
    const loadRepository = () => load(repositoryUrl, (data) => {
      if (!panel.isConnected) return;
      repository = data.repository;
      syncRepo();
      repositoryState = "ready";
      if (metadata) renderProfile();
      renderHealth();
    }).catch(() => {
      if (!panel.isConnected) return;
      repositoryState = "error";
      renderHealth();
      const retry = el("button", "Retry repository data", "od-retry");
      retry.type = "button";
      retry.addEventListener("click", () => { repositoryState = "loading"; renderHealth(); loadRepository(); });
      health.append(retry);
    });
    loadRepository();
  }

  const observer = new MutationObserver(attach);
  observer.observe(document.body, { childList: true, subtree: true, attributeFilter: ["href"] });
  attach();
})();
