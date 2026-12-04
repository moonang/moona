"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import OverLimit from "@/components/OverLimit";
import TierEdit from "@/components/TierEdit";
import { KINDS, KIND_CAT, CATEGORIES, FREE_GUEST_CAP, BOOST_PRICE_NGN, OVER_LIMIT_MSG, fmt, money, moonInfo, ymd, zonedToIso } from "@/lib/core";
import { drawPoster, moonCanvas } from "@/lib/art";
import { Poster } from "@/components/Poster";
import { uploadFlyer, FLYER_TYPES, FLYER_MAX_MB } from "./flyer";
import { createEventAction, sellCheckAction, type CreateInput } from "./actions";

type Wiz = Omit<CreateInput, "kind"> & { kind: string | null; step: number };
export type Places = { cities: { slug: string; name: string; tz: string; flag: string }[]; tzs: string[]; city: string };
/** Readable names for the time zones on offer. */
export const TZ_LABEL: Record<string, string> = { "Africa/Lagos": "West Africa (WAT)", "Africa/Nairobi": "East Africa (EAT)", "Africa/Accra": "Ghana (GMT)", "Africa/Kampala": "East Africa (EAT)", "Africa/Dar_es_Salaam": "East Africa (EAT)", "Africa/Cairo": "Egypt (EET)", "Europe/London": "London (UK)" };
const STEP_TITLES = [<>What&apos;s the <em>occasion?</em></>, <>Name it, <em>pick a night</em></>, <>Where, and <em>who?</em></>, <>The <em>details</em></>, <>Write the <em>invitation</em></>];
const PLACEHOLDER: Record<string, string> = { birthday: "Zara turns 7!", playdate: "Ife's Saturday Playdate", hen: "Adaeze's Hen Weekend", retreat: "Team Retreat 2027", launch: "Brightwell Shop Launch", committee: "Parents' Committee: January", workshop: "Intro to Cake Decorating", catchup: "Uni girls catch-up", training: "Ikoyi Strikers: Tuesday Training", webinar: "AI and Your Contracts: Live Webinar", lunch: "Friday Founders Lunch", sippaint: "Sip & Paint: Sunset Edition", teammeet: "Q1 Team Meetup", cinema: "Movie night: opening weekend", wedding: "Ada & Tobi's Wedding", babyshower: "Baby Okafor's Shower", naming: "Naming Ceremony for Baby Eze", dinner: "Friday Supper Club", other: "Housewarming" };
const DURATIONS: [number, string][] = [[60, "1 hour"], [90, "1½ hours"], [120, "2 hours"], [180, "3 hours"], [480, "A day"], [960, "Overnight"], [2880, "A weekend"]];

function newWiz(kind: string | null, title: string, places: Places): Wiz {
  const home = places.cities.find((c) => c.slug === places.city) || places.cities[0];
  const w: Wiz = { step: 0, kind: null, title: "", host: "", date: ymd(Date.now() + 14 * 864e5), time: "14:00", tz: home?.tz || "Africa/Lagos", city: home?.slug || "lagos", mins: 180, repeat: "none", repeatCount: 8,
    visibility: "public", category: "social", mode: "In person", venue: "", capacity: 30, hide: false, approval: false, plus: true, maxPlus: 1,
    questions: [], bring: [], cert: false, cpd: 0, about: "", flyer: null, ticketUrl: "", refund: "", tiers: [{ name: "Guest", price: 0 }] };
  return kind ? { ...applyKind(w, kind), title } : w;
}
function applyKind(w: Wiz, kind: string): Wiz {
  const k = KINDS[kind];
  return { ...w, kind, step: 1, category: KIND_CAT[kind] || "social", visibility: k.vis, mins: DURATIONS.some(([v]) => v === k.mins) ? k.mins : 120, capacity: k.cap,
    mode: k.mode, approval: k.approval, hide: k.hide, plus: k.plus, maxPlus: Math.max(1, k.maxPlus), cert: k.cert, cpd: k.cert ? 2 : 0,
    questions: [...k.questions], bring: [...k.bring] };
}

