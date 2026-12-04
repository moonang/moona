import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import SignOut from "@/components/SignOut";
import NameForm from "./NameForm";

export const metadata = { title: "Your account", robots: { index: false } };
export const dynamic = "force-dynamic";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });

export default async function Account() {
  if (isDemo()) notFound();
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/account");
  const { data: p } = await db.from("profiles").select("display_name, pro_until, payout_bank, payout_last4, payout_set_at, is_admin, suspended_at").eq("id", user.id).maybeSingle();
  const pro = !!p?.pro_until && Date.parse(p.pro_until) > Date.now();
  return (
    <section className="sec" style={{ maxWidth: 620 }}>
      <h1 style={{ fontSize: "clamp(30px,6vw,44px)" }}>Your <em>account</em></h1>
      {p?.suspended_at && <div className="overlimit" role="alert"><b>Your account is suspended</b><span>You can&apos;t create events or sell tickets. Email <a href="mailto:support@moona.ng">support@moona.ng</a> to talk to us.</span></div>}
      <div className="stack" style={{ gap: 14 }}>
        <div className="arow"><b>Signed in as</b><span>{user.email}</span></div>
        <NameForm initial={p?.display_name || ""} />
        <div className="arow"><b>Plan</b><span>{pro ? <>✦ Moona Pro until {day(p!.pro_until)}</> : "Free plan"} · <Link href="/pro">{pro ? "Your plan" : "See Moona Pro"}</Link></span></div>
        <div className="arow"><b>Ticket money</b><span>{p?.payout_set_at ? <>Paid into {p.payout_bank} ····{p.payout_last4}</> : "No bank account added"} · <Link href="/host/payouts">Get paid</Link></span></div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <Link className="btn sm" href="/host">Your events</Link>
          {p?.is_admin && <Link className="btn sm" href="/admin">Admin</Link>}
          <SignOut />
        </div>
        <p className="dim small" style={{ margin: 0 }}>To change your email address, close your account or get a copy of your data, email <a href="mailto:support@moona.ng?subject=My%20Moona%20account">support@moona.ng</a> from this address. See the <Link href="/privacy">Privacy policy</Link> and <Link href="/terms">Terms</Link>.</p>
      </div>
    </section>
  );
}
