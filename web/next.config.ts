import type { NextConfig } from "next";

// Fully static export: every page is generated at build time from web/data/*.json and served
// as plain files from Cloudflare. (Cache Components / Partial Prefetching are not supported
// with static exports and aren't needed: there is no request-time rendering.)
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
