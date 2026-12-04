"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORIES, FREE_GUEST_CAP, OVER_LIMIT_MSG } from "@/lib/core";
import OverLimit from "@/components/OverLimit";
import TierEdit from "@/components/TierEdit";
import type { TierInput } from "@/lib/tiers";
import type { EventFields } from "@/lib/event-fields";
import { toast } from "@/components/ui";
import { uploadFlyer } from "@/app/create/flyer";
import { cancelEventAction, updateEventAction } from "../../actions";
import { TZ_LABEL, type Places } from "@/app/create/CreateWizard";

const DURATIONS: [number, string][] = [[60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [180, "3 hours"], [480, "A day"], [960, "Overnight"], [2880, "A weekend"]];

function Switch({ on, set, title, sub }: { on: boolean; set: (v: boolean) => void; title: string; sub: string }) {
  return <label className="sw"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span className="track" aria-hidden="true" /><span><b>{title}</b><small>{sub}</small></span></label>;
}

/** Host edits an event after publishing, or cancels it. Guests can be emailed when the date, time or place changes. */
export default function EditForm({ slug, userId, canGoOver, pro, canSell, paymentsLive, initialTiers, lockedTiers, initial, cancelled, listing, places }: { slug: string; userId: string; canGoOver: boolean; pro: boolean; canSell: boolean; paymentsLive: boolean; initialTiers: TierInput[]; lockedTiers: string[]; initial: EventFields; cancelled: boolean; listing: string; places: Places }) {
  const router = useRouter();
  const [f, setF] = useState<EventFields>(initial);
  const [tiers, setTiers] = useState<TierInput[]>(initialTiers.length ? initialTiers : [{ name: "Guest", price: 0 }]);
  const [notify, setNotify] = useState(true);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const up = (p: Partial<EventFields>) => setF((x) => ({ ...x, ...p }));
  // Raising the limit above 100 needs Pro or a Boost on this event; keeping an existing limit is fine.
  const overLimit = !canGoOver && f.capacity > FREE_GUEST_CAP && f.capacity > initial.capacity;
  const important = f.date !== initial.date || f.time !== initial.time || f.tz !== initial.tz || f.mins !== initial.mins || f.venue !== initial.venue || f.mode !== initial.mode;

  if (cancelled) return (
    <section className="sec" style={{ maxWidth: 640 }}>
      <h1 style={{ fontSize: "clamp(28px,6vw,42px)" }}>This event is <em>cancelled</em></h1>
      <p className="dim">Cancelled events can&apos;t be edited. Guests see a cancellation notice on the page.</p>
      <Link className="btn" href={`/host/${slug}`}>Back to the guest list</Link>
    </section>
  );

  async function save() {
    if (overLimit) return setErr(OVER_LIMIT_MSG);
    setBusy(true); setErr("");
    const r = await updateEventAction(slug, f, notify && important, note, tiers);
    setBusy(false);
    if (!r.ok) return setErr(r.error || "Couldn't save.");
    toast(r.emailed ? `Saved. We emailed ${r.emailed} guest${r.emailed === 1 ? "" : "s"}.` : r.requeued ? "Saved. It will show on What's on once approved." : "Changes saved");
    router.push(`/host/${slug}`); router.refresh();
  }
  async function cancel() {
    setBusy(true); setErr("");
    const r = await cancelEventAction(slug, cancelNote);
    setBusy(false);
    if (!r.ok) return setErr(r.error || "Couldn't cancel.");
    const paidN = (r as any).paidTickets || 0;
    toast((r.emailed ? `Event cancelled. We emailed ${r.emailed} guest${r.emailed === 1 ? "" : "s"}.` : "Event cancelled") + (paidN ? ` ${paidN} paid ticket${paidN === 1 ? "" : "s"}: the Moona team will contact you about refunds.` : ""));
    router.push(`/host/${slug}`); router.refresh();
  }
  async function onFlyer(file?: File) {
    if (!file) return;
    setFlyerBusy(true); setErr("");
    try { up({ flyer: await uploadFlyer(file, userId) }); } catch (e: any) { setErr(e?.message || "Couldn't upload that image."); }
    setFlyerBusy(false);
  }

  return (
    <section className="sec" style={{ maxWidth: 640 }}>
      <p className="dim small" style={{ margin: 0 }}><Link href={`/host/${slug}`}>← Guest list</Link></p>
      <h1 style={{ fontSize: "clamp(28px,6vw,42px)", margin: "6px 0 14px" }}>Edit <em>event</em></h1>
      <div className="stack" style={{ gap: 18 }}>
        <label className="field"><span>Event name</span><input className="big" type="text" maxLength={120} value={f.title} onChange={(e) => up({ title: e.target.value })} /></label>
        <label className="field"><span>Hosted by</span><input type="text" maxLength={120} value={f.host} onChange={(e) => up({ host: e.target.value })} /></label>
        <div className="row" style={{ gap: 12, alignItems: "end" }}>
          <label className="field" style={{ flex: 1, minWidth: 150 }}><span>Date</span><input type="date" value={f.date} onChange={(e) => up({ date: e.target.value })} /></label>
          <label className="field" style={{ flex: 1, minWidth: 120 }}><span>Starts</span><input type="time" value={f.time} onChange={(e) => up({ time: e.target.value })} /></label>
          <label className="field" style={{ flex: 1, minWidth: 140 }}><span>Time zone</span><select value={f.tz} onChange={(e) => up({ tz: e.target.value })}>{places.tzs.map((z) => <option key={z} value={z}>{TZ_LABEL[z] || z}</option>)}</select></label>
          <label className="field" style={{ flex: 1, minWidth: 140 }}><span>How long</span><select value={f.mins} onChange={(e) => up({ mins: +e.target.value })}>{DURATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <div className="vis" role="radiogroup" aria-label="Who can see this event">
          <button type="button" role="radio" aria-checked={f.visibility === "public"} onClick={() => up({ visibility: "public" })}><span className="vi">🌍</span><b>Public</b><small>{listing === "approved" && initial.visibility === "public" ? "On What's on." : "Shows on What's on once Moona approves it."}</small></button>
          <button type="button" role="radio" aria-checked={f.visibility === "private"} onClick={() => up({ visibility: "private" })}><span className="vi">🔒</span><b>Private</b><small>Only people with your link can see it.</small></button>
        </div>
        {f.visibility === "public" && <div className="field"><span>Category</span><div className="seg catseg" role="group">{CATEGORIES.map((c) => <button key={c.key} type="button" aria-pressed={f.category === c.key} onClick={() => up({ category: c.key })}>{c.emoji} {c.label}</button>)}</div></div>}
        <label className="field"><span>City</span><select value={f.city} onChange={(e) => { const c = places.cities.find((x) => x.slug === e.target.value); up({ city: e.target.value, ...(c ? { tz: c.tz } : {}) }); }}>
          {places.cities.map((c) => <option key={c.slug} value={c.slug}>{c.flag} {c.name}</option>)}</select></label>
        <div className="seg" role="group" aria-label="Format">{(["In person", "Online"] as const).map((m) => <button key={m} type="button" aria-pressed={f.mode === m} onClick={() => up({ mode: m })}>{m}</button>)}</div>
        <label className="field"><span>{f.mode === "Online" ? "Meeting link" : "Address"}</span><input type="text" maxLength={300} value={f.venue} onChange={(e) => up({ venue: e.target.value })} /></label>
        <div className="field"><span>Guest limit <small>{canGoOver ? "· no cap on this event" : `· free up to ${FREE_GUEST_CAP}`}</small></span><input type="number" min={1} aria-label="Guest limit" value={f.capacity} onChange={(e) => up({ capacity: Math.max(1, +e.target.value || 1) })} style={{ maxWidth: 160 }} />
          {overLimit && <OverLimit capacity={f.capacity} eventTitle={f.title} paymentsLive={paymentsLive} boostSlug={slug} onReset={() => { up({ capacity: Math.max(FREE_GUEST_CAP, initial.capacity) }); setErr(""); }} />}</div>
        <Switch on={f.hide} set={(v) => up({ hide: v })} title="Keep the address private" sub="Guests only see the area until you confirm them." />
        <Switch on={f.approval} set={(v) => up({ approval: v })} title="I'll approve each guest" sub="People ask to join, you say yes or no." />
        <Switch on={f.plus} set={(v) => up({ plus: v })} title="Guests can bring someone" sub="Plus-ones count towards your limit." />
        {f.plus && <div className="field"><span>Up to</span><div className="seg" role="group">{[1, 2, 3].map((n) => <button key={n} type="button" aria-pressed={f.maxPlus === n} onClick={() => up({ maxPlus: n })}>+{n} each</button>)}</div></div>}
        <TierEdit tiers={tiers} set={setTiers} canSell={canSell} paymentsLive={paymentsLive} pro={pro} approval={f.approval} gbp={f.tz === "Europe/London"} locked={lockedTiers} />
        {tiers.some((t) => t.price > 0) && <label className="field"><span>Your refund policy <small>· shown before guests pay. Blank = Moona&apos;s standard policy. A cancellation charge can be no more than your actual loss, and none if the guest died or went into hospital</small></span>
          <textarea maxLength={1000} value={f.refund || ""} onChange={(e) => up({ refund: e.target.value })} /></label>}
        <label className="field"><span>Selling tickets elsewhere? <small>· optional link</small></span><input type="url" inputMode="url" maxLength={500} placeholder="https://" value={f.ticketUrl} onChange={(e) => up({ ticketUrl: e.target.value })} /></label>
        <Switch on={f.cert} set={(v) => up({ cert: v })} title="Certificates of attendance" sub="Ticked-in guests get one afterwards." />
        <div className="field"><span>Flyer</span>
          <div className="flyerbox">{f.flyer ? <img src={f.flyer} alt="Your flyer" /> : <div className="flyerempty">🖼️<span>No flyer: Moona makes a poster</span></div>}
            <div className="row" style={{ gap: 8 }}><label className="btn sm">{flyerBusy ? "Uploading…" : f.flyer ? "Change flyer" : "Upload flyer"}
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden disabled={flyerBusy} onChange={(e) => { onFlyer(e.target.files?.[0]); e.target.value = ""; }} /></label>
              {f.flyer && <button type="button" className="btn sm" onClick={() => up({ flyer: null })}>Remove</button>}</div></div></div>
        <label className="field"><span>Message to guests</span><textarea maxLength={4000} value={f.about} onChange={(e) => up({ about: e.target.value })} /></label>
        <p className="dim small" style={{ margin: 0 }}>Questions and the bring list can&apos;t be changed after publishing yet.</p>

        {important && (
          <div className="ccard stack" style={{ gap: 10 }}>
            <Switch on={notify} set={setNotify} title="Email my guests about this change" sub="Everyone going, waiting or maybe gets the new date, time and place." />
            {notify && <label className="field"><span>Add a note <small>· optional</small></span><input type="text" maxLength={500} placeholder="e.g. Moved a week later because of the rain" value={note} onChange={(e) => setNote(e.target.value)} /></label>}
          </div>
        )}
        <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>{err}</p>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn gold" type="button" disabled={busy || flyerBusy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
          <Link className="btn" href={`/host/${slug}`}>Discard</Link>
        </div>

        <div className="ccard stack" style={{ gap: 10, marginTop: 24, borderColor: "var(--bad)" }}>
          <b>Cancel this event</b>
          <span className="dim small">Guests who are going, waiting or maybe get an email. The page stays up with a cancellation notice, and RSVPs close. This can&apos;t be undone.</span>
          {!confirmCancel ? <button className="btn sm" type="button" style={{ justifySelf: "start", color: "var(--bad)" }} onClick={() => setConfirmCancel(true)}>Cancel event…</button> : (<>
            <label className="field"><span>Message to guests <small>· optional</small></span><input type="text" maxLength={500} placeholder="e.g. Sorry, we'll announce a new date soon" value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} /></label>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm" type="button" disabled={busy} style={{ background: "var(--bad)", color: "#fff", borderColor: "var(--bad)" }} onClick={cancel}>{busy ? "Cancelling…" : "Yes, cancel and tell guests"}</button>
              <button className="btn sm" type="button" onClick={() => setConfirmCancel(false)}>Keep it</button>
            </div>
          </>)}
        </div>
      </div>
    </section>
  );
}
