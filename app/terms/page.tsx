import Link from "next/link";
import { COMPANY, SUPPORT, TERMS_UPDATED } from "@/lib/legal";

export const metadata = { title: "Terms of use", description: "The terms for using Moona: hosting, RSVPs, plans, paid tickets and disputes." };

/** Source text: "Moona legal notices (draft for review)", Terms of Use T1 to T14, as decided by Beverley on 2 Dec 2026.
 *  Change the Claude Doc first, then this page, and bump TERMS_VERSION in lib/legal.ts if people must agree again. */
export default function Terms() {
  const mail = <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>;
  return (
    <article className="sec legal" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "clamp(32px,7vw,48px)" }}>Terms of <em>use</em></h1>
      <p className="dim"><i>Last updated: {TERMS_UPDATED}</i></p>
      <p>By creating an account, hosting an event, registering for one or paying on Moona, you agree to these terms. Before any payment we ask you to confirm this by ticking a box. If you don&apos;t agree, please don&apos;t use Moona.</p>

      <h2>T1. Who we are</h2>
      <p>Moona (moona.ng) is a product of <b>{COMPANY.name}</b>, a company registered in Nigeria (RC {COMPANY.rc}), based in {COMPANY.place} (&quot;Sports DNA&quot;, &quot;we&quot;, &quot;us&quot;). Contact: {mail}.</p>

      <h2>T2. What Moona does</h2>
      <p>Moona lets people create event pages, invite guests, collect RSVPs and sell tickets. We provide the tools. We are not the organiser of any event on Moona unless the event page says so. The host is responsible for their event: its content, safety, timing, venue, accuracy and conduct. When you buy a ticket, the host sells it to you, and the host&apos;s name is shown on the event page before you pay.</p>

      <h2>T3. Who can use Moona</h2>
      <p>You must be 18 or over to open an account or host an event. A child may attend an event only where a parent or legal guardian registers for them and gives the consent the registration form asks for.</p>

      <h2>T4. Your account</h2>
      <p>Keep your sign-in details private. You are responsible for activity on your account. Tell us at once if you think someone else has used it.</p>

      <h2>T5. Hosts&apos; responsibilities</h2>
      <p>If you host an event, you agree that:</p>
      <ol>
        <li>the details you publish are accurate, and you will update guests promptly if anything changes;</li>
        <li>you will collect only the guest information you need for your event, and use it only for that event;</li>
        <li>you will comply with the law that applies to your event and to the personal data you collect, including the Nigeria Data Protection Act 2023 and the Federal Competition and Consumer Protection Act 2018;</li>
        <li>if you download or copy a guest list, you will keep it secure, share it only with people who need it for the event, and delete it when it is no longer needed;</li>
        <li>you hold the rights to everything you upload, including flyers, logos and photos;</li>
        <li>if you sell tickets: you are the seller; the bank account you add is in your own or your business&apos;s name; you will show your refund policy before guests pay; any cancellation charge will be reasonable and no more than your actual loss, with none where the guest or the person attending has died or been hospitalised; and you will pay every refund you owe under your policy, our <Link href="/refunds">Refund Policy</Link> or the law within 7 business days of agreeing it or of it becoming due.</li>
      </ol>

      <h2>T6. Plans and prices</h2>
      <ol>
        <li><b>Free plan:</b> up to 100 confirmed guests per event, plus-ones included.</li>
        <li><b>Event Boost:</b> a one-off payment of ₦10,000 per event. It removes the 100-guest limit and unlocks the guest list download for that event only.</li>
        <li><b>Moona Pro:</b> an annual plan, paid once a year. It does <b>not</b> renew by itself: we never charge you again unless you choose to pay. Pro removes the guest limit on every event, unlocks guest list downloads, and lowers Moona&apos;s fee on paid tickets to 3.5%. Features added to Pro later are described at <Link href="/pro">moona.ng/pro</Link>.</li>
        <li><b>Free trial:</b> 30 days of Pro, once per account, with no payment details needed. When it ends you return to the free plan unless you pay.</li>
        <li><b>Introductory Pro price:</b> ₦50,000 a year for the first 500 subscribers, fixed for two years from the date of first payment. Otherwise the usual price applies (currently ₦100,000 a year). We will give at least 30 days&apos; notice of any change to the usual price, at moona.ng/pro and by email to Pro hosts. A change never affects a year already paid for.</li>
        <li><b>VAT:</b> all prices include VAT at 7.5%, shown on your receipt.</li>
        <li><b>When Pro or a Boost ends:</b> guests already confirmed keep their places, the 100-guest limit applies to new guests, and downloads lock again.</li>
      </ol>

      <h2>T7. Paid tickets</h2>
      <ol>
        <li>Ticket payments are processed by Monnify, a Moniepoint service. They may appear on bank statements as <b>{COMPANY.name}</b>.</li>
        <li>Guests pay the ticket price shown on the event page.</li>
        <li>Monnify pays the host&apos;s share directly to the host&apos;s bank account, on Monnify&apos;s settlement cycle (currently the same day). Sports DNA receives only its fee and does not hold the host&apos;s share.</li>
        <li>Moona&apos;s fee is 5% of the ticket price for free-plan hosts and 3.5% for Pro hosts, including VAT, deducted before the host&apos;s share is paid. Monnify&apos;s processing charge is also deducted from the host&apos;s share.</li>
        <li>The contract for the event is between the guest and the host. The host owes any refund on the ticket, under the <Link href="/refunds">Refund Policy</Link>.</li>
        <li>If a host does not pay a refund they owe, we may suspend their account and their ticket sales, give the guest the host&apos;s details and our records of the sale, and refer the matter to the Federal Competition and Consumer Protection Commission.</li>
        <li>If a guest disputes a ticket payment with their bank and the dispute succeeds, the host is responsible for the amount and any related charge, and will repay Sports DNA anything taken from Sports DNA for it.</li>
      </ol>

      <h2>T8. Content and licence</h2>
      <p>You keep ownership of what you upload. You give Sports DNA a non-exclusive, royalty-free licence to host, display, resize and share that content to run and promote your event and Moona, for as long as it is on Moona. Shared invites, link previews and saved images carry the Moona logo.</p>

      <h2>T9. What you must not do</h2>
      <p>You must not use Moona to: publish unlawful, fraudulent, hateful or misleading events; sell tickets to events that do not exist or that you have no right to sell; collect guests&apos; data for anything other than the event; send spam; upload material you have no right to use; or interfere with Moona&apos;s security or other people&apos;s use of it. We may review public listings before they appear in What&apos;s On, and may remove any event or content that breaks these terms.</p>

      <h2>T10. Suspension and closure</h2>
      <p>We may suspend or close an account, stop ticket sales or remove an event that breaks these terms, puts guests at risk, or exposes us to legal liability. Where we can, we will tell you why first. You can close your account at any time by emailing {mail}; refunds of plans follow the <Link href="/refunds">Refund Policy</Link>.</p>

      <h2>T11. Availability</h2>
      <p>We work to keep Moona running, but we do not promise it will always be available or error-free. Hosts should keep their own record of essential event details.</p>

      <h2>T12. Liability</h2>
      <p>Nothing in these terms limits liability that cannot be limited by law, including for death or personal injury caused by negligence, fraud, or your rights as a consumer under the Federal Competition and Consumer Protection Act 2018. Subject to that, Sports DNA is not liable for events organised by hosts, except where the law makes us responsible, or for indirect or consequential loss. Our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim, or ₦100,000 if greater.</p>

      <h2>T13. Changes to these terms</h2>
      <p>We may update these terms. We will give at least 14 days&apos; notice of material changes by email or on Moona. Where a change affects payments, refunds or your rights, we will ask you to agree to it before your next payment. If you don&apos;t agree, you can stop using Moona and close your account.</p>

      <h2>T14. Governing law and disputes</h2>
      <ol>
        <li>These terms are governed by the laws of the Federal Republic of Nigeria.</li>
        <li><b>Amicable resolution.</b> A party with a dispute must first send a written Dispute Notice (to us at {mail}). The parties will try in good faith to settle it within 14 days of the notice. This is a condition precedent to the next step.</li>
        <li><b>Mediation.</b> If it is not resolved, either party may refer the dispute to mediation at the Lagos Multi-Door Courthouse (LMDC) under its Practice Direction on Mediation Procedure, to begin within 30 days of referral. The LMDC&apos;s mediation fees are shared equally, and each party bears its own costs.</li>
        <li><b>Arbitration (hosts acting in business only).</b> If mediation does not resolve a dispute with a host acting in the course of business, it will be finally settled by arbitration seated in Lagos under the Arbitration and Mediation Act 2023, by a sole arbitrator appointed by the LMDC as appointing authority if the parties do not agree one within 14 days. The award is final and binding, and the parties waive any right of appeal to the extent the law allows.</li>
        <li><b>Consumers.</b> If you use Moona as a consumer, nothing in this clause stops you bringing a claim in the courts of Lagos State or complaining to the Federal Competition and Consumer Protection Commission.</li>
        <li><b>Urgent relief.</b> Either party may seek urgent injunctive relief from a court at any time without completing the steps above.</li>
      </ol>

      <p className="dim small" style={{ marginTop: 28 }}><Link href="/refunds">Refund Policy</Link> · <Link href="/privacy">Privacy policy</Link> · <Link href="/">Back to Moona</Link></p>
    </article>
  );
}
