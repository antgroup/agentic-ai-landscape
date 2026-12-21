import { getOpenDiggerProjectDetail, getOpenDiggerProjectSection, isLandscapeMonth, isProjectLabel } from "@/lib/server/opendigger-landscape";

// Coalesce concurrent requests within an instance; CDN caching is shared across visitors.
const pending = new Map<string, Promise<unknown>>();
const cache = new Map<string, { data: unknown; time: number }>();

function refresh(key: string, label: string[], month: string, section: string) {
  if (!pending.has(key)) pending.set(key, getOpenDiggerProjectSection(label, month, section).then((data) => {
    if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
    cache.set(key, { data, time: Date.now() });
    return data;
  }).finally(() => pending.delete(key)));
  return pending.get(key)!;
}

export async function GET(request: Request, { params }: { params: Promise<{ label: string[] }> }) {
  const { label } = await params;
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!isProjectLabel(label) || !isLandscapeMonth(month)) {
    return Response.json({ error: "Invalid OpenDigger label or month" }, { status: 400 });
  }
  try {
    const section = new URL(request.url).searchParams.get("section");
    if (section) {
      if (!["profile", "metrics", "repository", "activity"].includes(section)) return Response.json({ error: "Invalid section" }, { status: 400 });
      const key = `${label.join("/")}:${month}:${section}`;
      const age = section === "metrics" || section === "activity" ? 86400 : section === "profile" ? 300 : 3600;
      const cached = cache.get(key);
      // Persistent upstream fetch caching and CDN headers also cover cold instances.
      const elapsed = cached ? Date.now() - cached.time : Infinity;
      const data = cached && elapsed < age * 1000 ? cached.data : await refresh(key, label, month, section).catch((error) => {
        if (section === "repository" && cached && elapsed < 86400000) return cached.data;
        throw error;
      });
      return Response.json(data, { headers: { "Cache-Control": `public, max-age=300, s-maxage=${age}, stale-while-revalidate=86400` } });
    }
    const data = await getOpenDiggerProjectDetail(label, month);
    const complete = data.repository?.language && data.repository.firstCommitAt && data.repository.latestCommitAt;
    return Response.json(data, {
      headers: { "Cache-Control": complete ? "public, max-age=300, s-maxage=3600, stale-while-revalidate=3600" : "public, max-age=60, s-maxage=180" },
    });
  } catch {
    return Response.json({ error: "OpenDigger details are temporarily unavailable" }, { status: 503 });
  }
}
