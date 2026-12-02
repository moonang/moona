import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { adminClient, isDemo } from "./supabase/server";
import { getCurrentCity } from "./cities";
import { activeCelebration, type ActiveCeleb, type CelebOverride, type CustomCeleb } from "./celebrations";

export const PREVIEW_COOKIE = "moona-theme-preview";

/** Today's theme for the visitor's city. Admin corrections and admin-made themes come from the database.
 *  A preview cookie (set by /theme?id=...) shows a chosen theme in that browser only, for checking before the day. */
export const getActiveCelebration = cache(async function getActiveCelebration(): Promise<ActiveCeleb | null> {
  let overrides: CelebOverride[] = [], custom: CustomCeleb[] = [];
  if (!isDemo()) {
    try {
      const db = adminClient();
      const [o, c] = await Promise.all([
        db.from("celebration_dates").select("celebration, country, starts_on, ends_on, enabled").gte("ends_on", new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)),
        db.from("custom_celebrations").select("*"),
      ]);
      overrides = (o.data as CelebOverride[]) || [];
      custom = (c.data as CustomCeleb[]) || [];
    } catch { /* themes are decoration: never break a page over them */ }
  }
  let preview: string | undefined;
  try { preview = (await cookies()).get(PREVIEW_COOKIE)?.value; } catch {}
  const city = await getCurrentCity();   // themes follow the visitor's city: Nairobi gets Kenya's days, Abuja Nigeria's
  try { return activeCelebration({ cc: city.cc, country: city.country, city: city.name, overrides, custom, preview: preview && /^[a-z0-9-]{2,60}$/.test(preview) ? preview : undefined }); }
  catch { return null; }
});
