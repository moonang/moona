import Link from "next/link";
import SignOut from "@/components/SignOut";
import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { dayLabel, timeLabel, tzShort, KINDS, ymd, money } from "@/lib/core";
import { paymentsReady, isSandbox } from "@/lib/monnify";
import { vatIn } from "@/lib/legal";
import { celebrationCalendar, type CelebOverride, type CustomCeleb } from "@/lib/celebrations";
import { ListingButtons } from "../host/[slug]/GuestButtons";
import { setFeatured, setBoost, restoreEvent, resetCelebration, saveCelebrationDates, deleteCustomCelebration, setCityLive, emailWaitlist } from "./actions";
import { Act, TransferForm, DatesForm, CustomForm, BoostForm, ModerationForms } from "./ui";

export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const TABS: [string, string][] = [["overview", "Overview"], ["listings", "Listings"], ["featured", "Featured"], ["payments", "Payments"], ["moderation", "Moderation"], ["boosts", "Boosts"], ["partners", "Partners"], ["celebrations", "Celebrations"], ["cities", "Cities"]];
const fmtD = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Moona admin dashboard. Only profiles with is_admin = true get here; everyone else sees "not found". */
export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  if (isDemo()) notFound();
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: prof } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
  if (!prof?.is_admin) notFound();
  const asked = (await searchParams).tab;
  const tab = TABS.some(([k]) => k === asked) ? asked! : "overview";
  const { count: pendingCount } = await db.from("events").select("id", { count: "exact", head: true }).eq("visibility", "public").eq("listing_status", "pending").eq("status", "published").gt("starts_at", new Date().toISOString());

  return (
    <section className="sec" style={{ maxWidth: 820 }}>
      <div className="row between" style={{ alignItems: "center", gap: 10 }}><h1 style={{ fontSize: "clamp(28px,6vw,42px)", margin: "0 0 4px" }}>Moona <em>admin</em></h1><SignOut /></div>
      <nav className="atabs" aria-label="Admin sections">
        {TABS.map(([k, l]) => <Link key={k} href={`/admin?tab=${k}`} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined}>{l}{k === "listings" && pendingCount ? <b>{pendingCount}</b> : null}</Link>)}
      </nav>
      {tab === "overview" && <Overview db={db} />}
      {tab === "listings" && <Listings db={db} />}
      {tab === "featured" && <Featured db={db} />}
      {tab === "payments" && <Payments db={db} />}
      {tab === "moderation" && <Moderation db={db} />}
      {tab === "boosts" && <Boosts db={db} />}
      {tab === "partners" && <Partners db={db} userId={user.id} />}
      {tab === "celebrations" && <Celebrations db={db} />}
      {tab === "cities" && <Cities db={db} />}
    </section>
  );
}

async function Overview({ db }: { db: any }) {
  const { data: s } = await db.rpc("admin_stats");
  const tiles: [string, string | number][] = s ? [
    ["Upcoming events", s.upcoming], ["On What's on now", s.public_live], ["Waiting for approval", s.pending], ["Hosts", s.hosts],
    ["Accounts", s.accounts], ["Moona Pro", s.pro], ["Guests replying", s.rsvps], ["New RSVPs (7 days)", s.rsvps_7d], ["New events (7 days)", s.events_7d], ["City waitlist", s.waitlist],
  ] : [];
  return (
    <div className="stack" style={{ gap: 16 }}>
      {s ? <div className="stats">{tiles.map(([l, v]) => <div key={l} className="stat"><b>{v}</b><span>{l}</span></div>)}</div>
        : <p className="dim">Figures need the v1.6 database setup. Ask your developer to re-run it.</p>}
      <div className="arow"><b>Quick links</b>
        <div className="row" style={{ gap: 8 }}>
          <Link className="btn sm gold" href="/admin?tab=listings">Approve listings</Link>
          <Link className="btn sm" href="/create">Create an event</Link>
          <Link className="btn sm" href="/theme?id=detty">Preview Detty December</Link>
          <Link className="btn sm" href="/theme?id=auto">Back to today&apos;s theme</Link>
        </div>
        <span className="dim small">Theme previews only change what you see, in this browser, for one day.</span>
      </div>
    </div>
  );
}

