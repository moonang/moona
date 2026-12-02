"use client";
import { useState, useTransition } from "react";
import { joinWaitlist } from "@/app/waitlist-action";

/** One coming-soon city with a "Notify me" email box. */
export default function NotifyMe({ slug, name }: { slug: string; name: string }) {
  const [open, setOpen] = useState(false), [email, setEmail] = useState(""), [msg, setMsg] = useState(""), [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="soonrow">
      <div className="row between" style={{ gap: 8 }}>
        <b>{name}</b>
        {done ? <span className="pill ok">We&apos;ll tell you</span> : !open && <button type="button" className="btn sm" onClick={() => setOpen(true)}>Notify me</button>}
      </div>
      {open && !done && (
        <form className="row" style={{ gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
          start(async () => { const r = await joinWaitlist(slug, email, String(f.get("website") || "")); if (!r.ok) return setMsg(r.error || "Try again"); setDone(true); }); }}>
          <div aria-hidden="true" style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}><input name="website" tabIndex={-1} autoComplete="off" /></div>
          <input type="email" required placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1, minWidth: 180, padding: "8px 12px" }} aria-label={`Email for ${name}`} />
          <button className="btn sm gold" disabled={pending}>{pending ? "…" : "Notify me"}</button>
          <small className="dim" style={{ flexBasis: "100%" }}>One email when Moona opens there. Nothing else. <a href="/privacy">Privacy</a></small>
          {msg && <small role="alert" style={{ color: "var(--bad)", flexBasis: "100%" }}>{msg}</small>}
        </form>
      )}
    </div>
  );
}
