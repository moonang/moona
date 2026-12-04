import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { banks, paymentsReady, monnifyEnv } from "@/lib/monnify";
import { TICKET_FEE_FREE, TICKET_FEE_PRO } from "@/lib/core";
import PayoutForm from "./PayoutForm";

export const metadata = { title: "Get paid", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Where a host's ticket money goes. Set once, before their first paid event. */
export default async function Payouts() {
  if (isDemo()) notFound();
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/host/payouts");
  const { data: p } = await db.from("profiles").select("payout_bank, payout_account_name, payout_last4, payout_set_at, payout_env").eq("id", user.id).maybeSingle();
  const ready = paymentsReady();
  // A test (sandbox) account doesn't carry over to live Monnify: ask again.
  const current = !!p?.payout_set_at && p.payout_env === monnifyEnv();
  let list: { name: string; code: string }[] = [];
  if (ready) { try { list = await banks(); } catch { list = []; } }
  return (
    <section className="sec" style={{ maxWidth: 640 }}>
      <p className="dim small" style={{ margin: 0 }}><Link href="/host">← Your events</Link></p>
      <h1 style={{ fontSize: "clamp(28px,6vw,42px)", margin: "6px 0 8px" }}>Get <em>paid</em></h1>
      <p className="dim">When guests buy tickets, Monnify pays your share straight into this bank account on its settlement cycle (currently the same day). Moona never holds your money. You are the seller of your tickets, so refunds guests are owed come from you.</p>
      <ul className="perks-list" style={{ margin: "14px 0 18px" }}>
        <li><b>Moona&apos;s fee: {TICKET_FEE_FREE * 100}% per ticket, including VAT</b><span>{TICKET_FEE_PRO * 100}% with Moona Pro. Free events are always free.</span></li>
        <li><b>Monnify&apos;s processing charge</b><span>Comes out of your share, as with any payment provider.</span></li>
      </ul>
      {current && <div className="planbar boosted" style={{ marginBottom: 16 }}><b>✓ Paying into {p.payout_bank} ····{p.payout_last4}</b><div className="dim small">{p.payout_account_name}</div></div>}
      {!ready ? <p className="dim">Paid tickets are switching on soon. You&apos;ll add your bank account here.</p>
        : <>{p?.payout_set_at && !current && <p className="dim small">Your earlier bank account was added in test mode. Please add it again.</p>}<PayoutForm banks={list} hasAccount={current} /></>}
      <p className="dim small" style={{ marginTop: 18 }}>The account must be in your name or your business&apos;s name. Monnify checks the account holder&apos;s name with your bank. We keep only the bank, the name and the last four digits; Monnify keeps the full number.</p>
    </section>
  );
}
