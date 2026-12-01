import { NextResponse, type NextRequest } from "next/server";
import { PREVIEW_COOKIE } from "@/lib/celebrations-server";

/** Preview a celebration theme in this browser only: /theme?id=detty (one day), /theme?id=auto to go back. */
export function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "auto";
  const res = NextResponse.redirect(new URL("/", req.url));
  if (id === "auto" || !/^[a-z0-9-]{2,60}$/.test(id)) res.cookies.delete(PREVIEW_COOKIE);
  else res.cookies.set(PREVIEW_COOKIE, id, { maxAge: 86400, path: "/", sameSite: "lax", httpOnly: true, secure: true });
  return res;
}
