import { getLandscape2Datasets, landscapeCacheControl, renderLandscape2Shell } from "@/lib/server/landscape2-live";

export async function GET() {
  try {
    const { html } = await renderLandscape2Shell(await getLandscape2Datasets());
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": landscapeCacheControl },
    });
  } catch (error) {
    console.error("Live landscape2 shell unavailable", error);
    return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><title>Agentic AI Landscape</title><h1>Landscape temporarily unavailable</h1><p><a href="/">Retry</a> · <a href="/landscape_archive">Historical landscape</a></p></html>', {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
