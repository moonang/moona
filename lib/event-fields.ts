import "server-only";
import { KINDS, KIND_CAT, isCategory, zonedToIso } from "./core";
import type { City } from "./cities";

/** Fields a host fills in when creating or editing an event. */
export type EventFields = {
  kind: string; title: string; host: string; date: string; time: string; tz: string; mins: number;
  visibility: "public" | "private"; category: string; mode: "In person" | "Online"; venue: string; capacity: number;
  hide: boolean; approval: boolean; plus: boolean; maxPlus: number; cert: boolean; cpd: number; about: string;
  flyer: string | null; ticketUrl: string; city: string;
  /** The host's own refund policy for paid tickets (shown before guests pay). Empty = Moona's default policy. */
  refund?: string;
};

export const clean = (s: unknown, max: number) => String(s ?? "").replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max);
/** Time zones a host can pick: the live cities' own, plus London for UK-based hosts. */
export const tzOptions = (cities: City[]) => [...new Set([...cities.filter((c) => c.live).map((c) => c.tz), "Europe/London"])];
export const DURATIONS = [60, 90, 120, 180, 480, 960, 2880];

/** A ticket link on another site: https only, a real host name, no tricks. Returns "" for none, or null if invalid. */
export function cleanTicketUrl(raw: unknown): string | null {
  const s = clean(raw, 500);
  if (!s) return "";
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) || u.username || u.password) return null;
  const out = u.toString();
  return out.length <= 500 && !/[\s<>"]/.test(out) ? out : null;
}

/** Checks every field on the server and returns the database row (or a message for the host). */
export function parseEventFields(input: EventFields, userId: string, cities: City[]): { ok: true; row: Record<string, any> } | { ok: false; error: string } {
  const city = cities.find((c) => c.slug === input.city && c.live);
  if (!city) return { ok: false, error: "Choose one of the cities Moona is open in." };
  const kind = KINDS[input.kind] ? input.kind : "other";
  const title = clean(input.title, 120), host = clean(input.host, 120);
  if (title.length < 2) return { ok: false, error: "Give your event a name." };
  if (host.length < 2) return { ok: false, error: "Say who's hosting." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{2}:\d{2}$/.test(input.time)) return { ok: false, error: "Pick a date and start time." };
  const tz = tzOptions(cities).includes(input.tz) ? input.tz : city.tz;
  let startsAt: string;
  try { startsAt = zonedToIso(input.date, input.time, tz); } catch { return { ok: false, error: "That date doesn't look right." }; }
  if (Number.isNaN(Date.parse(startsAt))) return { ok: false, error: "That date doesn't look right." };
  if (Date.parse(startsAt) > Date.now() + 2 * 365 * 864e5) return { ok: false, error: "Pick a date within the next two years." };
  const mins = DURATIONS.includes(+input.mins) ? +input.mins : 120;
  const visibility = input.visibility === "public" ? "public" : "private";
  const category = isCategory(input.category) ? input.category : KIND_CAT[kind] || "social";
  const mode = input.mode === "Online" ? "Online" : "In person";
  const venue = clean(input.venue, 300) || (mode === "Online" ? "Link sent after RSVP" : "Address to follow");
  const parts = venue.split(",").map((s) => s.trim()).filter(Boolean);
  const area = mode === "Online" ? "Online" : parts.length > 1 ? parts.slice(-2).join(", ") : city.name;
  const capacity = Math.max(1, Math.min(100000, Math.floor(+input.capacity) || 30));
  const plus = !!input.plus, maxPlus = plus ? Math.max(1, Math.min(3, Math.floor(+input.maxPlus) || 1)) : 0;
  const cert = !!input.cert, cpd = cert ? Math.max(0, Math.min(99, Math.round((+input.cpd || 0) * 2) / 2)) : 0;
  const about = clean(input.about, 4000) || "More details soon.";
  const ticketUrl = cleanTicketUrl(input.ticketUrl);
  if (ticketUrl === null) return { ok: false, error: "That ticket link doesn't look right. Paste the full web address, starting https://" };

  // Flyers must be the host's own upload in Moona's storage, nothing from elsewhere.
  let flyer: string | null = null;
  if (input.flyer) {
    const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/flyers/${userId}/`;
    if (!input.flyer.startsWith(prefix) || !/^[\w./-]+$/.test(input.flyer.slice(prefix.length)) || input.flyer.includes("..")) return { ok: false, error: "Please upload the flyer again." };
    flyer = input.flyer;
  }
  return { ok: true, row: {
    kind, visibility, category, title, host_name: host, about, starts_at: startsAt, duration_min: mins, tz, mode, venue, area,
    hide_address: !!input.hide, approval: !!input.approval, allow_plus: plus, max_plus: maxPlus, capacity,
    // Paid tickets are naira only (Monnify); London events stay GBP and can only be free or link to tickets elsewhere.
    currency: tz === "Europe/London" ? "GBP" : "NGN", certificate: cert, cpd_hours: cpd, flyer_url: flyer, ticket_url: ticketUrl || null, city: city.slug, refund_note: clean(input.refund, 1000) || null,
  } };
}
