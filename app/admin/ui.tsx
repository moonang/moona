"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui";
import { KINDS } from "@/lib/core";
import { addCustomCelebration, saveCelebrationDates, setBoost, setSuspended, takeDownEvent, transferEvent, type CustomInput } from "./actions";

type R = { ok: boolean; error?: string; note?: string };

/** A button that runs one admin action (already bound to its arguments), then refreshes the page. */
export function Act({ run, label, done, confirm, kind = "" }: { run: () => Promise<R>; label: string; done?: string; confirm?: string; kind?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button type="button" className={`btn sm ${kind}`} disabled={pending} onClick={() => {
      if (confirm && !window.confirm(confirm)) return;
      start(async () => { const r = await run(); if (!r.ok) return toast(r.error || "Something went wrong"); toast(r.note || done || "Saved"); router.refresh(); });
    }}>{pending ? "…" : label}</button>
  );
}

export function TransferForm({ events }: { events: { id: string; title: string; when: string }[] }) {
  const [id, setId] = useState(events[0]?.id || "");
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!events.length) return <p className="dim small" style={{ margin: 0 }}>You have no upcoming events to hand over. Create one first, then come back.</p>;
  return (
    <div className="aform">
      <label className="field"><span>Your event</span>
        <select value={id} onChange={(e) => setId(e.target.value)}>{events.map((e) => <option key={e.id} value={e.id}>{e.title} · {e.when}</option>)}</select></label>
      <label className="field"><span>Partner&apos;s email <small>· the one they sign in to Moona with</small></span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="partner@company.com" /></label>
      <button type="button" className="btn gold sm" style={{ justifySelf: "start" }} disabled={pending || !id} onClick={() => start(async () => {
        if (!window.confirm("Hand this event over? It will move to the partner's account and leave yours.")) return;
        const r = await transferEvent(id, email); if (!r.ok) return toast(r.error || "Failed"); toast(r.note || "Handed over"); setEmail(""); router.refresh();
      })}>{pending ? "Handing over…" : "Hand over"}</button>
    </div>
  );
}

export function ModerationForms() {
  const [ref, setRef] = useState(""), [why, setWhy] = useState(""), [email, setEmail] = useState(""), [why2, setWhy2] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="aform">
        <b>Take an event down</b>
        <label className="field"><span>Event link</span><input type="text" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="https://www.moona.ng/e/…" /></label>
        <label className="field"><span>Reason <small>· the host sees this</small></span><input type="text" maxLength={300} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. Misleading listing (Terms T9)" /></label>
        <button type="button" className="btn sm" style={{ justifySelf: "start" }} disabled={pending || !ref.trim()} onClick={() => start(async () => {
          if (!window.confirm("Take this event down? Its page will stop working and RSVPs will close.")) return;
          const r = await takeDownEvent(ref, why); toast(r.ok ? r.note || "Done" : r.error || "Failed"); if (r.ok) { setRef(""); setWhy(""); router.refresh(); }
        })}>Take down</button>
      </div>
      <div className="aform">
        <b>Suspend or unsuspend a host</b>
        <label className="field"><span>Host&apos;s sign-in email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field"><span>Reason <small>· for suspending; the host sees this</small></span><input type="text" maxLength={300} value={why2} onChange={(e) => setWhy2(e.target.value)} placeholder="e.g. Refunds not paid (Terms T7.6)" /></label>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn sm" disabled={pending || !email.trim()} onClick={() => start(async () => {
            if (!window.confirm("Suspend this host? They won't be able to create events or sell tickets.")) return;
            const r = await setSuspended(email, true, why2); toast(r.ok ? r.note || "Done" : r.error || "Failed"); if (r.ok) router.refresh();
          })}>Suspend</button>
          <button type="button" className="btn sm" disabled={pending || !email.trim()} onClick={() => start(async () => {
            const r = await setSuspended(email, false); toast(r.ok ? r.note || "Done" : r.error || "Failed"); if (r.ok) router.refresh();
          })}>Unsuspend</button>
        </div>
      </div>
    </div>
  );
}

export function BoostForm() {
  const [ref, setRef] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="aform">
      <label className="field"><span>Event link <small>· the host can copy it from their event page</small></span>
        <input type="text" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="https://www.moona.ng/e/…" /></label>
      <button type="button" className="btn gold sm" style={{ justifySelf: "start" }} disabled={pending || !ref.trim()} onClick={() => start(async () => {
        if (!window.confirm("Boost this event? Only do this once the host has paid.")) return;
        const r = await setBoost(ref, true); if (!r.ok) return toast(r.error || "Failed"); toast(r.note || "Boosted"); setRef(""); router.refresh();
      })}>{pending ? "Boosting…" : "⚡ Boost event"}</button>
    </div>
  );
}

