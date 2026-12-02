"use server";
import { revalidatePath } from "next/cache";
import { userClient, isDemo } from "@/lib/supabase/server";
import { getEventBySlug } from "@/lib/data";
import { rsvpEmail, sendEmail, noticeEmail, sendBatch } from "@/lib/email";
import { parseEventFields, type EventFields } from "@/lib/event-fields";
import { getCities } from "@/lib/cities";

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
  const { data: g, error } = await db.from("rsvps").update(patch).eq("id", rsvpId).eq("event_id", ev.id)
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
  const { data: ev } = await db.from("events").select("id, kind, status, starts_at, duration_min, venue, mode, visibility").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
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

export async function updateEventAction(slug: string, fields: EventFields, notify: boolean, note: string): Promise<R & { emailed?: number; requeued?: boolean }> {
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
  const { error } = await db.from("events").update(row).eq("id", ev.id);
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
  revalidatePath(`/e/${slug}`); revalidatePath(`/host/${slug}`); revalidatePath("/host"); revalidatePath("/");
  return { ok: true, emailed };
}
