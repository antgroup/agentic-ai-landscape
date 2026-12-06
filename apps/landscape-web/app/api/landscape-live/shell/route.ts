import { applyLandscape2Datasets, getLandscape2Datasets, readLandscape2Shell } from "@/lib/server/landscape2-live";

export async function GET() {
  try {
    const [dataset, shell] = await Promise.all([getLandscape2Datasets(), readLandscape2Shell()]);
    return new Response(applyLandscape2Datasets(shell, dataset).html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Live landscape2 shell unavailable", error);
    return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>Agentic AI Landscape</title><h1>Landscape temporarily unavailable</h1><p><a href="/">Retry</a> · <a href="/landscape_archive">Historical landscape</a></p></html>', {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
