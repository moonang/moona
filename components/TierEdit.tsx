"use client";
import Link from "next/link";
import { MAX_TIERS, type TierInput } from "@/lib/tiers";
import { TICKET_FEE_FREE, TICKET_FEE_PRO } from "@/lib/core";

/** Ticket types for Create and Edit. `locked` ids have sales: their price can't change and they can't be removed. */
export default function TierEdit({ tiers, set, canSell, paymentsLive, pro, approval, gbp, locked = [] }: {
  tiers: TierInput[]; set: (t: TierInput[]) => void; canSell: boolean; paymentsLive: boolean; pro: boolean; approval: boolean; gbp: boolean; locked?: string[];
}) {
  const paid = tiers.some((t) => t.price > 0);
  const up = (i: number, p: Partial<TierInput>) => set(tiers.map((t, j) => (j === i ? { ...t, ...p } : t)));
  return (
    <div className="field"><span>Tickets <small>· price 0 means free</small></span>
      <div className="tieredit">
        {tiers.map((t, i) => {
          const sold = !!t.id && locked.includes(t.id);
          return (
            <div className="li" key={i}>
              <input type="text" value={t.name} maxLength={60} aria-label={`Ticket ${i + 1} name`} placeholder="e.g. Regular" onChange={(e) => up(i, { name: e.target.value })} />
              <input type="number" min={0} step={100} value={t.price} aria-label={`Ticket ${i + 1} price in naira`} disabled={sold || (!paymentsLive && t.price === 0)}
                title={sold ? "Tickets of this type have been sold, so its price is fixed." : undefined}
                onChange={(e) => up(i, { price: Math.max(0, Math.floor(+e.target.value || 0)) })} />
              <button type="button" className="x" aria-label="Remove ticket type" disabled={tiers.length < 2 || sold} onClick={() => set(tiers.filter((_, j) => j !== i))}>×</button>
            </div>
          );
        })}
        {tiers.length < MAX_TIERS && <button type="button" className="btn sm" style={{ justifySelf: "start" }} onClick={() => set([...tiers, { name: "", price: 0 }])}>+ Ticket type</button>}
      </div>
      {!paymentsLive && <small className="dim">Selling tickets on Moona is switching on soon. For now tickets are free; you can link to tickets sold elsewhere below.</small>}
      {paymentsLive && gbp && paid && <small style={{ color: "var(--bad)" }}>Paid tickets are in naira for now. London events can link to tickets sold elsewhere.</small>}
      {paymentsLive && approval && paid && <small style={{ color: "var(--bad)" }}>Paid tickets can&apos;t be combined with &quot;I&apos;ll approve each guest&quot;. Turn approval off, or keep tickets free.</small>}
      {paymentsLive && paid && !canSell && <div className="overlimit"><b>Add your bank account first</b><span>So Monnify knows where to pay your ticket money. It takes a minute, and opens in a new tab so you don&apos;t lose this form.</span>
        <a className="btn sm gold" href="/host/payouts" target="_blank" rel="noopener">Add bank account</a><span className="dim">Then come back and press Next.</span></div>}
      {paymentsLive && <div className="paynote"><b>How you get paid</b><span>Guests pay by bank transfer, card or USSD through Monnify. Your share goes straight to your bank account (currently the same day), and Moona&apos;s fee ({(pro ? TICKET_FEE_PRO : TICKET_FEE_FREE) * 100}%, including VAT) is taken automatically. Monnify&apos;s processing charge comes out of your share. You owe guests any refunds under your policy and the law. <Link href="/host/payouts" target="_blank">Your payout account</Link></span></div>}
    </div>
  );
}
