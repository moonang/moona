import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { ymd } from "@/lib/core";
import EditForm from "./EditForm";
import { getCities } from "@/lib/cities";
import { tzOptions } from "@/lib/event-fields";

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
  const cities = await getCities();
  const places = { cities: cities.filter((c) => c.live || c.slug === e.city).map((c) => ({ slug: c.slug, name: c.name, tz: c.tz, flag: c.flag })), tzs: [...new Set([...tzOptions(cities), e.tz])], city: e.city };
  return (
    <EditForm slug={slug} userId={user.id} places={places} cancelled={e.status === "cancelled"} listing={e.listing_status} initial={{
      kind: e.kind, title: e.title, host: e.host_name, date: ymd(e.starts_at, e.tz), time: hm(e.starts_at, e.tz), tz: e.tz, mins: e.duration_min,
      visibility: e.visibility, category: e.category, mode: e.mode, venue: e.venue, capacity: e.capacity, hide: e.hide_address, approval: e.approval,
      plus: e.allow_plus, maxPlus: Math.max(1, e.max_plus || 1), cert: e.certificate, cpd: Number(e.cpd_hours) || 0, about: e.about, flyer: e.flyer_url, ticketUrl: e.ticket_url || "", city: e.city || "lagos",
    }} />
  );
}
