import type { NextConfig } from "next";
import path from "node:path";

const monorepoRoot = path.resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost", "10.71.15.140"],
  outputFileTracingRoot: monorepoRoot,
  outputFileTracingIncludes: {
    "/api/landscape-live/**": ["./public/landscape2/index.html"],
    "/*": [
      "../../data/agentic-ai-projects.csv",
      "../../insights/260912_open_collaboration_ai/report/web-copy.json",
      "../../insights/presentations/260924-MiniMaxDeveloper/presentation-copy.json",
    ],
  },
  turbopack: {
    root: monorepoRoot,
  },
  async rewrites() {
    // Serve the upstream landscape2 app with its live data datasets.
    return {
      beforeFiles: [
        { source: "/", destination: "/api/landscape-live/shell" },
        { source: "/data/:file(base.json|full.json|stats.json|embed_[^/]+[.]json)", destination: "/api/landscape-live/data/:file" },
        { source: "/api/categories/:path*", destination: "/api/landscape-live/data/categories/:path*" },
        ...["assets", "data", "docs", "images", "logos", "sources"].map((directory) => ({
          source: `/${directory}/:path*`,
          destination: `/landscape2/${directory}/:path*`,
        })),
        { source: "/api/members/:path*", destination: "/landscape2/api/members/:path*" },
        { source: "/api/projects/:file(all.json|count.json)", destination: "/api/landscape-live/data/projects/:file" },
      ],
      afterFiles: [
        // Existing report fonts win; landscape2 fonts fill only missing paths.
        { source: "/fonts/:path*", destination: "/landscape2/fonts/:path*" },
      ],
      fallback: [
        ...["stats", "guide", "embed-setup", "projects-summary", "logos-preview", "screenshot"].map((route) => ({
          source: `/${route}`,
          destination: "/api/landscape-live/shell",
        })),
        { source: "/embed/:path*", destination: "/landscape2/embed/:path*" },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/project-logos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=31536000",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=31536000",
          },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "github.com",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
