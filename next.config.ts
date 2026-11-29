import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'" },
        ],
      },
      ...["/login", "/register", "/accept-invite", "/account-recovery", "/account/security", "/portal/login"].map((source) => ({
        source,
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'" },
        ],
      })),
    ];
  },
  // Produces a minimal self-contained server bundle for the Docker image
  // (see Dockerfile) instead of requiring the full node_modules tree.
  output: "standalone",
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/*": ["./src/modules/finance/fonts/*"] },
  // Cache Components (Next 16's PPR successor) defaults to on in a fresh
  // scaffold, but it's built for mostly-static pages with islands of
  // dynamic data. This app is session/tenant-scoped on almost every route
  // (see docs/ARCHITECTURE.md §4) — prerendering isn't the right model
  // here, so it's off rather than sprinkling `"use cache"` boundaries
  // through pages that are dynamic by design.
  cacheComponents: false,
  // Limit Next's page-data/static generation fan-out on the shared build host.
  ...(process.env.APP_DOCKER_BUILD === "1" && { experimental: { cpus: 2 } }),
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
