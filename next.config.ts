import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * NEXT_PUBLIC_* values are inlined into the browser bundle. Refuse to build if a
 * privileged Supabase key (new `sb_secret_` format or a legacy service_role JWT) is placed there.
 */
function assertPublicKeyIsNotSecret(key: string | undefined) {
  if (!key) return;
  let legacyRole: unknown;
  try {
    legacyRole = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString()).role;
  } catch {
    legacyRole = undefined;
  }
  if (key.startsWith("sb_secret_") || legacyRole === "service_role") {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY contains a SECRET Supabase key. It would be shipped to every browser. " +
        "Use the publishable (sb_publishable_…) or anon key, and rotate the exposed secret key in Supabase.",
    );
  }
}
assertPublicKeyIsNotSecret(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const supabaseHost = new URL(supabaseUrl).host;
const isDev = process.env.NODE_ENV !== "production";

// Next.js inlines bootstrap scripts, so script-src needs 'unsafe-inline' unless nonces are used.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://${supabaseHost}`,
  "font-src 'self' data:",
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "date-fns", "recharts", "framer-motion"],
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
