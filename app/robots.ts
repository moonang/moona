import type { MetadataRoute } from "next";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://moona.ng").replace(/\/+$/, "");

/** Search engines may list the home page and public event pages, never passes, hosting, admin or payments. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/p/", "/host", "/admin", "/account", "/pay/", "/api/", "/login", "/create", "/plans", "/theme", "/city/"] }],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