async function Listings({ db }: { db: any }) {
  const { data: pending } = await db.from("events").select("id, slug, title, kind, host_name, starts_at, tz, category, about")
    .eq("visibility", "public").eq("listing_status", "pending").eq("status", "published").gt("starts_at", new Date().toISOString()).order("created_at").limit(100);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="dim small" style={{ margin: 0 }}>Public events appear on What&apos;s on only after approval. Check they&apos;re real, suitable and in the right category.</p>
      {!pending?.length && <div className="empty"><p style={{ margin: 0 }}>Nothing waiting. 🎉</p></div>}
      {pending?.map((e: any) => (
        <div key={e.id} className="arow">
          <div className="row between" style={{ gap: 8 }}><b>{e.title}</b><ListingButtons id={e.id} /></div>
          <div className="dim small">{KINDS[e.kind]?.label || e.kind} · {e.category} · by {e.host_name} · {dayLabel(e.starts_at, e.tz)} {timeLabel(e.starts_at, e.tz)} {tzShort(e.tz)}</div>
          <div className="small" style={{ whiteSpace: "pre-line", maxHeight: 120, overflow: "auto" }}>{e.about}</div>
          <Link className="small" href={`/e/${e.slug}`} target="_blank">Open the event page →</Link>
        </div>
      ))}
    </div>
  );
}

async function Featured({ db }: { db: any }) {
  const { data: evs } = await db.from("events").select("id, slug, title, host_name, starts_at, tz, featured, category")
    .eq("visibility", "public").eq("listing_status", "approved").eq("status", "published").gt("starts_at", new Date().toISOString())
    .order("featured", { ascending: false }).order("starts_at").limit(100);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="dim small" style={{ margin: 0 }}>Featured events go to the top of What&apos;s on. Use it for partners and standout events.</p>
      {!evs?.length && <div className="empty"><p style={{ margin: 0 }}>No approved public events coming up yet.</p></div>}
      {evs?.map((e: any) => (
        <div key={e.id} className="arow">
          <div className="row between" style={{ gap: 8 }}><b>{e.featured ? "⭐ " : ""}{e.title}</b>
            <Act run={setFeatured.bind(null, e.id, !e.featured)} label={e.featured ? "Unfeature" : "Feature"} done={e.featured ? "No longer featured" : "Featured"} kind={e.featured ? "" : "gold"} /></div>
          <div className="dim small">{e.category} · by {e.host_name} · {dayLabel(e.starts_at, e.tz)} · <Link href={`/e/${e.slug}`} target="_blank">open</Link></div>
        </div>
      ))}
    </div>
  );
}

async function Moderation({ db }: { db: any }) {
  const [{ data: removed }, { data: suspended }] = await Promise.all([
    db.from("events").select("id, slug, title, host_name, removed_reason, updated_at").eq("status", "removed").order("updated_at", { ascending: false }).limit(50),
    db.from("profiles").select("id, display_name, suspended_at, suspended_reason").not("suspended_at", "is", null).order("suspended_at", { ascending: false }).limit(50),
  ]);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="arow"><b>Moderation</b><span className="small dim">Use when an event or host breaks the Terms (T9, T10), for example a fake event or a host who won&apos;t pay refunds. Taking an event down hides it everywhere and closes RSVPs; suspending a host stops new events and ticket sales.</span></div>
      <ModerationForms />
      <h3 style={{ margin: "8px 0 0" }}>Taken down</h3>
      {!removed?.length && <p className="dim small" style={{ margin: 0 }}>None.</p>}
      {removed?.map((e: any) => (
        <div key={e.id} className="arow"><div className="row between" style={{ gap: 8 }}><b>{e.title}</b><Act run={restoreEvent.bind(null, e.slug)} label="Restore" done="Restored" confirm="Bring this event back?" /></div>
          <div className="dim small">by {e.host_name} · {e.removed_reason}</div></div>
      ))}
      <h3 style={{ margin: "8px 0 0" }}>Suspended hosts</h3>
      {!suspended?.length && <p className="dim small" style={{ margin: 0 }}>None.</p>}
      {suspended?.map((p: any) => <div key={p.id} className="arow"><b>{p.display_name || "Host"}</b><div className="dim small">since {new Date(p.suspended_at).toLocaleDateString("en-GB")} · {p.suspended_reason}</div></div>)}
    </div>
  );
}

