"use server";
import { userClient, adminClient, isDemo } from "@/lib/supabase/server";
import { paymentsReady } from "@/lib/monnify";
import { startBoost, startPro } from "@/lib/payments";

const MUST_AGREE = "Please tick to agree to the Terms and Refund Policy first.";

type Go = { ok: true; url: string } | { ok: false; error: string };
const NOT_YET = "Online payment is switching on soon. Email support@moona.ng and we'll help.";

async function signedIn() {
  if (isDemo()) return null;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user?.email) return null;
  const { data: p } = await db.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return { id: user.id, email: user.email, name: p?.display_name || "" };
}

/** Host pays ₦10,000 to Boost one of their events. Returns Monnify's checkout link. */
export async function boostAction(slug: string, agreed: boolean): Promise<Go> {
  if (agreed !== true) return { ok: false, error: MUST_AGREE };
  const who = await signedIn(); if (!who) return { ok: false, error: "Please sign in again." };
  if (!paymentsReady()) return { ok: false, error: NOT_YET };
  const { data: ev } = await adminClient().from("events").select("id").eq("slug", String(slug).slice(0, 80)).eq("owner_id", who.id).maybeSingle();
  if (!ev) return { ok: false, error: "Event not found." };
  try { const r = await startBoost(who, ev.id); return "error" in r ? { ok: false, error: r.error! } : { ok: true, url: r.url }; }
  catch (e) { console.error("boost", (e as Error).message); return { ok: false, error: "We couldn't reach the payment service. Please try again in a minute." }; }
}

/** Host pays for a year of Moona Pro (or renews early: the year is added to the end). */
export async function proAction(agreed: boolean): Promise<Go> {
  if (agreed !== true) return { ok: false, error: MUST_AGREE };
  const who = await signedIn(); if (!who) return { ok: false, error: "Please sign in first." };
  if (!paymentsReady()) return { ok: false, error: NOT_YET };
  try { const r = await startPro(who); return { ok: true, url: r.url }; }
  catch (e) { console.error("pro", (e as Error).message); return { ok: false, error: "We couldn't reach the payment service. Please try again in a minute." }; }
}

/** 30 days of Moona Pro free, once per account, no card needed. */
export async function trialAction(): Promise<{ ok: boolean; error?: string }> {
  const who = await signedIn(); if (!who) return { ok: false, error: "Please sign in first." };
  const db = adminClient();
  const { data: p } = await db.from("profiles").select("pro_until, pro_trial_used_at").eq("id", who.id).maybeSingle();
  if (p?.pro_trial_used_at) return { ok: false, error: "You've already had your free trial." };
  if (p?.pro_until && Date.parse(p.pro_until) > Date.now()) return { ok: false, error: "You already have Moona Pro." };
  const now = Date.now();
  // Only if the trial hasn't been used (checked again in the update itself, so two quick clicks can't stack).
  const { data } = await db.from("profiles").update({ pro_until: new Date(now + 30 * 864e5).toISOString(), pro_trial_used_at: new Date(now).toISOString() })
    .eq("id", who.id).is("pro_trial_used_at", null).select("id").maybeSingle();
  return data ? { ok: true } : { ok: false, error: "You've already had your free trial." };
}
