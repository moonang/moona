"use server";
import { adminClient, isDemo } from "@/lib/supabase/server";
import { getCities } from "@/lib/cities";

/** "Tell me when Moona opens in my city." One email when it opens; nothing else (see the privacy notice). */
export async function joinWaitlist(city: string, email: string, website?: string): Promise<{ ok: boolean; error?: string }> {
  if (website) return { ok: false, error: "Something went wrong. Please try again." };   // honeypot
  const e = String(email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e) || e.length > 254) return { ok: false, error: "Please enter a valid email address." };
  const c = (await getCities()).find((x) => x.slug === city && !x.live);
  if (!c) return { ok: false, error: "That city is already open, or doesn't exist." };
  if (isDemo()) return { ok: true };
  const { error } = await adminClient().from("city_waitlist").upsert({ city: c.slug, email: e }, { onConflict: "city,email", ignoreDuplicates: true });
  if (error) { console.error("joinWaitlist", error.message); return { ok: false, error: "Couldn't save that. Please try again." }; }
  return { ok: true };
}
