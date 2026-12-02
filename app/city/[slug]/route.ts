import { NextResponse, type NextRequest } from "next/server";
import { CITY_COOKIE, getCities } from "@/lib/cities";

/** Switch city: /city/abuja remembers Abuja for this browser (a year) and goes back to What's on. Live cities only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = NextResponse.redirect(new URL("/#whats-on", req.url));
  const city = (await getCities()).find((c) => c.slug === slug && c.live);
  if (city) res.cookies.set(CITY_COOKIE, city.slug, { maxAge: 365 * 864e2, path: "/", sameSite: "lax", secure: true });
  return res;
}
