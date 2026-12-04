import type { Metadata, Viewport } from "next";
import "@fontsource/sora/500.css";
import "@fontsource/sora/600.css";
import "@fontsource/sora/700.css";
import "@fontsource/sora/800.css";
import "./globals.css";
import Header from "@/components/Header";
import { getActiveCelebration } from "@/lib/celebrations-server";
import { getViewer } from "@/lib/viewer";
import { stripCss } from "@/lib/celebrations";

const site = process.env.NEXT_PUBLIC_SITE_URL || "https://moona.ng";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "Moona: every guest list, handled", template: "%s · Moona" },
  description: "Beautiful invitations, RSVPs, approvals, check-in and who's bringing what. For launches, retreats, committee meetings, birthdays and every gathering in between.",
  icons: { icon: "/icon.png", apple: "/apple-icon.png" },
  openGraph: { siteName: "Moona", type: "website", locale: "en_NG" },
};
export const viewport: Viewport = { themeColor: "#12042A", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Sets Day/Night before first paint so there is no flash.
const modeScript = `try{var p=localStorage.getItem("moona-mode")||"auto";var d=p==="auto"?(matchMedia("(prefers-color-scheme: light)").matches?"day":"night"):p;document.documentElement.dataset.mode=d;}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Celebration theme for today: logo colours, a strip under the header, and (on Home) a greeting.
  const [cel, viewer] = await Promise.all([getActiveCelebration(), getViewer()]);
  return (
    <html lang="en-GB" data-font="sora" suppressHydrationWarning className={cel ? `celebrating${cel.bold ? " cel-bold" : ""}` : undefined}
      style={cel ? ({ ["--cel-strip" as any]: stripCss(cel.strip) } as React.CSSProperties) : undefined}>
      <head><script dangerouslySetInnerHTML={{ __html: modeScript }} /></head>
      <body>
        <Header rings={cel?.rings} moons={cel?.moons} title={cel?.hi} isAdmin={viewer.isAdmin} signedIn={!!viewer.userId} />
        <main className="wrap">{children}</main>
      </body>
    </html>
  );
}
