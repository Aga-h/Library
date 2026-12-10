import type { NextConfig } from "next";
import { MIRRORED_PATH, STEAM_IMAGE_HOSTS } from "./lib/image-hosts";

// Covers are served from Supabase Storage; the project host varies per environment, so it is
// derived from SUPABASE_URL at build time rather than hardcoded.
const supabaseHost = (() => {
  try {
    return process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL).hostname : null;
  } catch {
    return null;
  }
})();

// Steam cover art, used until steam-sync mirrors it into Supabase. The components ask
// `optimizable` (lib/image-hosts.ts) which of their pictures this list covers.
const remotePatterns: NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> =
  STEAM_IMAGE_HOSTS.map((hostname) => ({ protocol: "https", hostname }));

if (supabaseHost) {
  remotePatterns.unshift({
    protocol: "https",
    hostname: supabaseHost,
    pathname: `${MIRRORED_PATH}**`,
  });
}

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  // The portal's Database section reads the hand-run SQL files to offer the ones still to run
  // (lib/db-status-service.ts). Read at run time, so the build's tracing wouldn't otherwise ship them.
  outputFileTracingIncludes: {
    "/": ["./prisma/manual-migrations/*.sql"],
  },
  images: {
    // Explicit allowlist. A wildcard host turns /_next/image into an open image proxy that
    // anyone can point at any URL — and that route is not behind the auth proxy.
    remotePatterns,
    formats: ["image/avif", "image/webp"],
    // Cover art is immutable once mirrored; the 60s default re-transforms it constantly.
    minimumCacheTTL: 31_536_000,
  },
  async redirects() {
    return [
      // Wardrobe became a tab of Self Care. Old bookmarks and home-screen links still land.
      // Temporary, so browsers don't cache it if the path is ever reused.
      { source: "/wardrobe/:path*", destination: "/self-care/wardrobe/:path*", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          // The parts that cost nothing: no page of this site inside another's frame, no plugins,
          // no <base> pointing relative links elsewhere, no form posting off the site. Scripts are
          // not restricted: that needs a nonce per request, which makes every page dynamic.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
