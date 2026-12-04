import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { ymd } from "@/lib/core";
import EditForm from "./EditForm";
import { getCities } from "@/lib/cities";
import { tzOptions } from "@/lib/event-fields";
import { paymentsReady, monnifyEnv } from "@/lib/monnify";

export const metadata = { title: "Edit event", robots: { index: false } };
export const dynamic = "force-dynamic";

const hm = (iso: string, tz: string) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

export default async function EditEvent({ params }: { params: Promise<{ slug: string }> }) {
  if (isDemo()) notFound();
  const { slug } = await params;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/host/${slug}/edit`)}`);
  const { data: e } = await db.from("events").select("*").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!e) notFound();
  const { data: prof } = await db.from("profiles").select("pro_until, is_admin, payout_subaccount, payout_env").eq("id", user.id).maybeSingle();
  const [{ data: tiers }, { data: used }] = await Promise.all([
    db.from("ticket_tiers").select("id, name, price, position").eq("event_id", e.id).order("position"),
    db.from("rsvps").select("tier_id").eq("event_id", e.id).not("status", "in", "(cancelled,declined)").not("tier_id", "is", null),
  ]);
  const pro = !!(prof?.pro_until && Date.parse(prof.pro_until) > Date.now());
  const canGoOver = !!(e.boosted || prof?.is_admin || (prof?.pro_until && Date.parse(prof.pro_until) > Date.now()));
  const cities = await getCities();
  const places = { cities: cities.filter((c) => c.live || c.slug === e.city).map((c) => ({ slug: c.slug, name: c.name, tz: c.tz, flag: c.flag })), tzs: [...new Set([...tzOptions(cities), e.tz])], city: e.city };
  return (
    <EditForm slug={slug} userId={user.id} canGoOver={canGoOver} pro={pro} canSell={!!prof?.payout_subaccount && prof.payout_env === monnifyEnv()} paymentsLive={paymentsReady()}
      initialTiers={(tiers || []).map((t: any) => ({ id: t.id, name: t.name, price: t.price }))} lockedTiers={[...new Set((used || []).map((r: any) => r.tier_id as string))]} places={places} cancelled={e.status === "cancelled"} listing={e.listing_status} initial={{
      kind: e.kind, title: e.title, host: e.host_name, date: ymd(e.starts_at, e.tz), time: hm(e.starts_at, e.tz), tz: e.tz, mins: e.duration_min,
      visibility: e.visibility, category: e.category, mode: e.mode, venue: e.venue, capacity: e.capacity, hide: e.hide_address, approval: e.approval,
      plus: e.allow_plus, maxPlus: Math.max(1, e.max_plus || 1), cert: e.certificate, cpd: Number(e.cpd_hours) || 0, about: e.about, flyer: e.flyer_url, ticketUrl: e.ticket_url || "", city: e.city || "lagos", refund: e.refund_note || "",
    }} />
  );
}
