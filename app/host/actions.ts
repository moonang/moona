"use server";
import { revalidatePath } from "next/cache";
import { userClient, isDemo } from "@/lib/supabase/server";
import { getEventBySlug } from "@/lib/data";
import { rsvpEmail, sendEmail, noticeEmail, sendBatch, plainEmail } from "@/lib/email";
import { adminClient } from "@/lib/supabase/server";
import { money } from "@/lib/core";
import { parseEventFields, type EventFields } from "@/lib/event-fields";
import { getCities } from "@/lib/cities";
import { FREE_GUEST_CAP, OVER_LIMIT_MSG } from "@/lib/core";
import { cleanTiers, type TierInput } from "@/lib/tiers";
import { sellCheckAction } from "@/app/create/actions";

type R = { ok: boolean; error?: string };

/** Host approves, declines or checks in a guest. Row-level security limits this to the host's own events. */
export async function guestAction(slug: string, rsvpId: string, action: "approve" | "decline" | "checkin" | "undo-checkin"): Promise<R> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  if (!/^[0-9a-f-]{36}$/.test(rsvpId)) return { ok: false, error: "Guest not found." };
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: ev } = await db.from("events").select("id").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!ev) return { ok: false, error: "Event not found." };
  if (action === "approve") {   // respect the guest limit and the free plan's cap
    const vm = await getEventBySlug(slug);
    const { data: cur } = await db.from("rsvps").select("plus").eq("id", rsvpId).eq("event_id", ev.id).maybeSingle();
    if (vm && cur && vm.going + 1 + (cur.plus || 0) > Math.min(vm.capacity, vm.guestCap))
      return { ok: false, error: vm.going + 1 + (cur.plus || 0) > vm.capacity ? "That would go over your guest limit." : "You've reached the free plan's 100 guests. Event Boost or Moona Pro lifts it." };
  }
  const patch = action === "approve" ? { status: "going" } : action === "decline" ? { status: "declined" }
    : action === "checkin" ? { checked_in_at: new Date().toISOString() } : { checked_in_at: null };
  const { data: g, error } = await db.from("rsvps").update(patch).eq("id", rsvpId).eq("event_id", ev.id).neq("status", "unpaid")
    .select("name, email, code, manage_token, plus, status").maybeSingle();
  if (error || !g) return { ok: false, error: "Couldn't update that guest." };
  if (action === "approve" && g.email) {   // tell the guest they're in, with their pass
    const vm = await getEventBySlug(slug);
    if (vm) { const m = rsvpEmail(vm, { name: g.name, status: "going", code: g.code, token: g.manage_token, plus: g.plus }); await sendEmail(g.email, m.subject, m.html, m.text); }
  }
  revalidatePath(`/host/${slug}`);
  return { ok: true };
}

/** Moona admin approves or declines a public listing for What's on. The database also checks the caller is an admin. */
export async function listingAction(eventId: string, decision: "approved" | "rejected", note?: string): Promise<R> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  if (!/^[0-9a-f-]{36}$/.test(eventId)) return { ok: false, error: "Event not found." };
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { data: prof } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  if (!prof?.is_admin) return { ok: false, error: "Admins only." };
  const { error } = await db.from("events").update({ listing_status: decision, review_note: decision === "rejected" ? String(note || "").slice(0, 300) || null : null }).eq("id", eventId);
  if (error) return { ok: false, error: "Couldn't save that." };
  revalidatePath("/admin"); revalidatePath("/");
  return { ok: true };
}

// ---------- editing and cancelling ----------

async function ownEvent(slug: string) {
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: "Please sign in again." } as const;
  const { data: ev } = await db.from("events").select("id, title, kind, status, starts_at, duration_min, venue, mode, visibility, capacity, boosted").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!ev) return { error: "Event not found." } as const;
  return { db, user, ev } as const;
}

