import "server-only";
import { adminClient } from "@/lib/supabase/server";
import { BOOST_PRICE_NGN, PRO_LIST_PRICE_NGN, PRO_PRICE_NGN, TICKET_FEE_FREE, TICKET_FEE_PRO } from "@/lib/core";
import { getTransaction, initTransaction, monnifyEnv, type MonnifyTxn } from "@/lib/monnify";
import { getEventBySlug } from "@/lib/data";
import { rsvpEmail, sendEmail, receiptEmail } from "@/lib/email";
import { TERMS_VERSION } from "@/lib/legal";

/**
 * Moona's payments. One rule runs through all of it: something is only switched on (a Boost, Pro, a guest's pass)
 * after Moona's server has asked Monnify directly and Monnify says it's paid. The browser and the webhook body only
 * tell us *when* to ask. `fulfil()` is safe to run any number of times for the same payment.
 */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://moona.ng").replace(/\/+$/, "");
const PRO_DAYS = 365;

export const newReference = (kind: "boost" | "pro" | "ticket") =>
  `MNA-${kind.toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("")}`;
const returnUrl = (ref: string) => `${SITE}/pay/return?ref=${encodeURIComponent(ref)}`;

const isPro = (p: { pro_until?: string | null } | null) => !!p?.pro_until && Date.parse(p.pro_until) > Date.now();

/** What this host pays for a year of Pro today: their locked early price, the introductory price while the first 500 last, or the usual price. */
export async function proPriceFor(userId: string) {
  const db = adminClient();
  const { data: me } = await db.from("profiles").select("pro_price_ngn, pro_price_locked_until").eq("id", userId).maybeSingle();
  if (me?.pro_price_locked_until && Date.parse(me.pro_price_locked_until) > Date.now() && me.pro_price_ngn) return { price: me.pro_price_ngn, locked: true, early: true };
  const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).not("pro_price_locked_until", "is", null);
  return (count ?? 0) < 500 ? { price: PRO_PRICE_NGN, locked: false, early: true, left: 500 - (count ?? 0) } : { price: PRO_LIST_PRICE_NGN, locked: false, early: false };
}

type Who = { id: string; email: string; name: string };

export async function startBoost(who: Who, eventId: string) {
  const db = adminClient();
  const { data: ev } = await db.from("events").select("id, slug, title, owner_id, boosted, status, ends_at").eq("id", eventId).maybeSingle();
  if (!ev || ev.owner_id !== who.id) return { error: "Event not found." } as const;
  if (ev.boosted) return { error: "This event is already Boosted." } as const;
  if (ev.status === "cancelled") return { error: "This event is cancelled." } as const;
  if (ev.ends_at && Date.parse(ev.ends_at) < Date.now()) return { error: "This event has ended." } as const;
  const reference = newReference("boost");
  await db.from("payments").insert({ reference, kind: "boost", user_id: who.id, event_id: ev.id, email: who.email, amount: BOOST_PRICE_NGN, moona_fee: BOOST_PRICE_NGN, terms_version: TERMS_VERSION });
  const t = await initTransaction({ amount: BOOST_PRICE_NGN, reference, description: `Moona Event Boost: ${ev.title}`, customerName: who.name || who.email, customerEmail: who.email, redirectUrl: returnUrl(reference), meta: { kind: "boost", event: ev.slug } });
  await db.from("payments").update({ monnify_ref: t.transactionReference }).eq("reference", reference);
  return { url: t.checkoutUrl } as const;
}

export async function startPro(who: Who) {
  const db = adminClient();
  const { price } = await proPriceFor(who.id);
  const reference = newReference("pro");
  await db.from("payments").insert({ reference, kind: "pro", user_id: who.id, email: who.email, amount: price, moona_fee: price, terms_version: TERMS_VERSION });
  const t = await initTransaction({ amount: price, reference, description: "Moona Pro: one year", customerName: who.name || who.email, customerEmail: who.email, redirectUrl: returnUrl(reference), meta: { kind: "pro" } });
  await db.from("payments").update({ monnify_ref: t.transactionReference }).eq("reference", reference);
  return { url: t.checkoutUrl } as const;
}

/** Guest checkout for a paid ticket. The registration already exists as 'unpaid' (held 45 minutes). */
export async function startTicket(p: { rsvpId: string; eventId: string; ownerId: string; title: string; slug: string; name: string; email: string; amount: number }) {
  const db = adminClient();
  const { data: host } = await db.from("profiles").select("payout_subaccount, payout_env, pro_until, suspended_at").eq("id", p.ownerId).maybeSingle();
  if (host?.suspended_at) return { error: "Tickets for this event can't be bought right now. Please contact the host." } as const;
  if (!host?.payout_subaccount || host.payout_env !== monnifyEnv()) return { error: "The host hasn't finished setting up payments yet, so tickets can't be bought right now. Please let them know." } as const;
  const feeRate = isPro(host) ? TICKET_FEE_PRO : TICKET_FEE_FREE;
  const fee = Math.round(p.amount * feeRate);
  const reference = newReference("ticket");
  await db.from("payments").insert({ reference, kind: "ticket", event_id: p.eventId, rsvp_id: p.rsvpId, email: p.email, amount: p.amount, moona_fee: fee, terms_version: TERMS_VERSION });
  await db.from("rsvps").update({ payment_ref: reference }).eq("id", p.rsvpId);
  const t = await initTransaction({
    amount: p.amount, reference, description: `Ticket: ${p.title}`, customerName: p.name, customerEmail: p.email, redirectUrl: returnUrl(reference),
    // The host's share goes straight to their bank; Moona keeps its fee. The host bears Monnify's processing charge (decided: "applies on top").
    split: { subAccountCode: host.payout_subaccount, splitPercentage: Math.round((1 - feeRate) * 1000) / 10, feeBearer: true, feePercentage: 100 },
    meta: { kind: "ticket", event: p.slug },
  });
  await db.from("payments").update({ monnify_ref: t.transactionReference }).eq("reference", reference);
  return { url: t.checkoutUrl } as const;
}

