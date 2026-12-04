/** Ticket types: shared rules for Create, Edit and the server. Price in whole naira; 0 = free. */
export type TierInput = { id?: string; name: string; price: number };
export const MAX_TIERS = 8, MIN_PRICE = 100, MAX_PRICE = 10_000_000;

export function cleanTiers(input: unknown): { tiers: TierInput[] } | { error: string } {
  const raw = Array.isArray(input) ? input : [];
  const tiers = raw.slice(0, MAX_TIERS + 1).map((t: any) => ({
    id: typeof t?.id === "string" && /^[0-9a-f-]{36}$/.test(t.id) ? t.id : undefined,
    name: String(t?.name ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 60),
    price: Math.floor(Number(t?.price) || 0),
  })).filter((t) => t.name || t.price);
  if (!tiers.length) return { tiers: [{ name: "Guest", price: 0 }] };
  if (tiers.length > MAX_TIERS) return { error: `Up to ${MAX_TIERS} ticket types.` };
  for (const t of tiers) {
    if (!t.name) return { error: "Give each ticket type a name." };
    if (t.price < 0 || (t.price > 0 && t.price < MIN_PRICE)) return { error: `Paid tickets start at ₦${MIN_PRICE}. Use 0 for free.` };
    if (t.price > MAX_PRICE) return { error: "That price is too high." };
  }
  if (new Set(tiers.map((t) => t.name.toLowerCase())).size !== tiers.length) return { error: "Each ticket type needs a different name." };
  return { tiers };
}
export const anyPaid = (t: TierInput[]) => t.some((x) => x.price > 0);
