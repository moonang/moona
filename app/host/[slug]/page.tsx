import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { dayLabel, timeLabel, tzShort, money, BOOST_PRICE_NGN, FREE_GUEST_CAP } from "@/lib/core";
import { paymentsReady } from "@/lib/monnify";
import PayButton from "@/components/PayButton";
import { boostAction } from "@/app/pay/actions";
import { GuestButtons } from "./GuestButtons";
import RefundButton from "./RefundButton";

export const metadata = { title: "Guest list", robots: { index: false } };
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ show?: string }> };

const TABS: [string, string][] = [["going", "Going"], ["pending", "Waiting"], ["maybe", "Maybe"], ["declined", "Declined"], ["refunded", "Refunded"], ["all", "All"]];

/** The host's own guest list. Free hosts see and run their list here; downloading it (CSV) is Pro or Event Boost. */
export default async function GuestList({ params, searchParams }: Props) {
  if (isDemo()) notFound();
  const { slug } = await params, { show = "going" } = await searchParams;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/host/${slug}`)}`);
  const { data: ev } = await db.from("events").select("id, slug, title, starts_at, tz, capacity, approval, boosted, event_questions(label, position)").eq("slug", slug).eq("owner_id", user.id).maybeSingle();
  if (!ev) notFound();
  const [{ data: rows }, { data: prof }] = await Promise.all([
    db.from("rsvps").select("id, name, email, phone, status, plus, answers, checked_in_at, created_at, payment_status, amount_paid, refunded_amount").eq("event_id", ev.id).neq("status", "unpaid").order("created_at"),
    db.from("profiles").select("pro_until, is_admin").eq("id", user.id).maybeSingle(),
  ]);
  const { data: sales } = await db.from("payments").select("amount, moona_fee").eq("event_id", ev.id).eq("kind", "ticket").eq("status", "paid");
  const pro = !!(prof?.pro_until && Date.parse(prof.pro_until) > Date.now());
  const rowsAll = rows || [];
  const refunded = rowsAll.filter((r) => r.payment_status === "refunded");
  const all = rowsAll.filter((r) => r.status !== "cancelled");
  const canExport = !!(ev.boosted || prof?.is_admin || (prof?.pro_until && Date.parse(prof.pro_until) > Date.now()));
  const going = all.filter((r) => r.status === "going").reduce((n, r) => n + 1 + (r.plus || 0), 0);
  const inNow = all.filter((r) => r.status === "going" && r.checked_in_at).length;
  const list = show === "refunded" ? refunded : show === "all" ? all : all.filter((r) => r.status === show);
  const qs = [...(ev.event_questions || [])].sort((a: any, b: any) => a.position - b.position).map((q: any) => q.label as string);
  const pct = Math.min(100, (going / FREE_GUEST_CAP) * 100), near = going >= FREE_GUEST_CAP * 0.8;
  const taken = (sales || []).reduce((t, p: any) => t + p.amount, 0), fees = (sales || []).reduce((t, p: any) => t + p.moona_fee, 0);
  const n = (st: string) => (st === "refunded" ? refunded.length : st === "all" ? all.length : all.filter((r) => r.status === st).length);

  return (
    <section className="sec" style={{ maxWidth: 760 }}>
      <p className="dim small" style={{ margin: 0 }}><Link href="/host">← Your events</Link></p>
      <h1 style={{ fontSize: "clamp(28px,6vw,42px)", margin: "6px 0 4px" }}>{ev.title}</h1>
      <div className="dim small">{dayLabel(ev.starts_at, ev.tz)} · {timeLabel(ev.starts_at, ev.tz)} {tzShort(ev.tz)}</div>
      <div className="row" style={{ gap: 8, margin: "14px 0" }}>
        <span className="pill ok">{going} going of {ev.capacity}</span>
        <span className="pill">{inNow} checked in</span>
        <Link className="btn sm" href={`/e/${ev.slug}`}>View invite and share</Link>
        <Link className="btn sm" href={`/host/${ev.slug}/edit`}>Edit or cancel</Link>
        {canExport ? <a className="btn sm" href={`/api/events/${ev.slug}/export`}>Download list (CSV)</a>
          : <span className="dim small">Downloading the list comes with Event Boost or Moona Pro.</span>}
      </div>
      {pro ? <div className="planbar"><div className="row between"><b>✦ Moona Pro</b><span className="dim small">Unlimited guests</span></div></div>
        : ev.boosted ? <div className="planbar boosted"><div className="row between"><b>⚡ Boosted event</b><span className="dim small">Unlimited guests for this event</span></div></div>
        : <div className={`planbar ${near ? "near" : ""}`}>
            <div className="row between"><b>{going} of {FREE_GUEST_CAP} free spots used</b><span className="dim small">Free plan</span></div>
            <div className="cap" style={{ margin: "8px 0 10px" }}><i style={{ width: `${pct}%` }} /></div>
            {near && <p className="small" style={{ margin: "0 0 10px", color: "var(--warn)" }}>You&apos;re close to the free limit. Boost this event so no one gets turned away.</p>}
            <div className="row" style={{ gap: 8 }}>
              {paymentsReady() ? <PayButton run={boostAction.bind(null, ev.slug)} label={`⚡ Boost this event · ${money(BOOST_PRICE_NGN)}`} />
                : <a className="btn gold sm" href={`mailto:support@moona.ng?subject=${encodeURIComponent(`Event Boost: ${ev.title}`)}`}>⚡ Boost this event · {money(BOOST_PRICE_NGN)}</a>}
              <Link className="btn sm" href="/pro">Moona Pro</Link></div>
            <div className="dim small" style={{ marginTop: 8 }}>Boost: unlimited guests and the guest list download, for this event only. Price includes VAT.</div>
          </div>}
      {(sales?.length || 0) > 0 && <div className="planbar" style={{ marginTop: 10 }}><div className="row between"><b>🎟 {sales!.length} ticket{sales!.length === 1 ? "" : "s"} sold · {money(taken)}</b><span className="dim small">Moona fee {money(fees)} incl. VAT</span></div>
        <div className="dim small" style={{ marginTop: 4 }}>Your share is paid by Monnify straight to your bank account, less Monnify&apos;s processing charge. <Link href="/host/payouts">Payout account</Link></div></div>}
      <nav className="gtabs" style={{ marginTop: 14 }} aria-label="Filter guests">{TABS.map(([k, l]) => <Link key={k} href={`/host/${ev.slug}?show=${k}`} className={show === k ? "on" : ""} aria-current={show === k ? "page" : undefined}>{l} {n(k)}</Link>)}</nav>
      <div className="glist" style={{ marginTop: 12 }}>
        {!list.length && <div className="empty"><p style={{ margin: 0 }}>{show === "pending" ? "Nobody waiting for approval." : "No guests here yet. Share your invite to get RSVPs."}</p></div>}
        {list.map((r) => {
          const a = (r.answers || {}) as Record<string, string>;
          return (
            <div key={r.id} className="grow">
              <div className="row between" style={{ gap: 8 }}>
                <b>{r.name}{r.plus ? ` +${r.plus}` : ""}</b>
                <GuestButtons slug={ev.slug} id={r.id} status={r.status} checkedIn={!!r.checked_in_at} />
              </div>
              <div className="ans">{[r.email, r.phone].filter(Boolean).join(" · ")}{show === "all" ? ` · ${r.status}` : ""}</div>
              {r.payment_status === "paid" && <div className="ans">🎟 Paid {money(r.amount_paid)} <RefundButton slug={ev.slug} id={r.id} paid={r.amount_paid} /></div>}
              {r.payment_status === "refunded" && <div className="ans">↩ Refunded {money(r.refunded_amount || 0)} of {money(r.amount_paid)}</div>}
              {qs.filter((q) => a[q]).map((q) => <div key={q} className="ans"><b>{q}:</b> {a[q]}</div>)}
            </div>
          );
        })}
      </div>
      <p className="dim small" style={{ marginTop: 16 }}>Guests&apos; details are for running this event only. Please don&apos;t share or reuse them.</p>
    </section>
  );
}