/** Guests to tell about a change: everyone still replying (going, waiting or maybe) who gave an email. */
async function emailGuests(db: any, eventId: string, slug: string, kind: "changed" | "cancelled", note: string) {
  const { data: guests } = await db.from("rsvps").select("name, email, manage_token").eq("event_id", eventId).in("status", ["going", "pending", "maybe"]).not("email", "is", null).limit(2000);
  const vm = await getEventBySlug(slug);
  if (!vm || !guests?.length) return 0;
  return sendBatch(guests.map((g: any) => ({ to: g.email, ...noticeEmail(vm, { name: g.name, token: g.manage_token }, kind, note) })));
}

export async function updateEventAction(slug: string, fields: EventFields, notify: boolean, note: string, tiers?: TierInput[]): Promise<R & { emailed?: number; requeued?: boolean }> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  const own = await ownEvent(slug);
  if ("error" in own) return { ok: false, error: own.error };
  const { db, user, ev } = own;
  if (ev.status === "cancelled") return { ok: false, error: "This event is cancelled, so it can't be edited." };
  const parsed = parseEventFields({ ...fields, kind: ev.kind }, user.id, await getCities());
  if ("error" in parsed) return { ok: false, error: parsed.error };
  const row = parsed.row;
  const moved = Date.parse(row.starts_at) !== Date.parse(ev.starts_at);
  if (moved && Date.parse(row.starts_at) < Date.now()) return { ok: false, error: "The new date has already passed." };
  const vm = await getEventBySlug(slug);
  if (vm && row.capacity < vm.going) return { ok: false, error: `You already have ${vm.going} going, so the guest limit can't be lower than that.` };
  // Raising the limit above 100 is paid (Pro, or this event Boosted). Lowering it, or leaving it as it was, is always fine.
  if (row.capacity > FREE_GUEST_CAP && row.capacity > ev.capacity && !ev.boosted) {
    const { data: prof } = await db.from("profiles").select("pro_until, is_admin").eq("id", user.id).maybeSingle();
    const pro = !!prof?.pro_until && Date.parse(prof.pro_until) > Date.now();
    if (!pro && !prof?.is_admin) return { ok: false, error: OVER_LIMIT_MSG };
  }
  // Ticket types: check before saving anything, so a refused ticket change doesn't leave half an edit.
  let tierPlan: Awaited<ReturnType<typeof planTiers>> | null = null;
  if (tiers) {
    tierPlan = await planTiers(db, ev.id, tiers, row.approval, row.tz);
    if ("error" in tierPlan) return { ok: false, error: tierPlan.error };
  } else {
    const { data: paidTiers } = await db.from("ticket_tiers").select("id").eq("event_id", ev.id).gt("price", 0).limit(1);
    if (paidTiers?.length && row.approval) return { ok: false, error: "This event sells tickets, so it can't also need your approval for each guest." };
    if (paidTiers?.length && row.currency !== "NGN") return { ok: false, error: "Paid tickets are in naira, so this event can't use the London time zone." };
  }
  const { error } = await db.from("events").update(row).eq("id", ev.id);
  if (error?.code === "P0001") return { ok: false, error: error.message };
  if (!error && tierPlan && !("error" in tierPlan)) {
    const te = await applyTiers(db, ev.id, tierPlan);
    if (te) return { ok: false, error: te };
  }
  if (error) { console.error("updateEvent", error.message); return { ok: false, error: "We couldn't save your changes. Please try again." }; }
  const important = moved || row.duration_min !== ev.duration_min || row.venue !== ev.venue || row.mode !== ev.mode;
  const emailed = notify && important ? await emailGuests(db, ev.id, slug, "changed", String(note || "").trim().slice(0, 500)) : 0;
  revalidatePath(`/e/${slug}`); revalidatePath(`/host/${slug}`); revalidatePath("/host"); revalidatePath("/");
  return { ok: true, emailed, requeued: ev.visibility === "private" && row.visibility === "public" };
}

