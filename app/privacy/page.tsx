import Link from "next/link";

export const metadata = { title: "Privacy policy", description: "What personal data Moona collects, why, who sees it, and your rights under the Nigeria Data Protection Act 2023." };

// Registered address is not published (Beverley, 28 Nov). Place of business given as Lagos, Nigeria (NDPA s.27).
// When known, set them here and they appear in P1.
const COMPANY = { name: "Sports DNA Ltd", rc: "8323820", place: "Lagos, Nigeria" };   // RC from the CAC certificate of incorporation (7 Mar 2025)
const CONTACT = "support@moona.ng";
const UPDATED = "1 December 2026";

/** Privacy notice for moona.ng. Source text: "Moona legal notices (draft for review)", Privacy Policy P1 to P12,
 *  with the decisions taken on 28 Nov 2026 (children's details 30 days, controller split as drafted, replies within 30 days). */
export default function Privacy() {
  return (
    <article className="sec legal" style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: "clamp(32px,7vw,48px)" }}>Privacy <em>policy</em></h1>
      <p className="dim"><i>Last updated: {UPDATED}</i></p>
      <p>This policy explains what personal data Moona collects, why, who sees it, and your rights under the Nigeria Data Protection Act 2023 (NDPA).</p>

      <h2>P1. Who is responsible</h2>
      <p>Moona (moona.ng) is a product of <b>{COMPANY.name}</b>, a company registered in Nigeria (RC {COMPANY.rc}), based in {COMPANY.place}. Sports DNA is the data controller for running Moona: accounts, confirmations, payments, security and our own communications. When a host collects information from guests for their event (for example, answers to the host&apos;s questions), the host is the controller of that guest list and Sports DNA processes it on the host&apos;s behalf. Contact us about privacy at <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>P2. What we collect</h2>
      <div className="tablewrap"><table>
        <thead><tr><th>Who</th><th>What</th><th>Why</th></tr></thead>
        <tbody>
          <tr><td>Guests</td><td>Name, email, optional WhatsApp number, RSVP status, plus-ones, ticket choice, answers to the host&apos;s questions, check-in time</td><td>To register you, send your confirmation and pass, let the host manage the event, and check you in</td></tr>
          <tr><td>Children attending</td><td>Details a parent or guardian enters (such as name, age, allergies, who collects them) and the time consent was given</td><td>So the host can look after the child safely</td></tr>
          <tr><td>Hosts</td><td>Name, email, event details, uploaded flyers, bank details for payouts, plan and payment history</td><td>To run your events, pay you, and manage your plan</td></tr>
          <tr><td>Payments</td><td>Amount, reference and status from Monnify (we do not see or store full card details)</td><td>To confirm tickets and plans, and handle refunds</td></tr>
          <tr><td>People waiting for their city</td><td>Email address and the city you chose</td><td>To send you one email when Moona opens there; nothing else</td></tr>
          <tr><td>Technical</td><td>Sign-in cookies, device and browser type, IP address, error logs; for RSVPs, a one-way coded version of your IP address that can&apos;t be turned back into the address</td><td>To keep you signed in, keep Moona secure, and stop fake or automated RSVPs</td></tr>
        </tbody>
      </table></div>
      <p>We do not use advertising trackers, and we do not sell personal data.</p>

      <h2>P3. Lawful bases (NDPA s.25)</h2>
      <p>We rely on: <b>contract</b>, to provide Moona to hosts and guests; <b>consent</b>, where we ask for it (for example a parent&apos;s or guardian&apos;s consent for a child&apos;s details, which you can withdraw); <b>legal obligation</b>, for tax, payment and regulatory records; and <b>legitimate interests</b>, for security, fraud and spam prevention and improving Moona, balanced against your rights.</p>

      <h2>P4. Children&apos;s data (NDPA s.31)</h2>
      <p>Moona accounts are for adults. Where an event asks for a child&apos;s details, we only accept them from a parent or legal guardian who confirms that status and consents. We collect only what the host&apos;s questions require, show it only to the host, and delete it <b>30 days</b> after the event.</p>

      <h2>P5. Who sees your data</h2>
      <ol>
        <li><b>The host</b> of the event you register for sees your registration and answers. If the host has Moona Pro or has boosted the event, they can download the guest list, and become responsible for that copy.</li>
        <li><b>Other guests</b> see only first names on a bring list or a headcount, never your contact details.</li>
        <li><b>Our service providers</b>, under contract and only to run Moona: Supabase (database and sign-in), Netlify (website hosting), Resend (emails) and Monnify (payments).</li>
        <li><b>Authorities</b>, where the law requires it.</li>
      </ol>
      <p>If a host links to tickets sold on another website, that sale and any details you give there are handled by that website under its own terms and privacy policy, not by Moona.</p>

      <h2>P6. International transfers (NDPA ss.41 to 43)</h2>
      <p>Our service providers store and process data outside Nigeria, including in the United States. We transfer data only on a basis the NDPA allows, such as an adequate level of protection or contractual safeguards with the provider, and we take steps to keep it secure.</p>

      <h2>P7. How long we keep it</h2>
      <ol>
        <li>Guest registrations: <b>six years</b> after the event, then deleted.</li>
        <li>Children&apos;s details: <b>30 days</b> after the event, then deleted.</li>
        <li>The coded IP address used to stop fake RSVPs: <b>30 days</b>.</li>
        <li>&quot;Tell me when my city opens&quot; emails: until we send that email, then deleted within 30 days.</li>
        <li>Host accounts: while the account is open, then <b>six years</b> after it closes.</li>
        <li>Payment and tax records: <b>six years</b>.</li>
      </ol>

      <h2>P8. Security and breaches (NDPA ss.39 and 40)</h2>
      <p>We use access controls so guest lists are visible only to the event&apos;s host, encryption in transit, and limited staff access. If a breach is likely to put your rights at risk, we will notify the Nigeria Data Protection Commission within 72 hours of becoming aware of it, and tell you without undue delay where the risk to you is high.</p>

      <h2>P9. Your rights (NDPA ss.34 to 38)</h2>
      <p>You can ask us to give you a copy of your data, correct it, delete it, restrict or object to how we use it, and give it to you in a portable format. You can withdraw consent at any time, without affecting what was done before. We do not make decisions about you by automated means alone. To use these rights, email <a href={`mailto:${CONTACT}`}>{CONTACT}</a>; we will reply within <b>30 days</b>. If your request concerns a host&apos;s guest list, we will pass it to the host and help them respond.</p>

      <h2>P10. Complaints</h2>
      <p>If you are unhappy with how we handle your data, contact us first. You can also complain to the Nigeria Data Protection Commission (<a href="https://ndpc.gov.ng" target="_blank" rel="noopener">ndpc.gov.ng</a>).</p>

      <h2>P11. Cookies and storage</h2>
      <p>We use essential cookies to keep you signed in and to remember the city you chose, and your browser&apos;s storage to remember your settings (such as Day or Night mode, or a greeting you have closed) and the passes you have saved on that device. We do not use advertising or tracking cookies.</p>

      <h2>P12. Changes</h2>
      <p>We will post updates here and, for significant changes, tell you by email.</p>

      <p className="dim small" style={{ marginTop: 28 }}><Link href="/">← Back to Moona</Link></p>
    </article>
  );
}
