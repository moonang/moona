"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui";
import { markRefundedAction } from "../actions";

/** After paying a guest back from their own account, the host records it here. Part refunds allowed (a cancellation charge). */
export default function RefundButton({ slug, id, paid }: { slug: string; id: string; paid: number }) {
  const [open, setOpen] = useState(false), [amt, setAmt] = useState(paid), [busy, setBusy] = useState(false);
  const router = useRouter();
  if (!open) return <button type="button" className="btn sm" style={{ marginLeft: 8 }} onClick={() => setOpen(true)}>Mark refunded</button>;
  return (
    <span className="row" style={{ gap: 6, marginTop: 6, alignItems: "center" }}>
      <span className="dim small">Refunded ₦</span>
      <input type="number" min={1} max={paid} value={amt} onChange={(e) => setAmt(Math.max(0, Math.floor(+e.target.value || 0)))} style={{ maxWidth: 120, padding: "6px 10px" }} aria-label="Amount refunded in naira" />
      <button type="button" className="btn sm gold" disabled={busy} onClick={async () => {
        setBusy(true); const r = await markRefundedAction(slug, id, amt); setBusy(false);
        if (!r.ok) return toast(r.error || "Couldn't save"); toast("Refund recorded. We've let the guest know."); setOpen(false); router.refresh();
      }}>{busy ? "…" : "Save"}</button>
      <button type="button" className="btn sm" onClick={() => setOpen(false)}>Cancel</button>
      <span className="dim small" style={{ flexBasis: "100%" }}>Pay the guest first, from your own account. Anything you keep must be a reasonable cancellation charge (Refund Policy R2).</span>
    </span>
  );
}
