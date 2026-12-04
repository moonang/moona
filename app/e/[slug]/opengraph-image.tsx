import { ImageResponse } from "next/og";
import { getEventBySlug } from "@/lib/data";
import { fmt, timeLabel, tzShort } from "@/lib/core";

/** The picture shown when an event link is shared on WhatsApp, X, LinkedIn and so on (1200 x 630). */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Moona event invitation";

export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const ev = await getEventBySlug((await params).slug).catch(() => null);
  const title = ev?.title || "You're invited";
  const when = ev ? `${fmt(ev.start, ev.tz, { weekday: "short", day: "numeric", month: "long" })} · ${timeLabel(ev.start, ev.tz)} ${tzShort(ev.tz)}` : "";
  const where = ev ? (ev.mode === "Online" ? "Online" : ev.hide ? ev.area || "" : ev.venue || "") : "";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64,
        background: "linear-gradient(135deg, #12042A 0%, #2A0B57 60%, #5B1470 100%)", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 40, fontWeight: 800, letterSpacing: -1 }}>
          <div style={{ width: 44, height: 44, borderRadius: 22, background: "#FFC41F", display: "flex" }} />
          <span>moona</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: title.length > 40 ? 64 : 80, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, display: "flex" }}>{title}</div>
          {when && <div style={{ fontSize: 34, color: "#FFC41F", display: "flex" }}>{when}</div>}
          {where && <div style={{ fontSize: 30, color: "#E9DEFF", display: "flex" }}>{where}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#CDBDF0" }}>
          <span>{ev ? `Hosted by ${ev.host}` : ""}</span><span>RSVP on moona.ng</span>
        </div>
      </div>
    ),
    size,
  );
}