export async function cancelEventAction(slug: string, note: string): Promise<R & { emailed?: number }> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  const own = await ownEvent(slug);
  if ("error" in own) return { ok: false, error: own.error };
  const { db, ev } = own;
  if (ev.status === "cancelled") return { ok: true, emailed: 0 };
  const { error } = await db.from("events").update({ status: "cancelled", cancelled_at: new Date().toISOString() }).eq("id", ev.id);
  if (error) return { ok: false, error: "We couldn't cancel it. Please try again." };
  const emailed = await emailGuests(db, ev.id, slug, "cancelled", String(note || "").trim().slice(0, 500));
  // Paid tickets: guests are owed refunds (Refund Policy R2). Tell the Moona team at once, with the list, so nothing is missed.
  const { data: paid } = await db.from("payments").select("reference, amount, email, paid_at").eq("event_id", ev.id).eq("kind", "ticket").eq("status", "paid");
  if (paid?.length) {
    // Guests who paid: the host owes a full refund within 7 business days (Refund Policy R2, R3).
    const title = own.ev.title || slug;
    await sendBatch(paid.filter((p: any) => p.email).map((p: any) => ({ to: p.email, ...plainEmail(`Refund due: ${title}`, [
      `${title} has been cancelled. You paid ${money(p.amount)} for your ticket (reference ${p.reference}).`,
      "Under Moona's Refund Policy the host owes you a full refund, to be paid within 7 business days. The host has been reminded.",
      "If you haven't been refunded by then, email support@moona.ng with your reference and we'll step in.",
    ]) })));
    // The host: what they owe, and by when.
    if (own.user.email) {
      const total = paid.reduce((t: number, p: any) => t + p.amount, 0);
      const m = plainEmail(`Refunds you owe: ${title}`, [
        `You cancelled ${title}. ${paid.length} guest${paid.length === 1 ? "" : "s"} paid ${money(total)} in total for tickets.`,
        "Please refund each of them in full within 7 business days (Terms T5.6, Refund Policy R2 and R3). Then mark each one as refunded on your guest list at moona.ng/host, so they get a confirmation.",
        "Sports DNA will return its own fee on these tickets to you once the refunds are done. Questions: support@moona.ng.",
      ]);
      await sendEmail(own.user.email, m.subject, m.html, m.text);
    }
    const lines = paid.map((p: any) => `${p.reference}  ₦${p.amount.toLocaleString("en-GB")}  ${p.email}`).join("\n");
    await sendEmail(process.env.EMAIL_REPLY_TO || "support@moona.ng", `Refunds needed: cancelled event "${own.ev.title || slug}"`,
      `<p>The host cancelled <b>${slug}</b>. ${paid.length} paid ticket(s) need refunds under the Refund Policy:</p><pre>${lines.replace(/[<>&]/g, "")}</pre>`,
      `The host cancelled ${slug}. ${paid.length} paid ticket(s) need refunds:\n${lines}`);
  }
  revalidatePath(`/e/${slug}`); revalidatePath(`/host/${slug}`); revalidatePath("/host"); revalidatePath("/");
  return { ok: true, emailed, paidTickets: paid?.length || 0 } as any;
}