export type Outcome = { state: "paid" | "pending" | "failed" | "unknown"; kind?: "boost" | "pro" | "ticket"; slug?: string; passToken?: string; amount?: number };

/** Ask Monnify about a payment and, if it's paid, switch on what was bought. Idempotent. */
export async function fulfil(reference: string): Promise<Outcome> {
  if (!/^MNA-(BOOST|PRO|TICKET)-[A-Z0-9-]{6,60}$/.test(reference)) return { state: "unknown" };
  const db = adminClient();
  const { data: pay } = await db.from("payments").select("*, events(slug, title)").eq("reference", reference).maybeSingle();
  if (!pay) return { state: "unknown" };
  const base: Outcome = { state: "pending", kind: pay.kind, slug: pay.events?.slug, amount: pay.amount };
  const passToken = async () => pay.rsvp_id ? (await db.from("rsvps").select("manage_token").eq("id", pay.rsvp_id).maybeSingle()).data?.manage_token : undefined;
  if (pay.status === "paid") return { ...base, state: "paid", passToken: await passToken() };

  let txn: MonnifyTxn;
  try { txn = await getTransaction(reference); } catch (e) { console.error("monnify query", reference, (e as Error).message); return base; }
  const status = String(txn.paymentStatus || "").toUpperCase();
  const paidEnough = Number(txn.amountPaid) >= pay.amount;
  if ((status === "PAID" || status === "OVERPAID") && paidEnough) {
    // Claim the payment: only one caller gets the row back, so effects run once even if the webhook and the guest arrive together.
    const { data: won } = await db.from("payments").update({ status: "paid", paid_at: new Date().toISOString(), amount_paid: Number(txn.amountPaid), method: txn.paymentMethod || null, monnify_ref: txn.transactionReference || pay.monnify_ref })
      .eq("reference", reference).neq("status", "paid").select("id").maybeSingle();
    if (won) await applyEffect(pay);
    return { ...base, state: "paid", passToken: await passToken() };
  }
  if (["FAILED", "EXPIRED", "CANCELLED", "REVERSED"].includes(status)) {
    await db.from("payments").update({ status: status === "CANCELLED" ? "cancelled" : status === "EXPIRED" ? "expired" : "failed" }).eq("reference", reference).eq("status", "pending");
    if (pay.rsvp_id) await db.from("rsvps").update({ status: "cancelled", payment_status: "none" }).eq("id", pay.rsvp_id).eq("status", "unpaid");   // free the held spot
    return { ...base, state: "failed" };
  }
  return base;   // PENDING, PARTIALLY_PAID: wait for Monnify
}

async function applyEffect(pay: any) {
  const db = adminClient();
  if (pay.kind === "boost" && pay.event_id) {
    await db.from("events").update({ boosted: true }).eq("id", pay.event_id);
  }
  // Boost and Pro are Sports DNA's own supplies: send a receipt showing the VAT included.
  if ((pay.kind === "boost" || pay.kind === "pro") && pay.email) {
    const what = pay.kind === "boost" ? `Event Boost${pay.events?.title ? `: ${pay.events.title}` : ""}` : "Moona Pro: one year";
    const m = receiptEmail({ what, amount: pay.amount, reference: pay.reference, paidAt: new Date() });
    await sendEmail(pay.email, m.subject, m.html, m.text);
  }
  if (pay.kind === "pro" && pay.user_id) {
    // First Pro purchase locks the early price (first 500 subscribers, two years).
    await db.rpc("claim_pro_price", { uid: pay.user_id, intro_price: PRO_PRICE_NGN, list_price: PRO_LIST_PRICE_NGN });
    const { data: p } = await db.from("profiles").select("pro_until").eq("id", pay.user_id).maybeSingle();
    const from = Math.max(Date.now(), p?.pro_until ? Date.parse(p.pro_until) : 0);   // renewing early adds a year to the end
    await db.from("profiles").update({ pro_until: new Date(from + PRO_DAYS * 864e5).toISOString() }).eq("id", pay.user_id);
  }
  if (pay.kind === "ticket" && pay.rsvp_id) {
    const { data: r } = await db.from("rsvps").update({ status: "going", payment_status: "paid", amount_paid: pay.amount, payment_ref: pay.reference })
      .eq("id", pay.rsvp_id).select("name, email, code, manage_token, plus, events(slug)").maybeSingle();
    if (r?.email) {
      const ev = await getEventBySlug((r as any).events.slug);
      if (ev) {
        const m = rsvpEmail(ev, { name: r.name, status: "going", code: r.code, token: r.manage_token, plus: r.plus });
        if (await sendEmail(r.email, m.subject, m.html, m.text)) await db.from("rsvps").update({ confirmation_sent_at: new Date().toISOString() }).eq("id", pay.rsvp_id);
      }
    }
  }
}
