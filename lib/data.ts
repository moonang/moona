import "server-only";
import { createHmac } from "node:crypto";
import { rsvpEmail, sendEmail } from "@/lib/email";
import { adminClient, isDemo } from "./supabase/server";
import { DEMO_EVENTS } from "./demo";
import type { EventVM, Pass } from "./types";
import { FREE_GUEST_CAP, categoryOf, type Category } from "./core";

// ---------- mapping from database rows ----------
function toVM(e: any, counts?: { going: number; maybe: number; held?: number }): EventVM {
  const pro = e.profiles?.pro_until && new Date(e.profiles.pro_until).getTime() > Date.now();
  const guestCap = e.boosted || pro ? 100000 : FREE_GUEST_CAP;
  return {
    id: e.id, slug: e.slug, kind: e.kind, visibility: e.visibility, category: categoryOf(e), title: e.title, host: e.host_name, about: e.about,
    start: e.starts_at, mins: e.duration_min, tz: e.tz, mode: e.mode, venue: e.venue, area: e.area, hide: e.hide_address,
    approval: e.approval, plus: e.allow_plus, maxPlus: e.max_plus, capacity: e.capacity, cur: e.currency, cert: e.certificate,
    cpd: Number(e.cpd_hours) || 0, sponsors: e.sponsors || [],
    tiers: (e.ticket_tiers || []).sort((a: any, b: any) => a.position - b.position).map((t: any) => ({ id: t.id, name: t.name, price: t.price })),
    questions: (e.event_questions || []).sort((a: any, b: any) => a.position - b.position).map((q: any) => ({ id: q.id, label: q.label, is_child: q.is_child })),
    bring: (e.bring_items || []).sort((a: any, b: any) => a.position - b.position)
      .map((b: any) => ({ id: b.id, item: b.item, takenBy: b.rsvps?.name ? String(b.rsvps.name).split(" ")[0] : null })),
    going: counts?.going ?? 0, maybe: counts?.maybe ?? 0, held: counts?.held ?? 0, guestCap, flyer: e.flyer_url || null, brandingOff: !!(pro && e.hide_branding),
    ticketUrl: e.ticket_url || null, refundNote: e.refund_note || null, cancelled: e.status === "cancelled", ended: Date.parse(e.starts_at) + (e.duration_min || 0) * 60e3 < Date.now(),
  };
}
const EVENT_SELECT = "*, profiles!events_owner_id_fkey(pro_until), ticket_tiers(*), event_questions(*), bring_items(*, rsvps(name))";

async function countsFor(ids: string[]) {
  if (!ids.length) return {} as Record<string, { going: number; maybe: number; held: number }>;
  const { data } = await adminClient().from("event_counts").select("*").in("event_id", ids);
  return Object.fromEntries((data || []).map((c: any) => [c.event_id, { going: c.going, maybe: c.maybe, held: c.held ?? 0 }]));
}

// ---------- reads ----------
/** Public, approved events for What's on, optionally for one category. */
export async function getPublicEvents(category?: Category, city = "lagos"): Promise<EventVM[]> {
  if (isDemo()) return DEMO_EVENTS.filter((e) => e.visibility === "public" && city === "lagos" && Date.parse(e.start) > Date.now() && (!category || e.category === category)).sort((a, b) => a.start.localeCompare(b.start));
  let q = adminClient().from("events").select(EVENT_SELECT)
    .eq("visibility", "public").eq("status", "published").eq("listing_status", "approved")
    // Listings come off What's on automatically the moment the event starts (decided 4 Dec 2026), checked on every load.
    .gt("starts_at", new Date().toISOString());
  if (category) q = q.eq("category", category);
  q = q.eq("city", city);
  const { data, error } = await q.order("featured", { ascending: false }).order("starts_at").limit(60);
  if (error) throw error;
  const counts = await countsFor((data || []).map((e) => e.id));
  return (data || []).map((e) => toVM(e, counts[e.id]));
}

