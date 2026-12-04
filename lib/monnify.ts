import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Monnify (Moniepoint) API, server side only. Docs: https://developers.monnify.com/api
 * Keys come from Netlify environment variables, never from the browser:
 *   MONNIFY_API_KEY, MONNIFY_SECRET_KEY, MONNIFY_CONTRACT_CODE,
 *   MONNIFY_BASE_URL  (https://sandbox.monnify.com for testing, https://api.monnify.com when live)
 */
const env = () => ({
  key: process.env.MONNIFY_API_KEY || "",
  secret: process.env.MONNIFY_SECRET_KEY || "",
  contract: process.env.MONNIFY_CONTRACT_CODE || "",
  base: (process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com").replace(/\/+$/, ""),
});

/** True once all three Monnify keys are set on the server. Until then every pay button says "coming soon". */
export const paymentsReady = () => { const e = env(); return !!(e.key && e.secret && e.contract); };
export const isSandbox = () => env().base.includes("sandbox");
/** Which Monnify a host's sub-account was made on. A sandbox sub-account doesn't exist on the live account. */
export const monnifyEnv = () => (isSandbox() ? "sandbox" : "live");

type MonnifyReply<T> = { requestSuccessful: boolean; responseMessage: string; responseCode: string; responseBody: T };

let tokenCache: { token: string; until: number } | null = null;
async function token(): Promise<string> {
  if (tokenCache && tokenCache.until > Date.now()) return tokenCache.token;
  const e = env();
  const r = await fetch(`${e.base}/api/v1/auth/login`, {
    method: "POST", headers: { Authorization: `Basic ${Buffer.from(`${e.key}:${e.secret}`).toString("base64")}`, "Content-Type": "application/json" },
    body: "{}", cache: "no-store",
  });
  const j = (await r.json().catch(() => null)) as MonnifyReply<{ accessToken: string; expiresIn: number }> | null;
  if (!r.ok || !j?.requestSuccessful) throw new Error(`Monnify login failed (${r.status} ${j?.responseMessage || ""})`);
  // Refresh a minute early.
  tokenCache = { token: j.responseBody.accessToken, until: Date.now() + Math.max(60, j.responseBody.expiresIn - 60) * 1000 };
  return tokenCache.token;
}

async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(`${env().base}${path}`, {
    method: init.method || "GET",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body), cache: "no-store",
  });
  const j = (await r.json().catch(() => null)) as MonnifyReply<T> | null;
  if (r.status === 401) tokenCache = null;
  if (!r.ok || !j?.requestSuccessful) throw new MonnifyError(j?.responseMessage || `Monnify error ${r.status}`, r.status);
  return j.responseBody;
}
export class MonnifyError extends Error { constructor(msg: string, public status: number) { super(msg); } }

export type Split = { subAccountCode: string; splitPercentage: number; feeBearer: boolean; feePercentage: number };

/** Starts a payment and returns Monnify's checkout link (valid 40 minutes). */
export async function initTransaction(p: {
  amount: number; reference: string; description: string; customerName: string; customerEmail: string; redirectUrl: string;
  split?: Split; meta?: Record<string, string>;
}) {
  const body: Record<string, unknown> = {
    amount: p.amount, customerName: p.customerName.slice(0, 100), customerEmail: p.customerEmail, paymentReference: p.reference,
    paymentDescription: p.description.slice(0, 80), currencyCode: "NGN", contractCode: env().contract, redirectUrl: p.redirectUrl,
    metaData: p.meta || {},
  };
  if (p.split) body.incomeSplitConfig = [p.split];
  return call<{ transactionReference: string; paymentReference: string; checkoutUrl: string }>("/api/v1/merchant/transactions/init-transaction", { method: "POST", body });
}

export type MonnifyTxn = { paymentStatus: string; amountPaid: number | string; totalPayable?: number | string; transactionReference: string; paymentReference: string; paymentMethod?: string };
/** Asks Monnify for the true status of a payment. This, not the browser or the webhook body, decides whether something was paid. */
export async function getTransaction(reference: string) {
  return call<MonnifyTxn>(`/api/v2/merchant/transactions/query?paymentReference=${encodeURIComponent(reference)}`);
}

let bankCache: { list: { name: string; code: string }[]; until: number } | null = null;
export async function banks() {
  if (bankCache && bankCache.until > Date.now()) return bankCache.list;
  const list = (await call<{ name: string; code: string }[]>("/api/v1/banks"))
    .filter((b) => b?.name && b?.code).map((b) => ({ name: b.name, code: b.code })).sort((a, b) => a.name.localeCompare(b.name));
  bankCache = { list, until: Date.now() + 864e5 };
  return list;
}

/** Looks up the account holder's name, so the host can confirm it's their account. */
export async function validateAccount(accountNumber: string, bankCode: string) {
  return call<{ accountNumber: string; accountName: string; bankCode: string }>(
    `/api/v1/disbursements/account/validate?accountNumber=${encodeURIComponent(accountNumber)}&bankCode=${encodeURIComponent(bankCode)}`);
}

/** Creates the host's sub-account: ticket money is settled straight to this bank account. */
export async function createSubAccount(p: { accountNumber: string; bankCode: string; email: string; splitPercentage: number }) {
  const r = await call<{ subAccountCode: string; accountName: string; bankName: string }[]>("/api/v1/sub-accounts", {
    method: "POST", body: [{ currencyCode: "NGN", accountNumber: p.accountNumber, bankCode: p.bankCode, email: p.email, defaultSplitPercentage: p.splitPercentage }],
  });
  if (!r?.[0]?.subAccountCode) throw new MonnifyError("Monnify didn't return a sub-account", 500);
  return r[0];
}

/** Monnify signs each webhook: header monnify-signature = HMAC-SHA512 of the raw body, keyed with the secret key (hex). */
export function signatureOk(rawBody: string, signature: string | null) {
  if (!signature) return false;
  const want = createHmac("sha512", env().secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(want), b = Buffer.from(signature.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
}
