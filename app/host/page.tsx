import Link from "next/link";
import SignOut from "@/components/SignOut";
import { redirect } from "next/navigation";
import Soon from "@/components/Soon";
import { isDemo, userClient } from "@/lib/supabase/server";
import { dayLabel, timeLabel, tzShort, untilLabel } from "@/lib/core";

export const metadata = { title: "Hosting" };
export const dynamic = "force-dynamic";

const LISTING: Record<string, [string, string]> = { pending: ["warn", "Waiting for approval"], approved: ["ok", "On What's on"], rejected: ["bad", "Not listed"] };

export default async function Host() {
  if (isDemo()) return <Soon title={<>Your <em>guest lists</em></>}>Your events and guest lists appear here once Moona&apos;s database is connected.</Soon>;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/host");
  const [{ data: events }, { data: prof }] = await Promise.all([
    db.from("events").select("id, slug, title, kind, starts_at, tz, visibility, listing_status, review_note, capacity, status, removed_reason").eq("owner_id", user.id).order("starts_at", { ascending: false }).limit(100),
    db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle(),
  ]);
  const ids = (events || []).map((e) => e.id);
  const { data: rs } = ids.length ? await db.from("rsvps").select("event_id, status, plus").in("event_id", ids) : { data: [] as any[] };
  const count = (id: string, st: string) => (rs || []).filter((r) => r.event_id === id && r.status === st).reduce((n, r) => n + (st === "going" ? 1 + (r.plus || 0) : 1), 0);

  return (
    <section className="sec" style={{ maxWidth: 760 }}>
      <div className="row between" style={{ alignItems: "end" }}>
        <h1 style={{ fontSize: "clamp(32px,7vw,48px)", margin: 0 }}>Your <em>guest lists</em></h1>
        <Link className="btn gold sm" href="/create">＋ New event</Link>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}><Link className="btn sm" href="/host/payouts">💳 Get paid (ticket money)</Link><Link className="btn sm" href="/pro">✦ Moona Pro</Link><Link className="btn sm" href="/account">Account</Link><SignOut /></div>
      {prof?.is_admin && <p className="dim small"><Link href="/admin">Admin: listings waiting for approval →</Link></p>}
      {!events?.length ? (
        <div className="empty" style={{ marginTop: 18 }}><h3>No events yet</h3><p style={{ margin: 0 }}>Create your first one and your guest list will appear here.</p></div>
      ) : (
        <div className="stack" style={{ gap: 10, marginTop: 18 }}>
          {events.map((e) => {
            const going = count(e.id, "going"), maybe = count(e.id, "maybe"), pending = count(e.id, "pending");
            const [tone, label] = LISTING[e.listing_status] || ["", ""];
            return (
              <div key={e.id} className="ccard" style={{ display: "grid", gap: 8 }}>
                <div className="row between" style={{ gap: 8 }}>
                  <b style={{ fontSize: 17 }}>{e.title}</b>
                  {e.visibility === "public" ? <span className={`pill ${tone}`}>🌍 {label}</span> : <span className="pill info">🔒 Private</span>}
                </div>
                <div className="dim small">{dayLabel(e.starts_at, e.tz)} · {timeLabel(e.starts_at, e.tz)} {tzShort(e.tz)} · {untilLabel(e.starts_at)}{e.status === "cancelled" ? " · Cancelled" : e.status === "removed" ? " · Taken down by Moona" : ""}</div>
                <div className="small"><b>{going}</b> going of {e.capacity}{maybe ? ` · ${maybe} maybe` : ""}{pending ? <> · <b style={{ color: "var(--gold)" }}>{pending} waiting for you</b></> : ""}</div>
                {e.visibility === "public" && e.listing_status === "rejected" && e.review_note && <div className="dim small">Moona&apos;s note: {e.review_note}</div>}
                <div className="row" style={{ gap: 8 }}><Link className="btn sm gold" href={`/host/${e.slug}`}>Guest list</Link><Link className="btn sm" href={`/e/${e.slug}`}>View invite</Link>{e.status !== "cancelled" && <Link className="btn sm" href={`/host/${e.slug}/edit`}>Edit</Link>}</div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