/** Private events are reachable only through their exact link, never listed. */
export async function getEventBySlug(slug: string): Promise<EventVM | null> {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  if (isDemo()) return DEMO_EVENTS.find((e) => e.slug === slug) || null;
  const { data } = await adminClient().from("events").select(EVENT_SELECT).eq("slug", slug).in("status", ["published", "cancelled"]).maybeSingle();
  if (!data) return null;
  const counts = await countsFor([data.id]);
  return toVM(data, counts[data.id]);
}

// ---------- guest RSVP ----------
export type RsvpInput = {
  slug: string; rsvp: "going" | "maybe"; name: string; phone?: string; email: string; tierId?: string; plus?: number;
  answers?: Record<string, string>; guardianConsent?: boolean;
  /** Paid tickets: the guest ticked that they agree to the Terms and the refund terms shown. */
  agreedTerms?: boolean;
  /** Hidden field people never see; bots fill it in. */
  website?: string;
  /** Set by the server action from the request, never by the browser. */
  ip?: string;
};
export type RsvpResult = { ok: true; token: string; demoPass?: Pass; payUrl?: string } | { ok: false; error: string };

/** Generous on purpose: offices and Nigerian mobile networks put many real people behind one IP address. */
const LIMITS = { perIpPerEvent10Min: 25, perIpPerHour: 80, perEmailPerHour: 10 };
/** One-way hash of an IP with a key that changes daily, so it can't be turned back into an address or tracked across days. */
function ipKey(ip: string) {
  const secret = process.env.RATE_LIMIT_SALT || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "moona";
  return createHmac("sha256", secret).update(`${new Date().toISOString().slice(0, 10)}|${ip.trim().slice(0, 64)}`).digest("hex").slice(0, 32);
}
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[a-z]{2,}$/i;
const clean = (s: unknown, max = 200) => String(s ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
const newCode = () => "MNA-" + Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("") +
  Array.from(crypto.getRandomValues(new Uint8Array(2))).map((b) => "23456789"[b % 8]).join("");

export async function createRsvp(input: RsvpInput): Promise<RsvpResult> {
  if (input.website) return { ok: false, error: "Something went wrong. Please try again." };   // honeypot: only bots fill it
  const ev = await getEventBySlug(clean(input.slug, 60));
  if (!ev) return { ok: false, error: "This event no longer exists." };
  if (ev.cancelled) return { ok: false, error: "This event has been cancelled, so RSVPs are closed." };
  if (ev.ended) return { ok: false, error: "This event has ended, so RSVPs are closed." };
  const name = clean(input.name, 120), phone = clean(input.phone, 30), email = clean(input.email, 254).toLowerCase();
  if (name.length < 2) return { ok: false, error: "Add your name so the host knows who's coming." };
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Add a valid email address so we can send your confirmation." };
  if (phone && phone.replace(/\D/g, "").length < 7) return { ok: false, error: "That WhatsApp number looks too short. Check it, or leave it blank." };
  const maybe = input.rsvp === "maybe";
  const tier = ev.tiers.find((t) => t.id === input.tierId) || ev.tiers[0];
  const plus = ev.plus && !maybe ? Math.max(0, Math.min(ev.maxPlus, Math.floor(Number(input.plus) || 0))) : 0;
  const answers: Record<string, string> = {};
  if (!maybe) for (const q of ev.questions) answers[q.label] = clean(input.answers?.[q.id], 300);
  const needsConsent = !maybe && ev.questions.some((q) => q.is_child);
  if (needsConsent && !input.guardianConsent) return { ok: false, error: "Please confirm you're the child's parent or guardian and agree to share their details." };
  const paid = !maybe && !!tier && tier.price > 0;
  if (paid && input.agreedTerms !== true) return { ok: false, error: "Please tick to agree to the Terms and the refund policy before paying." };
  if (paid && ev.approval) return { ok: false, error: "This event takes requests, so tickets can't be bought here. Contact the host." };
  if (paid && ev.cur !== "NGN") return { ok: false, error: "Paying for tickets in this currency isn't available yet. Contact the host." };
  // Spots being paid for right now (held 45 minutes) count as taken, so a paid guest is never turned away after paying.
  const taken = ev.going + (ev.held || 0);
  if (!maybe && taken + 1 + plus > ev.capacity) return { ok: false, error: "Sorry, this event is now full." };
  if (!maybe && taken + 1 + plus > ev.guestCap) return { ok: false, error: "This event has reached its guest limit. Let the host know: they can lift it with Moona Pro or an Event Boost." };

  // Spam limits (live database only). One reply per email per event: a repeat gets their pass re-sent instead.
  const ipHash = input.ip ? ipKey(input.ip) : null;
  if (!isDemo()) {
    const db = adminClient(), hourAgo = new Date(Date.now() - 3600e3).toISOString(), tenMinAgo = new Date(Date.now() - 600e3).toISOString();
    const { data: dup } = await db.from("rsvps").select("id, name, status, code, manage_token, plus").eq("event_id", ev.id).eq("email", email).neq("status", "cancelled").limit(1).maybeSingle();
    if (dup?.status === "unpaid") {
      // They started paying before and didn't finish: carry on with the same registration and a fresh payment link.
      if (!paid) { await db.from("rsvps").update({ status: "cancelled", payment_status: "none" }).eq("id", dup.id); }
      else {
        await db.from("rsvps").update({ tier_id: tier!.id, plus, answers, name, phone: phone || null, created_at: new Date().toISOString() }).eq("id", dup.id);
        return payFor(ev, dup.id, dup.manage_token, name, email, tier!.price * (1 + plus));
      }
    } else if (dup) {
      const m = rsvpEmail(ev, { name: dup.name, status: dup.status, code: dup.code, token: dup.manage_token, plus: dup.plus });
      await sendEmail(email, m.subject, m.html, m.text);
      return { ok: false, error: "You've already replied with this email, so we've emailed your pass again. Check your inbox (and spam)." };
    }
    const checks = await Promise.all([
      ipHash ? db.from("rsvps").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).eq("event_id", ev.id).gte("created_at", tenMinAgo) : null,
      ipHash ? db.from("rsvps").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo) : null,
      db.from("rsvps").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", hourAgo),
    ]);
    const [ipEvent, ipAll, emailAll] = checks.map((c) => c?.count ?? 0);
    if (ipEvent >= LIMITS.perIpPerEvent10Min || ipAll >= LIMITS.perIpPerHour || emailAll >= LIMITS.perEmailPerHour)
      return { ok: false, error: "Lots of replies are coming from your connection right now. Please wait a few minutes and try again." };
  }

  const status = maybe ? "maybe" : paid ? "unpaid" : ev.approval ? "pending" : "going";
  const code = newCode();

  if (isDemo()) {
    const token = crypto.randomUUID();
    return { ok: true, token, demoPass: { token, code, name, plus, status: status === "unpaid" ? "going" : status, tierName: tier?.name || "Guest", price: tier?.price || 0, paymentStatus: paid ? "pending" : "none", event: ev } };
  }
  const { data, error } = await adminClient().from("rsvps").insert({
    event_id: ev.id, tier_id: tier?.id ?? null, name, phone: phone || null, email, plus, status, answers,
    guardian_consent_at: needsConsent ? new Date().toISOString() : null, code, payment_status: paid ? "pending" : "none", ip_hash: ipHash,
  }).select("manage_token").single();
  if (error) return { ok: false, error: "Something went wrong saving your RSVP. Please try again." };
  if (paid) {
    const { data: row } = await adminClient().from("rsvps").select("id").eq("manage_token", data.manage_token).single();
    return payFor(ev, row!.id, data.manage_token, name, email, tier!.price * (1 + plus));
  }
  // Confirmation email. Paid tickets get theirs from the payment webhook instead, once payment clears.
  if (!paid) {
    const m = rsvpEmail(ev, { name, status, code, token: data.manage_token, plus });
    if (await sendEmail(email, m.subject, m.html, m.text))
      await adminClient().from("rsvps").update({ confirmation_sent_at: new Date().toISOString() }).eq("manage_token", data.manage_token);
  }
  return { ok: true, token: data.manage_token };
}

