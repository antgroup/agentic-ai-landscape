import { getOpenDiggerProjectMetadata, isProjectLabel } from "@/lib/server/opendigger-landscape";
import projectOverrides from "@/landscape2/project-overrides.json";

const rasterTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"]);
const githubLogin = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;

async function readImage(url: string, revalidate: number, expectedHost: string) {
  const response = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(7000) }).catch(() => null);
  const type = response?.headers.get("content-type")?.split(";", 1)[0];
  if (response?.ok && response.body && type && rasterTypes.has(type) && new URL(response.url).hostname === expectedHost) {
    return { body: response.body, type };
  }
  await response?.body?.cancel().catch(() => {});
  return null;
}

async function readGitHubAvatar(owner: string) {
  // The name-based CDN shortcut sometimes serves GitHub's generic image with 200.
  const originals = "avatars.githubusercontent.com";
  const avatar = await readImage(`https://github.com/${owner}.png?size=192`, 21600, originals);
  if (avatar) return avatar;
  const profile = await fetch(`https://api.github.com/users/${owner}`, {
    next: { revalidate: 21600 }, signal: AbortSignal.timeout(3500),
  }).then(async (response) => response.ok ? (await response.json() as { avatar_url?: string }).avatar_url : null).catch(() => null);
  if (!profile?.startsWith(`https://${originals}/u/`)) return null;
  const url = new URL(profile);
  url.searchParams.set("s", "192");
  return readImage(url.href, 21600, originals);
}

function imageResponse(image: NonNullable<Awaited<ReturnType<typeof readImage>>>, source: "opendigger" | "github") {
  return new Response(image.body, {
    headers: {
      "Content-Type": image.type,
      "X-Content-Type-Options": "nosniff",
      "X-Landscape-Logo-Source": source,
      "Cache-Control": source === "opendigger"
        ? "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400"
        : "public, max-age=900, s-maxage=3600, stale-while-revalidate=21600",
    },
  });
}

function initialsResponse(name: string) {
  const words = name.match(/[a-z\d]+/gi) ?? [];
  const initials = (words.length > 1 ? words.slice(0, 2).map((word) => word[0]).join("") : words[0]?.slice(0, 2) ?? "AI").toUpperCase();
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect x="9" y="9" width="78" height="78" rx="8" fill="#eef0f4"/><text x="48" y="49" text-anchor="middle" dominant-baseline="central" font-family="system-ui,sans-serif" font-size="31" font-weight="650" fill="#343943">${initials}</text></svg>`, {
    headers: {
      "Content-Type": "image/svg+xml",
      "X-Content-Type-Options": "nosniff",
      "X-Landscape-Logo-Source": "initials",
      "Cache-Control": "public, max-age=120, s-maxage=300",
    },
  });
}

export async function GET(_request: Request, { params }: { params: Promise<{ label: string[] }> }) {
  const { label } = await params;
  if (!isProjectLabel(label)) return new Response(null, { status: 400 });

  // These projects share Vercel's organization avatar and have no distinct
  // published project mark. Use an explicitly named fallback, not two
  // indistinguishable company logos or a slow avatar lookup.
  const namedFallbacks: Record<string, string> = projectOverrides.namedLogoFallbacks;
  const fallbackName = namedFallbacks[label.join("/")];
  if (fallbackName) {
    const [first, second] = fallbackName.split(" ");
    return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><title>${fallbackName}</title><rect width="192" height="192" fill="#f5f7fa"/><g fill="#202532" font-family="system-ui,sans-serif" font-size="30" font-weight="650" text-anchor="middle"><text x="96" y="86">${first}</text><text x="96" y="125">${second}</text></g></svg>`, {
      headers: { "Content-Type": "image/svg+xml", "X-Content-Type-Options": "nosniff", "X-Landscape-Logo-Source": "named-fallback", "Cache-Control": "public, max-age=3600, s-maxage=21600" },
    });
  }

  const path = label.map(encodeURIComponent).join("/");
  const primary = await readImage(`https://oss.open-digger.cn/logos/${path}.png`, 21600, "oss.open-digger.cn");
  if (primary) return imageResponse(primary, "opendigger");

  const metadata = await getOpenDiggerProjectMetadata(label).catch(() => null);
  const owners = new Set((metadata?.repos ?? [])
    .filter(({ platform }) => platform === "GitHub")
    .map(({ name }) => name.split("/", 1)[0])
    .filter((owner) => githubLogin.test(owner)));
  for (const owner of owners) {
    const avatar = await readGitHubAvatar(owner);
    if (avatar) return imageResponse(avatar, "github");
  }

  return initialsResponse(metadata?.name ?? label.at(-1)!);
}
