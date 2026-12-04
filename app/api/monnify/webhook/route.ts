import { NextResponse } from "next/server";
import { signatureOk, paymentsReady } from "@/lib/monnify";
import { fulfil } from "@/lib/payments";

/**
 * Monnify's transaction-completion webhook. Set this address in the Monnify dashboard
 * (Developers → Webhook URLs → Transaction completion): https://www.moona.ng/api/monnify/webhook
 * We check Monnify's signature, then ask Monnify for the payment's real status before switching anything on.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!paymentsReady()) return NextResponse.json({ ok: false }, { status: 503 });
  const raw = await req.text();
  if (!signatureOk(raw, req.headers.get("monnify-signature"))) {
    console.warn("monnify webhook: bad signature");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  let body: any;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const ref = String(body?.eventData?.paymentReference || "");
  if (body?.eventType === "SUCCESSFUL_TRANSACTION" && ref.startsWith("MNA-")) {
    const out = await fulfil(ref);
    console.info("monnify webhook", ref, out.state);
  }
  // Always acknowledge a genuine notification, so Monnify doesn't keep retrying ones we don't use.
  return NextResponse.json({ ok: true });
}
