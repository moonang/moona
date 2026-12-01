import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { dayLabel, timeLabel, tzShort, KINDS } from "@/lib/core";
import { ListingButtons } from "../host/[slug]/GuestButtons";

export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Moona admins: public events waiting to appear on What's on. Only profiles with is_admin = true get here. */
export default async function Admin() {
  if (isDemo()) notFound();
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: prof } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  if (!prof?.is_admin) notFound();
  const { data: pending } = await db.from("events").select("id, slug, title, kind, host_name, starts_at, tz, category, about, created_at")
    .eq("visibility", "public").eq("listing_status", "pending").eq("status", "published").order("created_at").limit(100);
  return (
    <section className="sec" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "clamp(28px,6vw,42px)" }}>Listings to <em>approve</em></h1>
      <p className="dim">Public events appear on What&apos;s on only after approval. Check they&apos;re real, suitable and in the right category. Preview a celebration theme with <code>/theme?id=detty</code> (your browser only; <code>/theme?id=auto</code> to go back).</p>
      <div className="stack" style={{ gap: 10 }}>
        {!pending?.length && <div className="empty"><p style={{ margin: 0 }}>Nothing waiting. 🎉</p></div>}
        {pending?.map((e) => (
          <div key={e.id} className="ccard" style={{ display: "grid", gap: 6 }}>
            <div className="row between" style={{ gap: 8 }}><b>{e.title}</b><ListingButtons id={e.id} /></div>
            <div className="dim small">{KINDS[e.kind]?.label || e.kind} · {e.category} · by {e.host_name} · {dayLabel(e.starts_at, e.tz)} {timeLabel(e.starts_at, e.tz)} {tzShort(e.tz)}</div>
            <div className="small" style={{ whiteSpace: "pre-line", maxHeight: 120, overflow: "auto" }}>{e.about}</div>
            <Link className="small" href={`/e/${e.slug}`} target="_blank">Open the event page →</Link>
          </div>
        ))}
      </div>
    </section>
  );
}
