import { getLandscape2Datasets } from "@/lib/server/landscape2-live";
import { getLatestLandscapeCommit } from "@/lib/server/landscape-repository-health";
import { getOpenDiggerProjectMetadata } from "@/lib/server/opendigger-landscape";

type Activity = Awaited<ReturnType<typeof getLatestLandscapeCommit>>;
type Dataset = Awaited<ReturnType<typeof getLandscape2Datasets>>;
const pending = new Map<string, Promise<Record<string, Activity>>>();

async function loadGroup(items: Dataset["dataParts"]["items"], month: string) {
  const dates: Record<string, Activity> = {};
  let cursor = 0;
  // Bound upstream concurrency even for the largest visible category.
  await Promise.all(Array.from({ length: Math.min(items.length, 4) }, async () => {
    while (cursor < items.length) {
      const { path, repositoryName } = items[cursor++].open_digger;
      if (!path) continue;
      try {
        const metadata = repositoryName ? {} : await getOpenDiggerProjectMetadata(path.split("/"));
        if (metadata) dates[path] = await getLatestLandscapeCommit(metadata, month, repositoryName);
      } catch {
        // Missing commit data must never turn into an inactive badge.
      }
    }
  }));
  return dates;
}

export async function GET(_request: Request, { params }: { params: Promise<{ category: string; subcategory: string }> }) {
  const { category, subcategory } = await params;
  const group = `${category}/${subcategory}`;
  const noStore = { "Cache-Control": "no-store" };
  try {
    const { dataParts } = await getLandscape2Datasets();
    // Never accept a list of arbitrary repositories from a caller.
    const items = dataParts.items.filter(({ open_digger }) => open_digger.path && open_digger.activityGroup === group);
    if (!items.length) return Response.json({ error: "Unknown group" }, { status: 404, headers: noStore });
    const key = `${dataParts.openDiggerMonth}/${group}`;
    if (!pending.has(key)) {
      pending.set(key, loadGroup(items, dataParts.openDiggerMonth).finally(() => pending.delete(key)));
    }
    const dates = await pending.get(key)!;
    const count = Object.keys(dates).length;
    if (!count) throw new Error("No activity available");
    const ttl = count === items.length ? 86400 : 3600;
    return Response.json(dates, {
      headers: { "Cache-Control": `public, max-age=300, s-maxage=${ttl}, stale-while-revalidate=3600` },
    });
  } catch {
    return Response.json({ error: "Activity temporarily unavailable" }, { status: 503, headers: noStore });
  }
}