/** Sends a guest with a paid ticket to Monnify. If that can't start, the held spot is released. */
async function payFor(ev: EventVM, rsvpId: string, token: string, name: string, email: string, amount: number): Promise<RsvpResult> {
  const { paymentsReady } = await import("./monnify");
  const { startTicket } = await import("./payments");
  const release = () => adminClient().from("rsvps").update({ status: "cancelled", payment_status: "none" }).eq("id", rsvpId);
  if (!paymentsReady()) { await release(); return { ok: false, error: "Ticket payments are switching on soon. Please try again later." }; }
  const { data: e } = await adminClient().from("events").select("owner_id").eq("id", ev.id).single();
  try {
    const r = await startTicket({ rsvpId, eventId: ev.id, ownerId: e!.owner_id, title: ev.title, slug: ev.slug, name, email, amount });
    if ("error" in r) { await release(); return { ok: false, error: r.error! }; }
    return { ok: true, token, payUrl: r.url };
  } catch (err) {
    console.error("startTicket", (err as Error).message);
    await release();
    return { ok: false, error: "We couldn't reach the payment service. Please try again in a minute." };
  }
}

export async function getPass(token: string): Promise<Pass | null> {
  if (isDemo() || !/^[0-9a-f-]{36}$/.test(token)) return null;
  const { data } = await adminClient().from("rsvps").select("*, ticket_tiers(name, price), events(slug)").eq("manage_token", token).maybeSingle();
  if (!data) return null;
  const ev = await getEventBySlug(data.events.slug);
  if (!ev) return null;
  return { token, code: data.code, name: data.name, plus: data.plus, status: data.status, tierName: data.ticket_tiers?.name || "Guest",
    price: data.ticket_tiers?.price || 0, paymentStatus: data.payment_status, event: ev };
}

