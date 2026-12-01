"use client";
import { useState, useTransition } from "react";
import { guestAction, listingAction } from "../actions";
import { toast } from "@/components/ui";

export function GuestButtons({ slug, id, status, checkedIn }: { slug: string; id: string; status: string; checkedIn: boolean }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState<string | null>(null);
  const run = (a: "approve" | "decline" | "checkin" | "undo-checkin", msg: string) => start(async () => {
    const r = await guestAction(slug, id, a);
    if (!r.ok) { toast(r.error || "Something went wrong"); return; }
    setDone(a); toast(msg);
  });
  if (status === "pending" && !done) return (
    <div className="row" style={{ gap: 6 }}>
      <button className="btn sm gold" type="button" disabled={pending} onClick={() => run("approve", "Approved. We've emailed their pass.")}>Approve</button>
      <button className="btn sm" type="button" disabled={pending} onClick={() => run("decline", "Declined")}>Decline</button>
    </div>
  );
  if (status !== "going" && done !== "approve") return null;
  const isIn = done === "checkin" || (checkedIn && done !== "undo-checkin");
  return isIn
    ? <button className="btn sm" type="button" disabled={pending} onClick={() => run("undo-checkin", "Check-in undone")}>✓ Checked in · undo</button>
    : <button className="btn sm" type="button" disabled={pending} onClick={() => run("checkin", "Checked in")}>Check in</button>;
}

export function ListingButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState("");
  if (done) return <span className="pill">{done}</span>;
  return (
    <div className="row" style={{ gap: 6 }}>
      <button className="btn sm gold" type="button" disabled={pending} onClick={() => start(async () => { const r = await listingAction(id, "approved"); r.ok ? setDone("Approved") : toast(r.error || "Failed"); })}>Approve</button>
      <button className="btn sm" type="button" disabled={pending} onClick={() => start(async () => {
        const note = window.prompt("Reason shown to the host (optional)") ?? "";
        const r = await listingAction(id, "rejected", note); r.ok ? setDone("Declined") : toast(r.error || "Failed"); })}>Decline</button>
    </div>
  );
}
