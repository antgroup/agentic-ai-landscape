import { getLandscape2Datasets, getLandscape2Json, landscapeCacheControl, renderLandscape2Shell } from "@/lib/server/landscape2-live";

export async function GET(request: Request, { params }: { params: Promise<{ resource: string[] }> }) {
  const { resource } = await params;
  try {
    const dataset = await getLandscape2Datasets();
    const data = resource.length === 1 && resource[0] === "base.json"
      ? (await renderLandscape2Shell(dataset)).base
      : getLandscape2Json(dataset, resource, new URL(request.url).origin);
    return data === null ? Response.json({ error: "Not found" }, { status: 404, headers: { "Cache-Control": "no-store" } }) : Response.json(data, {
      headers: { "Cache-Control": landscapeCacheControl, "X-OpenDigger-Month": dataset.dataParts.openDiggerMonth },
    });
  } catch (error) {
    console.error("Live landscape2 dataset unavailable", error);
    return Response.json({ error: "OpenDigger data is temporarily unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
