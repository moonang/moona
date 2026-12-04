"use client";
import { useId, useState } from "react";
import { toast } from "@/components/ui";

type Go = { ok: true; url: string } | { ok: false; error: string };

/**
 * Runs a server action that returns Monnify's checkout link, then goes there.
 * Before any payment the person ticks that they agree to the Terms and Refund Policy (a clear, separate step,
 * as the FCCPC's draft Consumer Protection Regulations expect); the server refuses a payment without it.
 */
export default function PayButton({ run, label, kind = "gold", block = false }: { run: (agreed: boolean) => Promise<Go>; label: string; kind?: string; block?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const id = useId();
  return (
    <div className="paybox">
      <label className="agree" htmlFor={id}>
        <input id={id} type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>I agree to Moona&apos;s <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/refunds" target="_blank" rel="noopener">Refund Policy</a>.</span>
      </label>
      <button type="button" className={`btn ${kind} ${block ? "block" : "sm"}`} disabled={busy || !agreed} onClick={async () => {
        setBusy(true);
        const r = await run(true);
        if ("url" in r) { window.location.href = r.url; return; }
        setBusy(false); toast(r.error);
      }}>{busy ? "Opening payment…" : label}</button>
    </div>
  );
}
