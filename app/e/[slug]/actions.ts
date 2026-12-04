"use server";
import { headers } from "next/headers";
import { createRsvp, claimBring, type RsvpInput } from "@/lib/data";

export async function rsvpAction(input: RsvpInput) {
  // The guest's IP, for spam limits only (stored as a daily one-way hash). Netlify's own header first: it can't be spoofed.
  const h = await headers();
  const ip = h.get("x-nf-client-connection-ip") || h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0].trim();
  return createRsvp({ ...input, ip: ip || undefined });
}

export async function claimAction(token: string, itemId: string) {
  return claimBring(String(token).slice(0, 40), String(itemId).slice(0, 60));
}

/** A guest gives up their place from their pass page (free places only: paid tickets go through support for a refund). */
export async function cancelPlaceAction(token: string): Promise<{ ok: boolean; error?: string }> {
  if (!/^[0-9a-f-]{36}$/.test(String(token))) return { ok: false, error: "Pass not found." };
  const { cancelPlace } = await import("@/lib/data");
  return cancelPlace(token);
}
