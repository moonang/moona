"use client";
import { useState } from "react";
import { toast } from "@/components/ui";
import { saveNameAction } from "./actions";

export default function NameForm({ initial }: { initial: string }) {
  const [name, setName] = useState(initial), [busy, setBusy] = useState(false);
  return (
    <label className="field"><span>Your name <small>· shown on receipts, and as the host name when you create an event</small></span>
      <div className="row" style={{ gap: 8 }}>
        <input type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn sm gold" disabled={busy || name.trim() === initial} onClick={async () => {
          setBusy(true); const r = await saveNameAction(name); setBusy(false); toast(r.ok ? "Saved" : r.error || "Couldn't save");
        }}>Save</button>
      </div>
    </label>
  );
}