function OccTile({ kind, i, pressed, onPick }: { kind: string; i: number; pressed: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), v = KINDS[kind];
  useEffect(() => { if (ref.current) drawPoster(ref.current, { id: "occ-" + kind, kind, title: "", start: new Date(Date.now() + i * 3.7 * 864e5).toISOString() }, undefined); }, [kind, i]);
  return (
    <button type="button" aria-pressed={pressed} onClick={onPick}>
      <canvas ref={ref} aria-hidden="true" />
      <span>{v.label}{v.sub && <small style={{ display: "block", fontFamily: "var(--sans)", fontSize: 12, fontWeight: 600, opacity: 0.8, marginTop: 4 }}>{v.sub}</small>}</span>
    </button>
  );
}

function MoonDay({ day, pressed, onPick }: { day: string; pressed: boolean; onPick: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mi = moonInfo(zonedToIso(day, "20:00", "Africa/Lagos")), dt = new Date(day + "T12:00:00Z");
  useEffect(() => { if (ref.current) moonCanvas(ref.current, mi.frac, 2, document.documentElement.dataset.mode === "day" ? "222,210,244" : undefined); }, [mi.frac]);
  const first = fmt(dt, "UTC", { day: "numeric" }) === "1";
  return (
    <button type="button" className={`md ${mi.lit >= 97 ? "full" : ""}`} aria-pressed={pressed} onClick={onPick}
      aria-label={`${fmt(dt, "UTC", { weekday: "long", day: "numeric", month: "long" })}, ${mi.name}`}>
      <span className="mo">{first ? fmt(dt, "UTC", { month: "short" }) : ""}</span><canvas ref={ref} aria-hidden="true" />
      <span className="dn">{fmt(dt, "UTC", { day: "numeric" })}</span><span className="wd">{fmt(dt, "UTC", { weekday: "short" })}</span>
    </button>
  );
}

function Switch({ on, set, title, sub }: { on: boolean; set: (v: boolean) => void; title: string; sub: string }) {
  return (
    <label className="sw"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><span className="track" aria-hidden="true" />
      <span><b>{title}</b><small>{sub}</small></span></label>
  );
}

function ListEdit({ items, set, label, placeholder }: { items: string[]; set: (v: string[]) => void; label: string; placeholder: string }) {
  return (
    <div className="listedit">
      {items.map((v, i) => (
        <div className="li" key={i}>
          <input type="text" value={v} aria-label={`${label} ${i + 1}`} placeholder={placeholder} maxLength={200}
            onChange={(e) => set(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="x" aria-label="Remove" onClick={() => set(items.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn sm" style={{ justifySelf: "start" }} onClick={() => set([...items, ""])}>+ Add</button>
    </div>
  );
}

export default function CreateWizard({ demo, userId, pro, initialKind, initialTitle, places, canSell = false, paymentsLive = false }: { demo: boolean; userId: string; pro: boolean; initialKind: string | null; initialTitle: string; places: Places; canSell?: boolean; paymentsLive?: boolean }) {
  const router = useRouter();
  const [w, setW] = useState<Wiz>(() => newWiz(initialKind, initialTitle, places));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [flyerBusy, setFlyerBusy] = useState(false);
  const up = (p: Partial<Wiz>) => setW((x) => ({ ...x, ...p }));
  const s = w.step;
  const days = useMemo(() => [...Array(45)].map((_, i) => ymd(Date.now() + i * 864e5)), []);
  useEffect(() => { window.scrollTo(0, 0); setErr(""); }, [s]);
  useEffect(() => { if (s === 1) document.querySelector(".md[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" }); }, [s]);

  const overLimit = w.capacity > FREE_GUEST_CAP && !pro;
  let start = new Date().toISOString();
  try { start = zonedToIso(w.date, w.time, w.tz); } catch {}
  const draft = { slug: "draft", kind: w.kind || "other", title: w.title || "Your event", start, tz: w.tz, flyer: w.flyer };

  async function next() {
    if (s === 1) {
      if (!w.title.trim() || !w.host.trim()) return setErr("Give your event a name and say who's hosting.");
      if (Date.parse(start) < Date.now()) return setErr("That date and time have already passed.");
    }
    if (s === 2 && overLimit) return setErr(OVER_LIMIT_MSG);
    if (s === 3 && w.tiers.some((t) => t.price > 0)) {
      if (w.tiers.some((t) => !t.name.trim())) return setErr("Give each ticket type a name.");
      if (w.tiers.some((t) => t.price > 0 && t.price < 100)) return setErr("Paid tickets start at ₦100. Use 0 for free.");
      setBusy(true); const c = await sellCheckAction(w.approval, w.tz); setBusy(false);
      if (!c.ok) return setErr(c.error || "Paid tickets aren't available yet.");
    }
    if (s === 4) return publish();
    up({ step: s + 1 });
  }
  async function publish() {
    if (demo) return setErr("Publishing switches on once Moona's database is connected.");
    if (overLimit) { up({ step: 2 }); return setErr(OVER_LIMIT_MSG); }
    setBusy(true); setErr("");
    const { step, kind, ...rest } = w;
    const r = await createEventAction({ ...rest, kind: kind || "other" });
    if ("error" in r) { setBusy(false); return setErr(r.error); }
    router.push(`/e/${r.slug}?new=1`);
  }
  async function onFlyer(file?: File) {
    if (!file) return;
    if (demo) return setErr("Flyer uploads switch on once Moona's database is connected.");
    setFlyerBusy(true); setErr("");
    try { up({ flyer: await uploadFlyer(file, userId) }); } catch (e: any) { setErr(e?.message || "Couldn't upload that image."); }
    setFlyerBusy(false);
  }
  const capHint = w.capacity > FREE_GUEST_CAP && !pro ? `· over ${FREE_GUEST_CAP} needs an Event Boost (${money(BOOST_PRICE_NGN)}) or Moona Pro` : `· free up to ${FREE_GUEST_CAP}`;

  return (
    <div className="wiz">
      {s > 0 && <div className="prev"><Poster ev={draft} size="card" /><p className="dim small" style={{ margin: "10px 4px 0" }}>Your cover shows the real moon on the night you pick.</p></div>}
      <div className="stack" style={{ gap: 22 }}>
        <div className="progress" aria-label={`Step ${s + 1} of 5`}>{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= s ? "on" : ""} />)}</div>
        <h1>{STEP_TITLES[s]}</h1>
        <div className="stack" style={{ gap: 18 }}>
          {s === 0 && (<>
            <p className="dim" style={{ margin: 0 }}>Pick one and we&apos;ll set up the right questions, privacy and guest options. You can change anything later.</p>
            <div className="occ">{Object.keys(KINDS).map((k, i) => <OccTile key={k} kind={k} i={i} pressed={w.kind === k} onPick={() => setW((x) => applyKind(x, k))} />)}</div>
          </>)}

          {s === 1 && (<>
            <label className="field"><span>Event name</span><input className="big" type="text" maxLength={120} placeholder={PLACEHOLDER[w.kind || "other"]} value={w.title} onChange={(e) => up({ title: e.target.value })} /></label>
            <label className="field"><span>Hosted by</span><input type="text" maxLength={120} placeholder="Your name or company" value={w.host} onChange={(e) => up({ host: e.target.value })} /></label>
            <div className="field"><span>When? <small>· the moons show each night&apos;s phase</small></span>
              <div className="mstrip" role="group" aria-label="Pick a date">{days.map((d) => <MoonDay key={d} day={d} pressed={w.date === d} onPick={() => up({ date: d })} />)}</div>
              <label className="dim small" style={{ display: "flex", gap: 10, alignItems: "center" }}>Further ahead?
                <input type="date" value={w.date} min={days[0]} onChange={(e) => up({ date: e.target.value })} style={{ maxWidth: 190, padding: "8px 12px" }} /></label></div>
            <div className="row" style={{ gap: 12, alignItems: "end" }}>
              <label className="field" style={{ flex: 1, minWidth: 130 }}><span>Starts</span><input type="time" value={w.time} onChange={(e) => up({ time: e.target.value })} /></label>
              <label className="field" style={{ flex: 1, minWidth: 150 }}><span>Time zone</span>
                <select value={w.tz} onChange={(e) => up({ tz: e.target.value })}>{places.tzs.map((z) => <option key={z} value={z}>{TZ_LABEL[z] || z}</option>)}</select></label>
              <label className="field" style={{ flex: 1, minWidth: 150 }}><span>How long</span>
                <select value={w.mins} onChange={(e) => up({ mins: +e.target.value })}>{DURATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            </div>
            {/* Repeating events: the database stores a series, but guests can't yet see or pick sessions, so this stays off until that's built (see DEVELOPER_NOTES 9n). */}
            <p className="dim small" style={{ margin: 0 }}>🔁 Repeating events (weekly, every 2 weeks or monthly, one link for the season) are coming to Moona Pro.</p>
          </>)}

          {s === 2 && (<>
            <div className="vis" role="radiogroup" aria-label="Who can see this event">
              <button type="button" role="radio" aria-checked={w.visibility === "public"} onClick={() => up({ visibility: "public" })}><span className="vi">🌍</span><b>Public</b><small>Listed on What&apos;s on once Moona approves it. Anyone can find it and join.</small></button>
              <button type="button" role="radio" aria-checked={w.visibility === "private"} onClick={() => up({ visibility: "private" })}><span className="vi">🔒</span><b>Private</b><small>Invitation only. Only people with your link can see it.</small></button>
            </div>
            {w.visibility === "public" && <div className="field"><span>Category <small>· where it shows on What&apos;s on</small></span>
              <div className="seg catseg" role="group" aria-label="Category">{CATEGORIES.map((c) => <button key={c.key} type="button" aria-pressed={w.category === c.key} onClick={() => up({ category: c.key })}>{c.emoji} {c.label}</button>)}</div></div>}
            <label className="field"><span>City <small>· where it shows on What&apos;s on</small></span>
              <select value={w.city} onChange={(e) => { const c = places.cities.find((x) => x.slug === e.target.value); up({ city: e.target.value, ...(c ? { tz: c.tz } : {}) }); }}>
                {places.cities.map((c) => <option key={c.slug} value={c.slug}>{c.flag} {c.name}</option>)}</select></label>
            <div className="seg" role="group" aria-label="Format">
              {(["In person", "Online"] as const).map((m) => <button key={m} type="button" aria-pressed={w.mode === m} onClick={() => up({ mode: m })}>{m}</button>)}
            </div>
            <label className="field"><span>{w.mode === "Online" ? "Meeting link" : "Address"}</span>
              <input type="text" maxLength={300} placeholder={w.mode === "Online" ? "Zoom or Teams link" : "Street, area, city"} value={w.venue} onChange={(e) => up({ venue: e.target.value })} /></label>
            <div className="field"><span>Guest limit <small>{capHint}</small></span>
              <div className="stepper">
                <button type="button" aria-label="Fewer" onClick={() => up({ capacity: Math.max(1, w.capacity - (w.capacity > 50 ? 5 : 1)) })}>−</button>
                <input type="number" min={1} value={w.capacity} aria-label="Guest limit" onChange={(e) => up({ capacity: Math.max(1, +e.target.value || 1) })} />
                <button type="button" aria-label="More" onClick={() => up({ capacity: w.capacity + (w.capacity >= 50 ? 5 : 1) })}>+</button>
              </div>
              {overLimit && <OverLimit capacity={w.capacity} eventTitle={w.title.trim()} paymentsLive={paymentsLive} onReset={() => { up({ capacity: FREE_GUEST_CAP }); setErr(""); }} />}</div>
            <Switch on={w.hide} set={(v) => up({ hide: v })} title="Keep the address private" sub="Guests only see the area until you confirm them. Good for homes and kids' events." />
            <Switch on={w.approval} set={(v) => up({ approval: v })} title="I'll approve each guest" sub="People ask to join, you say yes or no." />
            <Switch on={w.plus} set={(v) => up({ plus: v })} title="Guests can bring someone" sub="Plus-ones count towards your limit." />
            {w.plus && <div className="field"><span>Up to</span><div className="seg" role="group">{[1, 2, 3].map((n) => <button key={n} type="button" aria-pressed={w.maxPlus === n} onClick={() => up({ maxPlus: n })}>+{n} each</button>)}</div></div>}
          </>)}

          {s === 3 && (<>
            <div className="field"><span>Questions for guests <small>· name and email are always asked; WhatsApp is optional</small></span>
              <ListEdit items={w.questions} set={(v) => up({ questions: v })} label="Question" placeholder="e.g. Dietary needs" /></div>
            <div className="field"><span>Who&apos;s bringing what <small>· optional</small></span>
              <ListEdit items={w.bring} set={(v) => up({ bring: v })} label="Item" placeholder="e.g. Ice" /></div>
            <TierEdit tiers={w.tiers} set={(t) => up({ tiers: t })} canSell={canSell} paymentsLive={paymentsLive} pro={pro} approval={w.approval} gbp={w.tz === "Europe/London"} />
            {w.tiers.some((t) => t.price > 0) && <label className="field"><span>Your refund policy <small>· shown before guests pay. Blank = Moona&apos;s standard policy. A cancellation charge can be no more than your actual loss, and none if the guest died or went into hospital</small></span>
              <textarea maxLength={1000} placeholder="e.g. Full refund up to 7 days before the event. No refunds after that." value={w.refund || ""} onChange={(e) => up({ refund: e.target.value })} /></label>}
            <label className="field"><span>Selling tickets elsewhere? <small>· optional link, e.g. your ticketing page</small></span>
              <input type="url" inputMode="url" maxLength={500} placeholder="https://" value={w.ticketUrl} onChange={(e) => up({ ticketUrl: e.target.value })} /></label>
            <Switch on={w.cert} set={(v) => up({ cert: v })} title="Certificates of attendance" sub="For classes and workshops. Ticked-in guests get one afterwards." />
            {w.cert && <label className="field"><span>CPD hours</span><input type="number" min={0} step={0.5} value={w.cpd} onChange={(e) => up({ cpd: Math.max(0, +e.target.value || 0) })} style={{ maxWidth: 140 }} /></label>}
          </>)}

          {s === 4 && (<>
            <div className="field"><span>Your flyer <small>· optional. Upload your own design, or we&apos;ll make a poster for you</small></span>
              <div className="flyerbox">
                {w.flyer ? <img src={w.flyer} alt="Your flyer" /> : <div className="flyerempty">🖼️<span>JPG, PNG or WebP · up to {FLYER_MAX_MB} MB</span></div>}
                <div className="row" style={{ gap: 8 }}>
                  <label className="btn sm">{flyerBusy ? "Uploading…" : w.flyer ? "Change flyer" : "Upload flyer"}
                    <input type="file" accept={FLYER_TYPES.join(",")} hidden disabled={flyerBusy} onChange={(e) => { onFlyer(e.target.files?.[0]); e.target.value = ""; }} /></label>
                  {w.flyer && <button type="button" className="btn sm" onClick={() => up({ flyer: null })}>Remove</button>}
                </div>
              </div>
              <small className="dim">Only use images, logos and photos you have permission to use.</small></div>
            <label className="field"><span>Your message to guests</span>
              <textarea maxLength={4000} placeholder="What's happening, who's it for, anything guests need to know" value={w.about} onChange={(e) => up({ about: e.target.value })} /></label>
            {w.visibility === "public" && <p className="dim small" style={{ margin: 0 }}>🌍 Public events appear on What&apos;s on once the Moona team has approved them, usually within a day. Your link works straight away.</p>}
          </>)}
        </div>
        {s > 0 && (<>
          <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>{err}</p>
          <div className="wfoot">
            <button className="btn" type="button" onClick={() => up({ step: s - 1 })} disabled={busy}>Back</button>
            <button className="btn gold" type="button" onClick={next} disabled={busy || flyerBusy}>{s === 4 ? (busy ? "Publishing…" : "Publish ✦") : "Next"}</button>
          </div>
        </>)}
        {s === 0 && err && <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>{err}</p>}
      </div>
    </div>
  );
}
