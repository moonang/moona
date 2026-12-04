import Link from "next/link";
import { SUPPORT, TERMS_UPDATED } from "@/lib/legal";

export const metadata = { title: "Refund policy", description: "Refunds for tickets bought on Moona, Event Boost and Moona Pro." };

/** Source text: "Moona legal notices (draft for review)", Refund Policy R1 to R8, as decided by Beverley on 2 Dec 2026. */
export default function Refunds() {
  const mail = <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>;
  return (
    <article className="sec legal" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "clamp(32px,7vw,48px)" }}>Refund <em>policy</em></h1>
      <p className="dim"><i>Last updated: {TERMS_UPDATED}</i></p>
      <p>Ticket refunds are owed by the host who sold the ticket. Refunds of Moona&apos;s own plans (Event Boost and Moona Pro) are owed by Sports DNA. Every refund that is agreed or due is paid within 7 business days.</p>

      <h2>R1. Tickets: what you see before you pay</h2>
      <p>The host&apos;s refund policy is shown on the event page before you pay. If the host has not set one, the standard policy in R2 applies. No host policy can take away your rights under the Federal Competition and Consumer Protection Act 2018, including your right under section 120 to cancel an advance booking subject only to a reasonable charge.</p>

      <h2>R2. Tickets: the standard policy</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Situation</th><th>What you get</th></tr></thead>
        <tbody>
          <tr><td>The host cancels the event</td><td>A full refund</td></tr>
          <tr><td>The host moves the event (date, time or place)</td><td>Keep your ticket, or a full refund if you ask within 7 days of being told</td></tr>
          <tr><td>You cancel 7 days or more before the event</td><td>A full refund</td></tr>
          <tr><td>You cancel less than 7 days before the event</td><td>A refund less a reasonable cancellation charge, which can be no more than the host&apos;s actual loss; the host must tell you how it was worked out</td></tr>
          <tr><td>You cancel because you, or the person attending, died or went into hospital</td><td>A full refund with no charge; the host may ask for reasonable evidence</td></tr>
          <tr><td>You don&apos;t attend and didn&apos;t cancel</td><td>No refund, unless the host agrees</td></tr>
        </tbody>
      </table></div>

      <h2>R3. How ticket refunds are paid</h2>
      <p>To cancel or ask for a refund, email {mail} with your ticket code; we pass it to the host straight away. The host pays you within 7 business days of agreeing the refund, or of cancelling the event. You get back what you paid, less only any cancellation charge allowed above. If the host does not pay on time, tell us: we will chase the host, may suspend their account and ticket sales, and will give you the host&apos;s details and our records of your purchase. You can also complain to the Federal Competition and Consumer Protection Commission. When a host cancels an event and refunds its guests, Sports DNA returns its own fee on those tickets to the host.</p>

      <h2>R4. Event Boost</h2>
      <p>You can ask for a full refund within 7 days of buying a Boost, provided the event has not gone over 100 confirmed guests and its guest list has not been downloaded. After that, a Boost is not refunded unless the law requires it.</p>

      <h2>R5. Moona Pro</h2>
      <ol>
        <li><b>Free trial:</b> no payment is taken, so there is nothing to cancel. When it ends you return to the free plan.</li>
        <li><b>After you pay:</b> you can ask for a full refund within 14 days of a payment, provided that in that time you have not used a Pro feature (more than 100 guests on an event, a guest list download, or ticket sales at the Pro fee). After that, Pro runs to the end of the year you paid for and is not refunded, unless the law requires it.</li>
        <li><b>No automatic renewal:</b> Pro never renews by itself, so there is nothing to cancel at the end of the year.</li>
        <li><b>Early-subscriber price:</b> if you subscribed among the first 500, your price applies to any payment made within two years of your first payment, even after a gap.</li>
      </ol>

      <h2>R6. How plan refunds are paid</h2>
      <p>Email {mail}. Approved refunds of a Boost or Pro are paid within 7 business days, to the account you paid from or to a bank account in your name that you give us.</p>

      <h2>R7. Disputed payments (chargebacks)</h2>
      <p>Please contact the host or us before disputing a payment with your bank. If a dispute about a ticket succeeds, the host is responsible for it (<Link href="/terms">Terms of Use</Link>, T7.7).</p>

      <h2>R8. Contact</h2>
      <p>Questions about refunds: {mail}.</p>

      <p className="dim small" style={{ marginTop: 28 }}><Link href="/terms">Terms of use</Link> · <Link href="/privacy">Privacy policy</Link> · <Link href="/">Back to Moona</Link></p>
    </article>
  );
}
