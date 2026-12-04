import type { MetadataRoute } from "next";
import { adminClient, isDemo } from "@/lib/supabase/server";
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://moona.ng").replace(/\/+$/, "");
export const revalidate = 3600;

/** The pages search engines should know about: the main pages and upcoming approved public events. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = ["", "/pro", "/terms", "/privacy", "/refunds"].map((p) => ({ url: `${SITE}${p}`, changeFrequency: "daily" }));
  if (isDemo()) return base;
  try {
    const { data } = await adminClient().from("events").select("slug, updated_at, created_at")
      .eq("visibility", "public").eq("status", "published").eq("listing_status", "approved").gt("starts_at", new Date().toISOString()).limit(1000);
    return [...base, ...(data || []).map((e: any) => ({ url: `${SITE}/e/${e.slug}`, lastModified: e.updated_at || e.created_at }))];
  } catch { return base; }
}