async function Payments({ db }: { db: any }) {
  const [{ data: st }, { data: pays }] = await Promise.all([
    db.rpc("admin_payment_stats"),
    db.from("payments").select("reference, kind, amount, moona_fee, status, method, email, created_at, paid_at, events(slug, title)").order("created_at", { ascending: false }).limit(100),
  ]);
  const s = st || {};
  const when = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="arow"><b>Monnify: {paymentsReady() ? (isSandbox() ? "connected in TEST mode (sandbox: no real money)" : "connected, LIVE") : "not connected"}</b>
        <span className="small dim">{paymentsReady() ? "Payments open Monnify's checkout. Moona switches things on only after asking Monnify directly." : "Add MONNIFY_API_KEY, MONNIFY_SECRET_KEY and MONNIFY_CONTRACT_CODE in Netlify, then redeploy."}</span></div>
      <div className="stats">{[["Boosts", money(s.boost_ngn || 0)], ["Moona Pro", money(s.pro_ngn || 0)], ["Ticket sales (all hosts)", money(s.ticket_ngn || 0)], ["Moona's income", money(s.fees_ngn || 0)], ["VAT within that (7.5%)", money(Math.round(vatIn(s.fees_ngn || 0)))], ["Paid, last 30 days", s.paid_30d || 0]].map(([l, v]) => <div key={l as string} className="stat"><b>{v}</b><span>{l}</span></div>)}</div>
      <p className="dim small" style={{ margin: 0 }}>Moona&apos;s income = Boosts + Pro + Moona&apos;s fee on tickets, all including VAT. Ticket money goes straight to each host, and hosts pay ticket refunds themselves (they record them on their guest list). Boost and Pro refunds are made in the Monnify dashboard.</p>
      {!pays?.length ? <p className="dim small">No payments yet.</p> : (
        <div style={{ overflowX: "auto" }}><table className="paytable"><thead><tr><th>When</th><th>What</th><th>Amount</th><th>Status</th><th>Payer</th><th>Reference</th></tr></thead><tbody>
          {pays.map((p: any) => <tr key={p.reference}><td>{when(p.created_at)}</td><td>{p.kind}{p.events?.title ? <><br /><span className="dim">{p.events.title}</span></> : null}</td>
            <td>{money(p.amount)}{p.kind === "ticket" ? <><br /><span className="dim">fee {money(p.moona_fee)}</span></> : null}</td><td>{p.status}{p.method ? <><br /><span className="dim">{p.method}</span></> : null}</td><td>{p.email}</td><td className="dim">{p.reference}</td></tr>)}
        </tbody></table></div>)}
    </div>
  );
}