// ---------- ticket types on an existing event ----------
type TierPlan = { keep: { id: string; name: string; price: number; position: number }[]; add: { name: string; price: number; position: number }[]; remove: string[] };
/** Works out the change to an event's ticket types. Types with sales keep their price and can't be removed. */
async function planTiers(db: any, eventId: string, input: TierInput[], approval: boolean, tz: string): Promise<TierPlan | { error: string }> {
  const tc = cleanTiers(input);
  if ("error" in tc) return { error: tc.error };
  const { data: cur } = await db.from("ticket_tiers").select("id, name, price").eq("event_id", eventId);
  const { data: used } = await db.from("rsvps").select("tier_id").eq("event_id", eventId).not("status", "in", "(cancelled,declined)").not("tier_id", "is", null);
  const sold = new Set((used || []).map((r: any) => r.tier_id));
  const byId = new Map((cur || []).map((t: any) => [t.id, t]));
  const plan: TierPlan = { keep: [], add: [], remove: [] };
  let newPaid = false;
  for (const [position, t] of tc.tiers.entries()) {
    const old: any = t.id ? byId.get(t.id) : null;
    if (old) {
      if (sold.has(old.id) && old.price !== t.price) return { error: `"${old.name}" already has guests, so its price can't change. Add a new ticket type instead.` };
      if (t.price > 0 && t.price !== old.price) newPaid = true;
      plan.keep.push({ id: old.id, name: t.name, price: t.price, position });
    } else { if (t.price > 0) newPaid = true; plan.add.push({ name: t.name, price: t.price, position }); }
  }
  for (const t of cur || []) if (!plan.keep.some((k) => k.id === t.id)) {
    if (sold.has(t.id)) return { error: `"${t.name}" has guests on it, so it can't be removed.` };
    plan.remove.push(t.id);
  }
  const anyPaidNow = [...plan.keep, ...plan.add].some((t) => t.price > 0);
  if (anyPaidNow && tz === "Europe/London") return { error: "Paid tickets are in naira, so this event can't use the London time zone." };
  if (anyPaidNow && approval) return { error: "Paid tickets can't be combined with approving each guest. Turn approval off, or keep tickets free." };
  if (newPaid) { const c = await sellCheckAction(approval, tz); if (!c.ok) return { error: c.error || "Paid tickets aren't available yet." }; }
  return plan;
}
async function applyTiers(db: any, eventId: string, plan: TierPlan) {
  for (const k of plan.keep) { const { error } = await db.from("ticket_tiers").update({ name: k.name, price: k.price, position: k.position }).eq("id", k.id).eq("event_id", eventId); if (error) return error.code === "P0001" ? error.message : "Couldn't save the ticket types."; }
  if (plan.add.length) { const { error } = await db.from("ticket_tiers").insert(plan.add.map((a) => ({ ...a, event_id: eventId }))); if (error) return error.code === "P0001" ? error.message : "Couldn't save the ticket types."; }
  if (plan.remove.length) await db.from("ticket_tiers").delete().in("id", plan.remove).eq("event_id", eventId);
  return null;
}


// ---------- refunds the host has paid ----------
/** The host records that they have refunded a paid guest (all or part, e.g. less a cancellation charge).
 *  The guest's place is released and they get a confirmation email. Moona doesn't move the money: the host pays it. */
export async function markRefundedAction(slug: string, rsvpId: string, amount: number): Promise<R> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  if (!/^[0-9a-f-]{36}$/.test(rsvpId)) return { ok: false, error: "Guest not found." };
  const own = await ownEvent(slug);
  if ("error" in own) return { ok: false, error: own.error };
  const { db, ev } = own;
  const { data: g } = await db.from("rsvps").select("id, name, email, payment_status, amount_paid").eq("id", rsvpId).eq("event_id", ev.id).maybeSingle();
  if (!g || g.payment_status !== "paid") return { ok: false, error: "Only paid tickets can be marked refunded." };
  const amt = Math.floor(Number(amount));
  if (!(amt > 0 && amt <= g.amount_paid)) return { ok: false, error: `Enter an amount from ₦1 to ${money(g.amount_paid)}.` };
  const now = new Date().toISOString();
  const admin = adminClient();
  const { error } = await admin.from("rsvps").update({ payment_status: "refunded", status: "cancelled", refunded_amount: amt, refunded_at: now }).eq("id", g.id).eq("payment_status", "paid");
  if (error) return { ok: false, error: "Couldn't save that. Please try again." };
  await admin.from("payments").update({ status: "refunded" }).eq("rsvp_id", g.id).eq("status", "paid");
  if (g.email) {
    const kept = g.amount_paid - amt;
    const m = plainEmail(`Refund recorded: ${ev.title}`, [
      `Hi ${g.name}, the host of ${ev.title} has recorded a refund of ${money(amt)} to you${kept ? ` (your ticket was ${money(g.amount_paid)}; ${money(kept)} kept as a cancellation charge)` : ""}.`,
      "It should reach your account within 7 business days of being agreed. If it doesn't, or the charge doesn't look right, email support@moona.ng.",
    ]);
    await sendEmail(g.email, m.subject, m.html, m.text);
  }
  revalidatePath(`/host/${slug}`); revalidatePath(`/e/${slug}`);
  return { ok: true };
}
