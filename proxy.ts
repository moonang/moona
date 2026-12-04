import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Keeps sign-ins alive. Supabase sign-in tokens last about an hour; pages can read cookies but can't rewrite them,
 * so this runs before each page, refreshes the token when needed and writes the new cookies.
 * Without it, hosts and admins get signed out (or half signed in) after an hour. (Next 16 calls this file proxy.ts.)
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();   // demo mode
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();   // refreshes the session if it has expired
  return response;
}

export const config = {
  // Every page except static files, images and Monnify's webhook (which carries no sign-in).
  matcher: ["/((?!_next/static|_next/image|favicon|apple-icon|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$|api/monnify).*)"],
};