async function Boosts({ db }: { db: any }) {
  const now = new Date().toISOString();
  const [{ data: boosted }, { data: atCap }] = await Promise.all([
    db.from("events").select("id, slug, title, host_name, starts_at, tz, capacity").eq("boosted", true).neq("status", "cancelled").gt("ends_at", now).order("starts_at").limit(100),
    db.from("events").select("id, slug, title, host_name, starts_at, tz, profiles!events_owner_id_fkey(pro_until)").eq("boosted", false).eq("capacity", 100).eq("status", "published").gt("ends_at", now).order("starts_at").limit(100),
  ]);
  const free = (atCap || []).filter((e: any) => !(e.profiles?.pro_until && Date.parse(e.profiles.pro_until) > Date.now()));
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="arow"><b>Event Boost by hand</b>
        <span className="small">Free events take up to 100 guests. Hosts can Boost their own events by paying online. Use this only when a host has paid another way (for example by transfer to Sports DNA Ltd): once the money is in, paste their event link here. They can then raise the guest limit in Edit, and download their guest list.</span>
      </div>
      <BoostForm />
      <h3 style={{ margin: "8px 0 0" }}>Boosted, coming up</h3>
      {!boosted?.length && <p className="dim small" style={{ margin: 0 }}>None yet.</p>}
      {boosted?.map((e: any) => (
        <div key={e.id} className="arow">
          <div className="row between" style={{ gap: 8 }}><b>⚡ {e.title}</b>
            <Act run={setBoost.bind(null, e.slug, false)} label="Remove Boost" done="Boost removed" confirm="Remove the Boost? Guest replies will stop at 100 again." /></div>
          <div className="dim small">by {e.host_name} · {dayLabel(e.starts_at, e.tz)} · limit {e.capacity} · <Link href={`/e/${e.slug}`} target="_blank">open</Link></div>
        </div>
      ))}
      <h3 style={{ margin: "8px 0 0" }}>Free events at the 100 limit</h3>
      <p className="dim small" style={{ margin: 0 }}>Hosts here may want a Boost.</p>
      {!free.length && <p className="dim small" style={{ margin: 0 }}>None right now.</p>}
      {free.map((e: any) => (
        <div key={e.id} className="arow"><b>{e.title}</b>
          <div className="dim small">by {e.host_name} · {dayLabel(e.starts_at, e.tz)} · <Link href={`/e/${e.slug}`} target="_blank">open</Link></div></div>
      ))}
    </div>
  );
}

async function Partners({ db, userId }: { db: any; userId: string }) {
  const { data: mine } = await db.from("events").select("id, title, starts_at, tz").eq("owner_id", userId).eq("status", "published")
    .gte("starts_at", new Date().toISOString()).order("starts_at").limit(100);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="arow"><b>Adding events for partners</b>
        <ol className="small" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>
          <li>Create the event yourself in <Link href="/create">Create</Link>, as if you were the host (put their name under &quot;Hosted by&quot;).</li>
          <li>Ask the partner to sign in once at moona.ng/login with their email.</li>
          <li>Hand the event over below. It moves to their Hosting page with its guest list; you&apos;ll no longer see it there.</li>
        </ol>
        <span className="dim small">If it&apos;s public, approve it under Listings too.</span>
      </div>
      <TransferForm events={(mine || []).map((e: any) => ({ id: e.id, title: e.title, when: dayLabel(e.starts_at, e.tz) }))} />
    </div>
  );
}

