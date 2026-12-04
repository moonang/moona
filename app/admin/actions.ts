"use server";
import { revalidatePath } from "next/cache";
import { adminClient, isDemo, userClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/core";
import { sendBatch } from "@/lib/email";

type R = { ok: boolean; error?: string; note?: string };
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Every admin action starts here: signed in, and profiles.is_admin. The database checks again (row-level security). */
async function requireAdmin() {
  if (isDemo()) return { error: "Needs the live database." } as const;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." } as const;
  const { data } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  if (!data?.is_admin) return { error: "Admins only." } as const;
  return { db, user } as const;
}
const done = (tab: string) => { revalidatePath("/admin"); revalidatePath(`/admin?tab=${tab}`); revalidatePath("/"); };

// ---------- featured ----------
export async function setFeatured(eventId: string, featured: boolean): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const { error } = await a.db.from("events").update({ featured }).eq("id", eventId);
  if (error) return { ok: false, error: "Couldn't save that." };
  done("featured"); return { ok: true };
}

// ---------- Event Boost (manual, until online payment is live) ----------
/** Accepts an event link (https://www.moona.ng/e/<slug>) or just the slug. */
const slugFrom = (ref: string) => {
  const t = String(ref || "").trim();
  const m = t.match(/\/e\/([a-z0-9-]{3,80})/i);
  return (m ? m[1] : t).toLowerCase();
};
/** Boost an event once the host has paid (or take a Boost off). Lifts the 100-guest cap and unlocks exports for that event. */
export async function setBoost(ref: string, on: boolean): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const slug = slugFrom(ref);
  if (!/^[a-z0-9-]{3,80}$/.test(slug)) return { ok: false, error: "Paste the event's link, e.g. https://www.moona.ng/e/…" };
  const { data, error } = await a.db.from("events").update({ boosted: on }).eq("slug", slug).select("title, boosted").maybeSingle();
  if (error) return { ok: false, error: "Couldn't save that." };
  if (!data) return { ok: false, error: "No event has that link." };
  if (data.boosted !== on) return { ok: false, error: "The database didn't accept the change. Check you're signed in as an admin." };
  revalidatePath(`/e/${slug}`); revalidatePath(`/host/${slug}`); done("boosts");
  return { ok: true, note: on ? `Boosted: ${data.title}. The host can now raise the guest limit.` : `Boost removed: ${data.title}` };
}

// ---------- partners: hand an event over ----------
export async function transferEvent(eventId: string, email: string): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const e = String(email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e)) return { ok: false, error: "Enter the partner's email address." };
  const { data, error } = await a.db.rpc("admin_transfer_event", { p_event: eventId, p_email: e });
  if (error) return { ok: false, error: "Couldn't hand it over." };
  if (data === "no_user") return { ok: false, error: "No Moona account uses that email yet. Ask the partner to sign in once at moona.ng/login, then try again." };
  if (data !== "ok") return { ok: false, error: "Couldn't hand it over." };
  done("partners"); return { ok: true, note: "Handed over. It now appears in the partner's Hosting page." };
}

// ---------- celebrations ----------
/** Switch a celebration off for one year, or move its dates. Stored as an override in celebration_dates (country '' = everywhere). */
export async function saveCelebrationDates(celebration: string, starts: string, ends: string, enabled: boolean, country = ""): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  if (!/^[a-z0-9-]{2,60}$/.test(celebration) || !DATE.test(starts) || !DATE.test(ends) || ends < starts) return { ok: false, error: "Check the dates." };
  if (country && !/^[A-Z]{2}$/.test(country)) return { ok: false, error: "Unknown country." };
  // one override per celebration per country per year: clear that year's first
  const y = starts.slice(0, 4);
  await a.db.from("celebration_dates").delete().eq("celebration", celebration).eq("country", country).gte("starts_on", `${y}-01-01`).lte("starts_on", `${y}-12-31`);
  const { error } = await a.db.from("celebration_dates").insert({ celebration, country, starts_on: starts, ends_on: ends, enabled, confirmed: true });
  if (error) return { ok: false, error: "Couldn't save that." };
  done("celebrations"); return { ok: true };
}
export async function resetCelebration(celebration: string, year: number, country = ""): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const { error } = await a.db.from("celebration_dates").delete().eq("celebration", celebration).eq("country", country).gte("starts_on", `${year}-01-01`).lte("starts_on", `${year}-12-31`);
  if (error) return { ok: false, error: "Couldn't reset that." };
  done("celebrations"); return { ok: true };
}
export type CustomInput = { name: string; emoji: string; greeting: string; message: string; colourMain: string; colourTwo: string;
  buttonKind: string; buttonText: string; starts: string; ends: string; yearly: boolean; country: string };
