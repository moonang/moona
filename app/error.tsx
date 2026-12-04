"use client";
import { useEffect } from "react";

/** Shown instead of a blank "Application error" page when something on a page goes wrong. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <section className="sec" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: "clamp(32px,7vw,48px)" }}>Something went <em>wrong</em></h1>
      <p className="dim">Sorry, that page didn&apos;t load. Please try again. If it keeps happening, email <a href="mailto:support@moona.ng">support@moona.ng</a>{error.digest ? <> and quote <b>{error.digest}</b></> : null}.</p>
      <div className="row" style={{ gap: 8, marginTop: 18 }}><button className="btn gold" type="button" onClick={() => reset()}>Try again</button><a className="btn" href="/">Back home</a></div>
    </section>
  );
}