/** A guest with a pass says they'll bring an item. */
export async function claimBring(token: string, itemId: string): Promise<{ ok: boolean; error?: string }> {
  if (isDemo()) return { ok: true };
  const pass = await getPass(token);
  if (!pass || pass.status !== "going") return { ok: false, error: "RSVP first, then pick something to bring." };
  const db = adminClient();
  const { data: rsvp } = await db.from("rsvps").select("id").eq("manage_token", token).single();
  const { error } = await db.from("bring_items").update({ rsvp_id: rsvp!.id }).eq("id", itemId).eq("event_id", pass.event.id).is("rsvp_id", null);
  return error ? { ok: false, error: "Someone just took that one." } : { ok: true };
}

/** Guest cancels their own place by pass link. The place is freed for someone else; paid tickets are refunded via support. */
export async function cancelPlace(token: string): Promise<{ ok: boolean; error?: string }> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  const db = adminClient();
  const { data: r } = await db.from("rsvps").select("id, status, payment_status, events(slug, ends_at)").eq("manage_token", token).maybeSingle();
  if (!r) return { ok: false, error: "Pass not found." };
  if (r.payment_status === "paid") return { ok: false, error: "This is a paid ticket. To cancel and ask for a refund, email support@moona.ng with your ticket code." };
  if (!["going", "maybe", "pending"].includes(r.status)) return { ok: false, error: "This place is already cancelled." };
  if ((r as any).events?.ends_at && Date.parse((r as any).events.ends_at) < Date.now()) return { ok: false, error: "This event has ended." };
  const { error } = await db.from("rsvps").update({ status: "cancelled" }).eq("id", r.id);
  if (error) return { ok: false, error: "Couldn't cancel. Please try again." };
  return { ok: true };
}
