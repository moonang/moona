import Link from "next/link";
import { isDemo, userClient } from "@/lib/supabase/server";
import { paymentsReady } from "@/lib/monnify";
import { proPriceFor } from "@/lib/payments";
import { money, PRO_LIST_PRICE_NGN, PRO_PRICE_NGN, TICKET_FEE_PRO, TICKET_FEE_FREE, SUPPORT_EMAIL } from "@/lib/core";
import PayButton from "@/components/PayButton";
import { proAction } from "@/app/pay/actions";
import TrialButton from "./TrialButton";

export const metadata = { title: "Moona Pro" };
export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

/** Moona Pro: what it includes, the price, and buying or renewing it. Only lists what the app actually does today. */
export default async function Pro() {
  let user: { id: string } | null = null, prof: any = null, price = { price: PRO_PRICE_NGN, locked: false, early: true } as { price: number; locked: boolean; early: boolean; left?: number };
  if (!isDemo()) {
    const db = await userClient();
    user = (await db.auth.getUser()).data.user;
    if (user) {
      prof = (await db.from("profiles").select("pro_until, pro_trial_used_at, pro_price_ngn, pro_price_locked_until").eq("id", user.id).maybeSingle()).data;
      price = await proPriceFor(user.id);
    }
  }
  const active = !!prof?.pro_until && Date.parse(prof.pro_until) > Date.now();
  const ready = paymentsReady();
  return (
    <section className="sec" style={{ maxWidth: 640, margin: "0 auto" }}>
      <h1 style={{ fontSize: "clamp(32px,7vw,52px)" }}>✦ Moona <em>Pro</em></h1>
      {active && <div className="planbar boosted" style={{ marginBottom: 18 }}><div className="row between"><b>✦ You have Moona Pro</b><span className="dim small">until {day(prof.pro_until)}</span></div>
        {prof.pro_price_locked_until && <div className="dim small" style={{ marginTop: 6 }}>Your price, {money(prof.pro_price_ngn)} a year, is fixed until {day(prof.pro_price_locked_until)}.</div>}</div>}
      <div className="boostprice"><b>{money(price.price)}</b>{price.early && !price.locked && price.price < PRO_LIST_PRICE_NGN && <s className="dim">{money(PRO_LIST_PRICE_NGN)}</s>}<span>a year, including 7.5% VAT · paid once a year</span></div>
      {price.early && !price.locked && <div className="ccard" style={{ margin: "12px 0" }}><b>🔒 Early-subscriber price, fixed for 2 years</b>
        <div className="dim small">For the first 500 subscribers{typeof price.left === "number" ? ` (${price.left} left)` : ""}. Your {money(PRO_PRICE_NGN)} a year stays the same for your first two years. After the first 500, the price is {money(PRO_LIST_PRICE_NGN)} a year.</div></div>}
      <ul className="perks-list" style={{ margin: "18px 0" }}>
        <li><b>Unlimited guests on every event</b><span>No 100-guest cap and no Boosts to buy.</span></li>
        <li><b>Guest list downloads</b><span>A spreadsheet of every event&apos;s guests and answers, for your caterer, security or venue.</span></li>
        <li><b>Lower ticket fee: {TICKET_FEE_PRO * 100}%</b><span>Instead of {TICKET_FEE_FREE * 100}% on the free plan. Monnify&apos;s processing charge applies as usual.</span></li>
      </ul>
      <p className="dim small">Coming to Pro: repeating events with one link for the season, your own logo and colours, co-hosts, guest reports, sponsor showcase and certificates. We&apos;ll tell you as each one arrives.</p>
      {!user && !isDemo() && <Link className="btn gold block" href="/login?next=/pro">Sign in to get Moona Pro</Link>}
      {isDemo() && <p className="dim">Payments switch on once Moona&apos;s database is connected.</p>}
      {user && <div className="stack" style={{ gap: 10 }}>
        {!active && !prof?.pro_trial_used_at && <><TrialButton /><p className="dim small" style={{ margin: 0 }}>No card needed. After 30 days you go back to the free plan unless you pay.</p></>}
        {ready ? <PayButton run={proAction} block kind={active || prof?.pro_trial_used_at ? "gold" : ""} label={active ? `Add a year · ${money(price.price)}` : `Pay ${money(price.price)} for a year`} />
          : <p className="dim small" style={{ margin: 0 }}>Paying online is switching on soon. To pay now, email <a href={`mailto:${SUPPORT_EMAIL}?subject=Moona%20Pro`}>{SUPPORT_EMAIL}</a>.</p>}
        <div className="paynote"><b>How you pay</b><span>Bank transfer, card or USSD on Monnify&apos;s secure page. Payments are processed by <b>Sports DNA Ltd</b>, owner of Moona. Pro doesn&apos;t renew by itself, so you&apos;re never charged without choosing to pay. This page shows when yours ends. See <Link href="/terms">Terms</Link> and <Link href="/refunds">Refunds</Link>.</span></div>
      </div>}
    </section>
  );
}
