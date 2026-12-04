"use server";
import { revalidatePath } from "next/cache";
import { userClient, adminClient, isDemo } from "@/lib/supabase/server";
import { paymentsReady, validateAccount, createSubAccount, banks, monnifyEnv } from "@/lib/monnify";
import { TICKET_FEE_FREE } from "@/lib/core";
import { TERMS_VERSION } from "@/lib/legal";

type R = { ok: boolean; error?: string; name?: string };

async function me() {
  if (isDemo()) return null;
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  return user?.email ? { id: user.id, email: user.email } : null;
}
const clean = (a: string, b: string) => ({ acct: String(a || "").replace(/\D/g, ""), bank: String(b || "").trim() });

/** Step 1: Monnify tells us the name on the account, so the host can check it's theirs. */
export async function checkAccountAction(accountNumber: string, bankCode: string): Promise<R> {
  if (!(await me())) return { ok: false, error: "Please sign in again." };
  if (!paymentsReady()) return { ok: false, error: "Payments are switching on soon." };
  const { acct, bank } = clean(accountNumber, bankCode);
  if (!/^\d{10}$/.test(acct)) return { ok: false, error: "Nigerian account numbers (NUBAN) have 10 digits." };
  if (!/^[0-9A-Za-z]{2,10}$/.test(bank)) return { ok: false, error: "Choose your bank." };
  try { const v = await validateAccount(acct, bank); return { ok: true, name: v.accountName }; }
  catch { return { ok: false, error: "We couldn't find that account at that bank. Check the number and the bank." }; }
}

/** Step 2: create the host's Monnify sub-account. Ticket money is paid straight into it. */
export async function saveAccountAction(accountNumber: string, bankCode: string, agreed: boolean): Promise<R> {
  if (agreed !== true) return { ok: false, error: "Please tick to agree to the seller terms first." };
  const who = await me(); if (!who) return { ok: false, error: "Please sign in again." };
  if (!paymentsReady()) return { ok: false, error: "Payments are switching on soon." };
  const { acct, bank } = clean(accountNumber, bankCode);
  if (!/^\d{10}$/.test(acct) || !/^[0-9A-Za-z]{2,10}$/.test(bank)) return { ok: false, error: "Check the account number and bank." };
  try {
    const v = await validateAccount(acct, bank);
    const sub = await createSubAccount({ accountNumber: acct, bankCode: bank, email: who.email, splitPercentage: Math.round((1 - TICKET_FEE_FREE) * 100) });
    const bankName = sub.bankName || (await banks()).find((b) => b.code === bank)?.name || "";
    // Server key: the database only accepts bank details from here (see guard_profile_plan). We keep the last 4 digits, not the full number.
    const { error } = await adminClient().from("profiles").update({
      payout_subaccount: sub.subAccountCode, payout_bank: bankName, payout_account_name: sub.accountName || v.accountName, payout_last4: acct.slice(-4), payout_set_at: new Date().toISOString(), payout_terms_version: TERMS_VERSION, payout_env: monnifyEnv(),
    }).eq("id", who.id);
    if (error) return { ok: false, error: "Couldn't save that. Please try again." };
    revalidatePath("/host/payouts"); revalidatePath("/create");
    return { ok: true, name: sub.accountName || v.accountName };
  } catch (e) {
    console.error("payout", (e as Error).message);
    return { ok: false, error: "Monnify couldn't set up that account just now. Please try again, or email support@moona.ng." };
  }
}
