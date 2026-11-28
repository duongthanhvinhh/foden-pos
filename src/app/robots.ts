import type { MetadataRoute } from "next";
import { siteUrl } from "@/infrastructure/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard", "/vi/dashboard", "/api", "/auth", "/login", "/vi/login"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
