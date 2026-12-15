import type { NextConfig } from "next";

const repository = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "RosiNedelchevaSite";
const githubPages = process.env.GITHUB_PAGES === "true";
const staticExport = githubPages || process.env.STATIC_EXPORT === "true";
const basePath = githubPages ? `/${repository}` : "";

const nextConfig: NextConfig = {
  ...(staticExport ? { output: "export" as const } : {}),
  images: {
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    deviceSizes: [1200, 1600],
    imageSizes: [480, 960],
  },
  basePath,
  assetPrefix: basePath || undefined,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_GTM_ID: process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-WZT3CPTV",
    NEXT_PUBLIC_TAGS_IN_GTM: process.env.NEXT_PUBLIC_TAGS_IN_GTM || "true",
  },
  trailingSlash: true,
  async rewrites() {
    if (staticExport) return [];
    const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || "http://localhost:5080";
    return [{ source: "/uploads/:path*", destination: `${api}/uploads/:path*` }];
  },
};

export default nextConfig;
