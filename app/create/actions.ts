"use server";
import { userClient, isDemo } from "@/lib/supabase/server";
import { clean, parseEventFields, type EventFields } from "@/lib/event-fields";
import { getCities } from "@/lib/cities";
import { FREE_GUEST_CAP, OVER_LIMIT_MSG } from "@/lib/core";
import { cleanTiers, anyPaid, type TierInput } from "@/lib/tiers";
import { paymentsReady, monnifyEnv } from "@/lib/monnify";

/** Can this host sell paid tickets right now? Checked when they leave the Tickets step, and again on publish. */
export async function sellCheckAction(approval: boolean, tz: string): Promise<{ ok: boolean; error?: string }> {
  if (isDemo()) return { ok: false, error: "Paid tickets need the live database." };
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  return sellProblem(db, user.id, approval, tz);
}
async function sellProblem(db: any, userId: string, approval: boolean, tz: string) {
  if (!paymentsReady()) return { ok: false, error: "Selling tickets on Moona is switching on soon. Keep tickets free for now." };
  if (approval) return { ok: false, error: "Paid tickets can't be combined with approving each guest. Turn approval off, or keep tickets free." };
  if (tz === "Europe/London") return { ok: false, error: "Paid tickets are in naira for now." };
  const { data: p } = await db.from("profiles").select("payout_subaccount, payout_env").eq("id", userId).maybeSingle();
  if (!p?.payout_subaccount || p.payout_env !== monnifyEnv()) return { ok: false, error: "Add your bank account first (Hosting → Get paid), so Monnify knows where to pay you." };
  return { ok: true };
}

export type CreateInput = EventFields & {
  repeat: "none" | "weekly" | "fortnightly" | "monthly"; repeatCount: number; questions: string[]; bring: string[]; tiers: TierInput[];
};
export type CreateResult = { ok: false; error: string } | { ok: true; slug: string };

const slugBase = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "event";
const suffix = () => Array.from(crypto.getRandomValues(new Uint8Array(4))).map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

/** Creates the event for the signed-in host. Every field is checked here; the database rules check again. */
export async function createEventAction(input: CreateInput): Promise<CreateResult> {
  if (isDemo()) return { ok: false, error: "Publishing switches on once Moona's database is connected." };
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again to publish." };

  const parsed = parseEventFields(input, user.id, await getCities());
  if ("error" in parsed) return { ok: false, error: parsed.error };
  const row = parsed.row;
  if (Date.parse(row.starts_at) < Date.now() - 3600e3) return { ok: false, error: "That date has already passed. Pick a date in the future." };
  const tc = cleanTiers(input.tiers);
  if ("error" in tc) return { ok: false, error: tc.error };
  if (anyPaid(tc.tiers)) { const sp = await sellProblem(db, user.id, row.approval, row.tz); if (!sp.ok) return { ok: false, error: sp.error! }; }
  const kind = row.kind as string;
  const questions = (input.questions || []).map((q) => clean(q, 200)).filter(Boolean).slice(0, 12);
  const bring = (input.bring || []).map((b) => clean(b, 120)).filter(Boolean).slice(0, 40);
  // Children's events: every guest question is treated as about a child (parent/guardian consent on RSVP; deleted 30 days after).
  const kidsEvent = kind === "playdate" || (kind === "birthday" && questions.some((q) => /child|\bkids?\b|\bage\b/i.test(q)));

  const { data: prof } = await db.from("profiles").select("pro_until, is_admin").eq("id", user.id).maybeSingle();
  const pro = !!prof?.pro_until && Date.parse(prof.pro_until) > Date.now();
  // Over 100 guests is paid: Moona Pro, or an Event Boost on this event (a new event can't be boosted yet).
  // The database refuses it too (guard_guest_limit), so this can't be skipped from the browser.
  if (row.capacity > FREE_GUEST_CAP && !pro && !prof?.is_admin) return { ok: false, error: OVER_LIMIT_MSG };

  // Repeating events are Moona Pro (the database also refuses them without Pro).
  let repeat: Record<string, any> = {};
  if (input.repeat && input.repeat !== "none") {
    // Guests can't see or choose sessions yet, so series are switched off until that part is built.
    return { ok: false, error: "Repeating events are coming soon. Create one event for now." };
    if (!pro) return { ok: false, error: "Repeating events come with Moona Pro." };
    if (!["weekly", "fortnightly", "monthly"].includes(input.repeat)) return { ok: false, error: "Choose how often it repeats." };
    repeat = { repeat_freq: input.repeat, repeat_count: Math.max(2, Math.min(52, Math.floor(+input.repeatCount) || 8)) };
  }

  let slug = "", eventId = "";
  for (let i = 0; i < 4 && !eventId; i++) {
    slug = `${slugBase(row.title)}-${suffix()}`;
    const { data, error } = await db.from("events").insert({ ...row, ...repeat, owner_id: user.id, slug }).select("id").single();
    if (data) eventId = data.id;
    else if (error && error.code !== "23505") {
      if (error.code === "P0001") return { ok: false, error: error.message };
      console.error("createEvent", error.code, error.message);
      return { ok: false, error: "We couldn't save your event. Please try again." };
    }
  }
  if (!eventId) return { ok: false, error: "We couldn't save your event. Please try again." };

  // Ticket types (free, or paid through Monnify once the host has a payout account).
  const extras = await Promise.all([
    db.from("ticket_tiers").insert(tc.tiers.map((t, position) => ({ event_id: eventId, name: t.name, price: t.price, position }))),
    questions.length ? db.from("event_questions").insert(questions.map((label, position) => ({ event_id: eventId, label, position, is_child: kidsEvent }))) : Promise.resolve({ error: null }),
    bring.length ? db.from("bring_items").insert(bring.map((item, position) => ({ event_id: eventId, item, position }))) : Promise.resolve({ error: null }),
  ]);
  const failed = extras.find((r) => r.error);
  if (failed?.error) {
    console.error("createEvent extras", failed.error.message);
    await db.from("events").delete().eq("id", eventId);   // don't leave half an event behind
    return { ok: false, error: "We couldn't save your event. Please try again." };
  }
  return { ok: true, slug };
}
