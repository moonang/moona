import Link from "next/link";
import { fulfil } from "@/lib/payments";
import { money } from "@/lib/core";

export const metadata = { title: "Payment", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Monnify sends people here after checkout. We ask Monnify for the real status; nothing in the address is trusted. */
export default async function PayReturn({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const ref = String((await searchParams).ref || "").slice(0, 80);
  const out = await fulfil(ref);
  const what = out.kind === "boost" ? "Event Boost" : out.kind === "pro" ? "Moona Pro" : "ticket";
  return (
    <section className="sec" style={{ maxWidth: 560, margin: "0 auto" }}>
      {out.state === "paid" && <>
        <h1 style={{ fontSize: "clamp(30px,6vw,44px)" }}>Payment <em>received</em> ✦</h1>
        <p>Thank you. {out.amount ? <>We received {money(out.amount)} for your {what}.</> : null} A receipt comes from Monnify by email. Payments are processed by Sports DNA Ltd for Moona.</p>
        {out.kind === "ticket" && out.passToken && <><p>Your pass is ready, and we&apos;ve emailed it to you too.</p><Link className="btn gold" href={`/p/${out.passToken}`}>See your pass</Link></>}
        {out.kind === "boost" && out.slug && <><p>Your event is Boosted: no 100-guest cap, and you can download the guest list. You can raise your guest limit now.</p>
          <div className="row" style={{ gap: 8 }}><Link className="btn gold" href={`/host/${out.slug}/edit`}>Raise the guest limit</Link><Link className="btn" href={`/host/${out.slug}`}>Guest list</Link></div></>}
        {out.kind === "pro" && <><p>Moona Pro is on for a year: unlimited guests on every event, guest list downloads and the lower ticket fee.</p><Link className="btn gold" href="/pro">Your plan</Link></>}
      </>}
      {out.state === "pending" && <>
        <h1 style={{ fontSize: "clamp(30px,6vw,44px)" }}>Payment <em>processing</em></h1>
        <p>Monnify hasn&apos;t confirmed this payment yet. Bank transfers can take a few minutes. You don&apos;t need to pay again.</p>
        {out.kind === "ticket" && <p className="dim small">Your spot is held while the payment clears. Your pass will be emailed as soon as it does.</p>}
        <Link className="btn gold" href={`/pay/return?ref=${encodeURIComponent(ref)}`}>Check again</Link>
      </>}
      {out.state === "failed" && <>
        <h1 style={{ fontSize: "clamp(30px,6vw,44px)" }}>Payment <em>didn&apos;t go through</em></h1>
        <p>Nothing was charged for this attempt. You can try again.</p>
        {out.slug && <Link className="btn gold" href={out.kind === "ticket" ? `/e/${out.slug}` : `/host/${out.slug}`}>Try again</Link>}
        {out.kind === "pro" && <Link className="btn gold" href="/pro">Try again</Link>}
      </>}
      {out.state === "unknown" && <>
        <h1 style={{ fontSize: "clamp(30px,6vw,44px)" }}>We can&apos;t find that <em>payment</em></h1>
        <p>If money left your account, email <a href="mailto:support@moona.ng">support@moona.ng</a> with your Monnify receipt and we&apos;ll sort it out.</p>
      </>}
      <p className="dim small" style={{ marginTop: 24 }}>Questions about a payment? <a href="mailto:support@moona.ng">support@moona.ng</a></p>
    </section>
  );
}
