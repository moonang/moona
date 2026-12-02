import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { adminClient, isDemo } from "./supabase/server";

export type City = { slug: string; name: string; live: boolean; position: number; country: string; cc: string; region: string; tz: string; flag: string };
export const CITY_COOKIE = "moona-city";

const FLAG: Record<string, string> = { NG: "🇳🇬", GH: "🇬🇭", KE: "🇰🇪", UG: "🇺🇬", TZ: "🇹🇿", EG: "🇪🇬" };
/** Used when there's no database (demo mode). The database's `cities` table is the real list; admins open cities there. */
const FALLBACK: Omit<City, "flag">[] = [
  { slug: "lagos", name: "Lagos", live: true, position: 1, country: "Nigeria", cc: "NG", region: "West Africa", tz: "Africa/Lagos" },
  { slug: "abuja", name: "Abuja", live: true, position: 2, country: "Nigeria", cc: "NG", region: "West Africa", tz: "Africa/Lagos" },
  { slug: "port-harcourt", name: "Port Harcourt", live: true, position: 3, country: "Nigeria", cc: "NG", region: "West Africa", tz: "Africa/Lagos" },
  { slug: "enugu", name: "Enugu", live: false, position: 4, country: "Nigeria", cc: "NG", region: "West Africa", tz: "Africa/Lagos" },
  { slug: "ibadan", name: "Ibadan", live: false, position: 5, country: "Nigeria", cc: "NG", region: "West Africa", tz: "Africa/Lagos" },
  { slug: "accra", name: "Accra", live: false, position: 6, country: "Ghana", cc: "GH", region: "West Africa", tz: "Africa/Accra" },
  { slug: "nairobi", name: "Nairobi", live: true, position: 7, country: "Kenya", cc: "KE", region: "East Africa", tz: "Africa/Nairobi" },
  { slug: "kampala", name: "Kampala", live: false, position: 8, country: "Uganda", cc: "UG", region: "East Africa", tz: "Africa/Kampala" },
  { slug: "dar-es-salaam", name: "Dar es Salaam", live: false, position: 9, country: "Tanzania", cc: "TZ", region: "East Africa", tz: "Africa/Dar_es_Salaam" },
  { slug: "cairo", name: "Cairo", live: false, position: 10, country: "Egypt", cc: "EG", region: "North Africa", tz: "Africa/Cairo" },
];

/** All cities in order, live ones first within their position. */
export const getCities = cache(async (): Promise<City[]> => {
  let rows: Omit<City, "flag">[] = FALLBACK;
  if (!isDemo()) {
    try {
      const { data } = await adminClient().from("cities").select("slug, name, live, position, country, country_code, region, tz").order("position");
      if (data?.length) rows = data.map((c: any) => ({ slug: c.slug, name: c.name, live: !!c.live, position: c.position, country: c.country || "Nigeria",
        cc: c.country_code || "NG", region: c.region || "West Africa", tz: c.tz || "Africa/Lagos" }));
    } catch { /* fall back to the built-in list */ }
  }
  return rows.map((c) => ({ ...c, flag: FLAG[c.cc] || "🌍" }));
});

/** The city this visitor picked (cookie), if it's live; otherwise Lagos. */
export const getCurrentCity = cache(async (): Promise<City> => {
  const cities = await getCities();
  let slug = "lagos";
  try { slug = (await cookies()).get(CITY_COOKIE)?.value || "lagos"; } catch {}
  return cities.find((c) => c.slug === slug && c.live) || cities.find((c) => c.slug === "lagos") || cities[0];
});
