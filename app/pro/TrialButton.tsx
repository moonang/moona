"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui";
import { trialAction } from "@/app/pay/actions";

export default function TrialButton() {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return <button type="button" className="btn gold block" disabled={busy} onClick={async () => {
    setBusy(true); const r = await trialAction(); setBusy(false);
    if (!r.ok) return toast(r.error || "Couldn't start the trial");
    toast("Welcome to Moona Pro. Your 30 days start now"); router.refresh();
  }}>{busy ? "Starting…" : "Start 30-day free trial"}</button>;
}