async function Celebrations({ db }: { db: any }) {
  const today = ymd(Date.now(), "Africa/Lagos"), y = +today.slice(0, 4);
  const [{ data: ov }, { data: cu }] = await Promise.all([
    db.from("celebration_dates").select("celebration, country, starts_on, ends_on, enabled").gte("starts_on", `${y}-01-01`),
    db.from("custom_celebrations").select("*").order("starts_on"),
  ]);
  const overrides = (ov || []) as CelebOverride[], custom = (cu || []) as CustomCeleb[];
  const base = [...celebrationCalendar(y, "NG", [], []), ...celebrationCalendar(y + 1, "NG", [], [])].filter((w: any) => w.e >= today).slice(0, 40);
  const findOv = (id: string, yr: number) => overrides.find((o) => o.celebration === id && o.country === "" && +o.starts_on.slice(0, 4) === yr);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <p className="dim small" style={{ margin: 0 }}>These switch on by themselves each year (Nigeria&apos;s calendar, as Lagos is live). You can preview, move or switch off any of them. Moon-sighted dates (🌙) can be moved a day if the sighting differs.</p>
      {base.map((w: any) => {
        const o = findOv(w.id, w.y), off = o && o.enabled === false, s = o && !off ? o.starts_on : w.s, e = o && !off ? o.ends_on : w.e;
        return (
          <div key={w.id + w.y} className={`arow ${off ? "off" : ""}`}>
            <div className="row between" style={{ gap: 8 }}>
              <b>{w.emoji} {w.name}</b>
              <span className="small dim">{fmtD(s)}{e !== s ? ` – ${fmtD(e)}` : ""}{off ? " · switched off" : o ? " · dates changed" : ""}</span>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <Link className="btn sm" href={`/theme?id=${w.id}`}>Preview</Link>
              {o ? <Act run={resetCelebration.bind(null, w.id, w.y, "")} label={off ? "Switch back on" : "Reset dates"} done="Back to the usual dates" />
                : <Act run={saveCelebrationDates.bind(null, w.id, w.s, w.e, false, "")} label="Switch off this year" done="Switched off" confirm={`Switch off ${w.name} for ${w.y}?`} />}
              {!off && <DatesForm id={w.id} s={s} e={e} year={w.y} />}
            </div>
          </div>
        );
      })}
      <h2 style={{ fontSize: 20, margin: "18px 0 0" }}>Your own celebrations</h2>
      {!custom.length && <p className="dim small" style={{ margin: 0 }}>None yet.</p>}
      {custom.map((c) => (
        <div key={c.id} className="arow">
          <div className="row between" style={{ gap: 8 }}>
            <b>{c.emoji} {c.name}</b>
            <span className="small dim">{fmtD(c.starts_on)}{c.ends_on !== c.starts_on ? ` – ${fmtD(c.ends_on)}` : ""}{c.yearly ? " · every year" : ""}{c.countries?.length ? ` · ${c.countries.join(", ")}` : ""}</span>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <Link className="btn sm" href={`/theme?id=custom-${c.id}`}>Preview</Link>
            <Act run={deleteCustomCelebration.bind(null, c.id)} label="Delete" done="Deleted" confirm={`Delete ${c.name}?`} />
          </div>
        </div>
      ))}
      <CustomForm />
    </div>
  );
}

async function Cities({ db }: { db: any }) {
  const [{ data: cities }, { data: wl }] = await Promise.all([
    db.from("cities").select("slug, name, live, country, position").order("position"),
    db.from("city_waitlist").select("city, notified_at").limit(10000),
  ]);
  const waiting = (slug: string) => (wl || []).filter((w: any) => w.city === slug && !w.notified_at).length;
  return (
    <div className="stack" style={{ gap: 10 }}>
      <p className="dim small" style={{ margin: 0 }}>Opening a city lets hosts list events there. The city picker on the site comes in a later version; until then the site shows Lagos. Before opening a city outside Nigeria, check payments, local currency, data law and national days.</p>
      {(cities || []).map((c: any) => {
        const n = waiting(c.slug);
        return (
          <div key={c.slug} className="arow">
            <div className="row between" style={{ gap: 8 }}>
              <b>{c.name} <span className="dim small">· {c.country}</span></b>
              <span className={`pill ${c.live ? "ok" : ""}`}>{c.live ? "Live" : "Coming soon"}</span>
            </div>
            <div className="row" style={{ gap: 6, alignItems: "center" }}>
              <span className="small dim">{n} waiting</span>
              {c.slug !== "lagos" && <Act run={setCityLive.bind(null, c.slug, !c.live)} label={c.live ? "Close" : "Open city"} done={c.live ? "Closed" : `${c.name} is open`} confirm={c.live ? `Close ${c.name}?` : `Open ${c.name}? Hosts will be able to list events there.`} kind={c.live ? "" : "gold"} />}
              {c.live && n > 0 && <Act run={emailWaitlist.bind(null, c.slug)} label={`Email the ${n} waiting`} confirm={`Send one "Moona is now open in ${c.name}" email to ${n} people?`} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}
