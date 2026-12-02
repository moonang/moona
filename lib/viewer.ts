import "server-only";
import { cache } from "react";
import { isDemo, userClient } from "./supabase/server";

/** Who is looking at the page (once per request). Used to show the Admin link only to admins. */
export const getViewer = cache(async (): Promise<{ userId: string | null; isAdmin: boolean }> => {
  if (isDemo()) return { userId: null, isAdmin: false };
  try {
    const db = await userClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) return { userId: null, isAdmin: false };
    const { data } = await db.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
    return { userId: user.id, isAdmin: !!data?.is_admin };
  } catch { return { userId: null, isAdmin: false }; }
});
