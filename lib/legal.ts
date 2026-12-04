/** Legal constants shared by the Terms, Refund Policy, receipts and checkout. */
export const COMPANY = { name: "Sports DNA Ltd", rc: "8323820", place: "Lagos, Nigeria" };
export const SUPPORT = "support@moona.ng";
/** Bump when the Terms or Refund Policy change in a way people must agree to again. Saved with every payment. */
export const TERMS_VERSION = "2026-12-02";
export const TERMS_UPDATED = "2 December 2026";
/** VAT is charged at 7.5% and every price on Moona includes it (decided 2 Dec 2026). */
export const VAT_RATE = 0.075;
export const vatIn = (gross: number) => Math.round((gross * VAT_RATE) / (1 + VAT_RATE) * 100) / 100;
