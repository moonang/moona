import { redirect } from "next/navigation";
import { isDemo, userClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/core";
import CreateWizard from "./CreateWizard";
import { getCities, getCurrentCity } from "@/lib/cities";
import { tzOptions } from "@/lib/event-fields";
import { paymentsReady, monnifyEnv } from "@/lib/monnify";

export const metadata = { title: "Create an event" };
type Props = { searchParams: Promise<{ kind?: string; title?: string }> };

/** Hosts sign in (email code) before creating. ?kind=&title= pre-fill the wizard, e.g. from a celebration button. */
export default async function Create({ searchParams }: Props) {
  const sp = await searchParams;
  const kind = sp.kind && KINDS[sp.kind] ? sp.kind : null;
  const title = typeof sp.title === "string" ? sp.title.slice(0, 120) : "";
  const [cities, here] = await Promise.all([getCities(), getCurrentCity()]);
  const places = { cities: cities.filter((c) => c.live).map((c) => ({ slug: c.slug, name: c.name, tz: c.tz, flag: c.flag })), tzs: tzOptions(cities), city: here.slug };
  if (isDemo()) return <CreateWizard demo userId="" pro={false} initialKind={kind} initialTitle={title} places={places} />;

  const db = await userClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) {
    const next = `/create${kind ? `?kind=${kind}${title ? `&title=${encodeURIComponent(title)}` : ""}` : ""}`;
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  const { data: prof } = await db.from("profiles").select("pro_until, display_name, payout_subaccount, payout_env").eq("id", user.id).maybeSingle();
  const pro = !!prof?.pro_until && Date.parse(prof.pro_until) > Date.now();
  return <CreateWizard demo={false} userId={user.id} pro={pro} initialKind={kind} initialTitle={title} places={places} canSell={!!prof?.payout_subaccount && prof.payout_env === monnifyEnv()} paymentsLive={paymentsReady()} />;
}