export function DatesForm({ id, s, e, year }: { id: string; s: string; e: string; year: number }) {
  const [open, setOpen] = useState(false);
  const [a, setA] = useState(s), [b, setB] = useState(e);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!open) return <button type="button" className="btn sm" onClick={() => setOpen(true)}>Change dates</button>;
  return (
    <div className="row" style={{ gap: 6, alignItems: "end" }}>
      <input type="date" value={a} min={`${year}-01-01`} max={`${year}-12-31`} onChange={(x) => setA(x.target.value)} style={{ padding: "6px 10px", maxWidth: 160 }} />
      <input type="date" value={b} min={a} onChange={(x) => setB(x.target.value)} style={{ padding: "6px 10px", maxWidth: 160 }} />
      <button type="button" className="btn sm gold" disabled={pending} onClick={() => start(async () => {
        const r = await saveCelebrationDates(id, a, b, true); if (!r.ok) return toast(r.error || "Failed"); toast("Dates saved"); setOpen(false); router.refresh();
      })}>Save</button>
      <button type="button" className="btn sm" onClick={() => setOpen(false)}>Cancel</button>
    </div>
  );
}

const COUNTRIES: [string, string][] = [["", "All countries"], ["NG", "🇳🇬 Nigeria"], ["GH", "🇬🇭 Ghana"], ["KE", "🇰🇪 Kenya"], ["UG", "🇺🇬 Uganda"], ["TZ", "🇹🇿 Tanzania"], ["EG", "🇪🇬 Egypt"]];

export function CustomForm() {
  const blank: CustomInput = { name: "", emoji: "🎉", greeting: "", message: "", colourMain: "#FF1F8E", colourTwo: "#FFC41F", buttonKind: "", buttonText: "", starts: "", ends: "", yearly: false, country: "" };
  const [f, setF] = useState<CustomInput>(blank);
  const [pending, start] = useTransition();
  const router = useRouter();
  const up = (p: Partial<CustomInput>) => setF((x) => ({ ...x, ...p }));
  return (
    <div className="aform">
      <b>Add a celebration</b>
      <span className="dim small">For days that aren&apos;t in the calendar: a big match, a brand anniversary, a campaign. Yours show first when they overlap another theme.</span>
      <div className="two">
        <label className="field"><span>Name</span><input maxLength={40} value={f.name} onChange={(e) => up({ name: e.target.value })} placeholder="AFCON final" /></label>
        <label className="field"><span>Emoji</span><input maxLength={8} value={f.emoji} onChange={(e) => up({ emoji: e.target.value })} /></label>
      </div>
      <label className="field"><span>Greeting <small>· big text</small></span><input maxLength={60} value={f.greeting} onChange={(e) => up({ greeting: e.target.value })} placeholder="Up the Super Eagles!" /></label>
      <label className="field"><span>Message <small>· one line</small></span><input maxLength={120} value={f.message} onChange={(e) => up({ message: e.target.value })} placeholder="Watching with friends? Put it on Moona." /></label>
      <div className="two">
        <label className="field"><span>Main colour</span><input type="color" value={f.colourMain} onChange={(e) => up({ colourMain: e.target.value })} /></label>
        <label className="field"><span>Second colour</span><input type="color" value={f.colourTwo} onChange={(e) => up({ colourTwo: e.target.value })} /></label>
      </div>
      <div className="two">
        <label className="field"><span>From</span><input type="date" value={f.starts} onChange={(e) => up({ starts: e.target.value, ends: f.ends || e.target.value })} /></label>
        <label className="field"><span>To</span><input type="date" value={f.ends} min={f.starts} onChange={(e) => up({ ends: e.target.value })} /></label>
      </div>
      <div className="two">
        <label className="field"><span>Button opens</span><select value={f.buttonKind} onChange={(e) => up({ buttonKind: e.target.value })}>
          <option value="">No button</option>{Object.entries(KINDS).map(([k, v]: [string, any]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
        <label className="field"><span>Show in</span><select value={f.country} onChange={(e) => up({ country: e.target.value })}>{COUNTRIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      </div>
      {f.buttonKind && <label className="field"><span>Button text</span><input maxLength={40} value={f.buttonText} onChange={(e) => up({ buttonText: e.target.value })} placeholder="Plan a watch party" /></label>}
      <label className="sw"><input type="checkbox" checked={f.yearly} onChange={(e) => up({ yearly: e.target.checked })} /><span className="track" aria-hidden="true" /><span><b>Every year</b><small>Comes back on the same dates each year.</small></span></label>
      <button type="button" className="btn gold sm" style={{ justifySelf: "start" }} disabled={pending} onClick={() => start(async () => {
        const r = await addCustomCelebration(f); if (!r.ok) return toast(r.error || "Failed"); toast("Celebration added"); setF(blank); router.refresh();
      })}>{pending ? "Saving…" : "Add celebration"}</button>
    </div>
  );
}
