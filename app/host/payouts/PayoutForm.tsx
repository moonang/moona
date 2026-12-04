"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui";
import { checkAccountAction, saveAccountAction } from "./actions";

export default function PayoutForm({ banks, hasAccount }: { banks: { name: string; code: string }[]; hasAccount: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(!hasAccount);
  const [bank, setBank] = useState(""), [acct, setAcct] = useState(""), [name, setName] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [agreed, setAgreed] = useState(false);
  if (!open) return <button type="button" className="btn sm" onClick={() => setOpen(true)}>Change account</button>;
  return (
    <div className="stack" style={{ gap: 12 }}>
      <label className="field"><span>Bank</span>
        <select value={bank} onChange={(e) => { setBank(e.target.value); setName(""); }}><option value="">Choose your bank</option>{banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></label>
      <label className="field"><span>Account number <small>· 10 digits</small></span>
        <input inputMode="numeric" maxLength={10} value={acct} onChange={(e) => { setAcct(e.target.value.replace(/\D/g, "")); setName(""); }} placeholder="0123456789" /></label>
      {name && <div className="ccard"><b>{name}</b><div className="dim small">Is this your account?</div></div>}
      {name && <label className="agree"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I&apos;m the seller of my tickets. I&apos;ll show my refund policy before guests pay, keep any cancellation charge to my actual loss, and pay refunds I owe within 7 business days (<a href="/terms" target="_blank" rel="noopener">Terms</a> T5.6 and T7, <a href="/refunds" target="_blank" rel="noopener">Refund Policy</a>).</span></label>}
      <p role="alert" style={{ color: "var(--bad)", margin: 0 }}>{err}</p>
      {!name ? <button type="button" className="btn gold" disabled={busy || !bank || acct.length !== 10} onClick={async () => {
          setBusy(true); setErr(""); const r = await checkAccountAction(acct, bank); setBusy(false);
          if (!r.ok) return setErr(r.error || "Couldn't check that account."); setName(r.name || "");
        }}>{busy ? "Checking…" : "Check account"}</button>
        : <button type="button" className="btn gold" disabled={busy || !agreed} onClick={async () => {
          setBusy(true); setErr(""); const r = await saveAccountAction(acct, bank, agreed); setBusy(false);
          if (!r.ok) return setErr(r.error || "Couldn't save."); toast("Bank account saved. You can sell tickets now."); setOpen(false); router.refresh();
        }}>{busy ? "Saving…" : "Yes, pay me here"}</button>}
    </div>
  );
}
