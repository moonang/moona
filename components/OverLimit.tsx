"use client";
import Link from "next/link";
import { BOOST_PRICE_NGN, FREE_GUEST_CAP, PRO_PRICE_NGN, SUPPORT_EMAIL, money } from "@/lib/core";
import PayButton from "@/components/PayButton";
import { boostAction } from "@/app/pay/actions";

/**
 * Shown under "Guest limit" when a free host asks for more than 100 guests.
 * The host can't go on until it's back to 100, or the event is Boosted / they have Pro.
 * In Edit (the event exists) they can Boost it right here. In Create they publish at 100, then Boost.
 */
export default function OverLimit({ capacity, eventTitle, onReset, paymentsLive, boostSlug }: {
  capacity: number; eventTitle?: string; onReset: () => void; paymentsLive: boolean; boostSlug?: string;
}) {
  const subject = encodeURIComponent(`Event Boost${eventTitle ? `: ${eventTitle}` : ""}`);
  const body = encodeURIComponent(`Hello Moona,\n\nI'd like to host ${capacity} guests${eventTitle ? ` at "${eventTitle}"` : ""}. Please tell me how to pay for an Event Boost.\n\nThank you`);
  return (
    <div className="overlimit" role="alert">
      <b>⚡ Over {FREE_GUEST_CAP} guests is a paid option</b>
      <span>Free events take up to {FREE_GUEST_CAP} guests. For more, you need an <b>Event Boost</b> ({money(BOOST_PRICE_NGN)}, this event only) or <b>Moona Pro</b> (from {money(PRO_PRICE_NGN)} a year, every event).</span>
      {paymentsLive
        ? (boostSlug ? <span className="dim">Boost now, then save your new limit.</span>
          : <span className="dim">Set the limit to {FREE_GUEST_CAP} and publish, then Boost the event from its guest list page and raise the limit. Or get Moona Pro first.</span>)
        : <span className="dim">Paying online is switching on soon. Until then, set the limit to {FREE_GUEST_CAP} and publish, then email us and we&apos;ll Boost your event once paid.</span>}
      <div className="row" style={{ gap: 8 }}>
        {paymentsLive && boostSlug && <PayButton run={boostAction.bind(null, boostSlug)} label={`⚡ Boost · ${money(BOOST_PRICE_NGN)}`} />}
        <button type="button" className={`btn sm ${paymentsLive && boostSlug ? "" : "gold"}`} onClick={onReset}>Set limit to {FREE_GUEST_CAP}</button>
        {paymentsLive ? <Link className="btn sm" href="/pro" target="_blank">Moona Pro</Link>
          : <a className="btn sm" href={`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`}>Email {SUPPORT_EMAIL}</a>}
      </div>
    </div>
  );
}
