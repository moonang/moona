"use server";
import { userClient, isDemo } from "@/lib/supabase/server";
import { clean, parseEventFields, type EventFields } from "@/lib/event-fields";
import { getCities } from "@/lib/cities";

export type CreateInput = EventFields & {
  repeat: "none" | "weekly" | "fortnightly" | "monthly"; repeatCount: number; questions: string[]; bring: string[];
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
  const kind = row.kind as string;
  const questions = (input.questions || []).map((q) => clean(q, 200)).filter(Boolean).slice(0, 12);
  const bring = (input.bring || []).map((b) => clean(b, 120)).filter(Boolean).slice(0, 40);
  // Children's events: every guest question is treated as about a child (parent/guardian consent on RSVP; deleted 30 days after).
  const kidsEvent = kind === "playdate" || (kind === "birthday" && questions.some((q) => /child|\bkids?\b|\bage\b/i.test(q)));

  // Repeating events are Moona Pro (the database also refuses them without Pro).
  let repeat: Record<string, any> = {};
  if (input.repeat && input.repeat !== "none") {
    const { data: prof } = await db.from("profiles").select("pro_until").eq("id", user.id).maybeSingle();
    if (!prof?.pro_until || Date.parse(prof.pro_until) < Date.now()) return { ok: false, error: "Repeating events come with Moona Pro." };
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

  // Paid tickets on Moona switch on with payments (Monnify); until then every event has one free ticket
  // (and hosts can link to tickets sold elsewhere).
  const extras = await Promise.all([
    db.from("ticket_tiers").insert({ event_id: eventId, name: "Guest", price: 0, position: 0 }),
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
