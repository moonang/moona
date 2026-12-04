"use client";
/** Last resort when the whole layout fails: plain page, no app styles. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en"><body style={{ fontFamily: "system-ui, sans-serif", padding: 32, background: "#12042A", color: "#fff" }}>
      <h1>Moona is having a moment</h1>
      <p>Please refresh the page. If it keeps happening, email support@moona.ng{error.digest ? ` and quote ${error.digest}` : ""}.</p>
      <p><a href="/" style={{ color: "#FFC41F" }}>Back home</a></p>
    </body></html>
  );
}