export async function addCustomCelebration(f: CustomInput): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const name = String(f.name || "").trim().slice(0, 40);
  if (!name) return { ok: false, error: "Give it a name." };
  if (!DATE.test(f.starts) || !DATE.test(f.ends) || f.ends < f.starts) return { ok: false, error: "Check the dates." };
  const hex = (c: string, d: string) => (/^#[0-9a-fA-F]{6}$/.test(c) ? c : d);
  const { error } = await a.db.from("custom_celebrations").insert({
    name, emoji: (String(f.emoji || "").trim() || "🎉").slice(0, 8), greeting: String(f.greeting || "").trim().slice(0, 60) || null,
    message: String(f.message || "").trim().slice(0, 120) || null, colour_main: hex(f.colourMain, "#FF1F8E"), colour_two: hex(f.colourTwo, "#FFC41F"),
    button_kind: KINDS[f.buttonKind] ? f.buttonKind : null, button_text: KINDS[f.buttonKind] ? String(f.buttonText || "").trim().slice(0, 40) || null : null,
    starts_on: f.starts, ends_on: f.ends, yearly: !!f.yearly, countries: /^[A-Z]{2}$/.test(f.country) ? [f.country] : null, created_by: a.user.id,
  });
  if (error) { console.error("addCustomCelebration", error.message); return { ok: false, error: "Couldn't save that." }; }
  done("celebrations"); return { ok: true };
}
export async function deleteCustomCelebration(id: string): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const { error } = await a.db.from("custom_celebrations").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't delete that." };
  done("celebrations"); return { ok: true };
}

// ---------- cities ----------
export async function setCityLive(slug: string, live: boolean): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  if (slug === "lagos" && !live) return { ok: false, error: "Lagos stays live." };
  const { error } = await a.db.from("cities").update({ live }).eq("slug", slug);
  if (error) return { ok: false, error: "Couldn't save that." };
  done("cities"); return { ok: true };
}
/** One "Moona is now open in <city>" email to everyone waiting for that city who hasn't been told yet. */
export async function emailWaitlist(slug: string): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const svc = adminClient();
  const { data: city } = await svc.from("cities").select("slug, name, live").eq("slug", slug).maybeSingle();
  if (!city?.live) return { ok: false, error: "Open the city first." };
  const { data: rows } = await svc.from("city_waitlist").select("id, email").eq("city", slug).is("notified_at", null).limit(1000);
  if (!rows?.length) return { ok: true, note: "Nobody is waiting." };
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://moona.ng";
  const subject = `Moona is now open in ${city.name}`;
  const text = `${subject}!\n\nYou asked us to tell you when Moona opened in ${city.name}. It's here: see what's on and plan your own events at ${site}\n\nYou're getting this one email because you asked to be notified. We won't add you to any mailing list.\n\nMoona · a product of Sports DNA Ltd · support@moona.ng`;
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1B0838;max-width:520px;margin:auto;padding:24px"><h1 style="font-size:24px">${subject} 🌙</h1><p style="font-size:16px;line-height:1.5">You asked us to tell you when Moona opened in ${city.name}. It's here.</p><p><a href="${site}" style="display:inline-block;background:#FF1F8E;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px">See what's on</a></p><p style="font-size:12.5px;color:#7A6A99">You're getting this one email because you asked to be notified. We won't add you to any mailing list.<br>Moona is a product of Sports DNA Ltd · support@moona.ng</p></div>`;
  const sent = await sendBatch(rows.map((r) => ({ to: r.email, subject, html, text })));
  if (sent) await svc.from("city_waitlist").update({ notified_at: new Date().toISOString() }).in("id", rows.slice(0, sent).map((r) => r.id));
  done("cities");
  return sent ? { ok: true, note: `Emailed ${sent} ${sent === 1 ? "person" : "people"}.` } : { ok: false, error: "Emails didn't send. Check the Resend settings." };
}

// ---------- moderation (Terms T9, T10) ----------
/** Take an event down: hidden from What's on, its link shows "not found", no RSVPs. The host still sees it, marked removed. */
export async function takeDownEvent(ref: string, reason: string): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const slug = slugFrom(ref);
  const why = String(reason || "").trim().slice(0, 300);
  if (!why) return { ok: false, error: "Give a short reason (the host sees it)." };
  const { data, error } = await a.db.from("events").update({ status: "removed", removed_reason: why, featured: false }).eq("slug", slug).neq("status", "removed").select("title").maybeSingle();
  if (error) return { ok: false, error: "Couldn't save that." };
  if (!data) return { ok: false, error: "No live event has that link." };
  revalidatePath(`/e/${slug}`); revalidatePath("/"); done("moderation");
  return { ok: true, note: `Taken down: ${data.title}` };
}
export async function restoreEvent(slug: string): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const { data, error } = await a.db.from("events").update({ status: "published", removed_reason: null }).eq("slug", slugFrom(slug)).eq("status", "removed").select("title").maybeSingle();
  if (error || !data) return { ok: false, error: "Couldn't restore that event." };
  revalidatePath(`/e/${slugFrom(slug)}`); revalidatePath("/"); done("moderation");
  return { ok: true, note: `Restored: ${data.title}` };
}
/** Suspend a host by their sign-in email: no new events, no ticket sales. Their existing events stay unless taken down. */
export async function setSuspended(email: string, on: boolean, reason = ""): Promise<R> {
  const a = await requireAdmin(); if ("error" in a) return { ok: false, error: a.error };
  const { data: uid } = await a.db.rpc("admin_user_by_email", { e: String(email || "").slice(0, 200) });
  if (!uid) return { ok: false, error: "No account uses that email." };
  if (on && !String(reason).trim()) return { ok: false, error: "Give a short reason (the host sees it)." };
  const { error } = await a.db.from("profiles").update(on ? { suspended_at: new Date().toISOString(), suspended_reason: String(reason).trim().slice(0, 300) } : { suspended_at: null, suspended_reason: null }).eq("id", uid);
  if (error) return { ok: false, error: "Couldn't save that." };
  done("moderation");
  return { ok: true, note: on ? `Suspended ${email}` : `Unsuspended ${email}` };
}
