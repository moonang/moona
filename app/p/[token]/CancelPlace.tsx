"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui";
import { cancelPlaceAction } from "@/app/e/[slug]/actions";

export default function CancelPlace({ token }: { token: string }) {
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const router = useRouter();
  if (!sure) return <button type="button" className="btn sm" onClick={() => setSure(true)}>Can&apos;t make it? Cancel my place</button>;
  return (
    <div className="row" style={{ gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <span className="small">Give up your place? The host will see you&apos;re not coming.</span>
      <button type="button" className="btn sm gold" disabled={busy} onClick={async () => {
        setBusy(true); const r = await cancelPlaceAction(token); setBusy(false);
        if (!r.ok) return toast(r.error || "Couldn't cancel"); toast("Your place is cancelled"); router.refresh();
      }}>Yes, cancel</button>
      <button type="button" className="btn sm" onClick={() => setSure(false)}>Keep it</button>
    </div>
  );
}
