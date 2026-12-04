"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isDemo, userClient } from "@/lib/supabase/server";

/** Signs out on this device and goes home. */
export async function signOutAction() {
  if (!isDemo()) {
    const db = await userClient();
    await db.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}

/** The name on receipts and the default "hosted by" name. */
export async function saveNameAction(name: string): Promise<{ ok: boolean; error?: string }> {
  if (isDemo()) return { ok: false, error: "Needs the live database." };
  const clean = String(name || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 80);
  if (clean.length < 2) return { ok: false, error: "Enter your name or your company's name." };
  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = await db.from("profiles").update({ display_name: clean }).eq("id", user.id);
  if (error) return { ok: false, error: "Couldn't save that." };
  revalidatePath("/account");
  return { ok: true };
}
