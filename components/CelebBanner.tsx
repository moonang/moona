"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { ActiveCeleb } from "@/lib/celebrations";

/** The greeting at the top of Home on a celebration day. Guests can hide it (remembered per celebration per year). */
export default function CelebBanner({ c }: { c: ActiveCeleb }) {
  const key = c.id + c.year;
  const [hidden, setHidden] = useState(false);
  useEffect(() => { try { setHidden(localStorage.getItem("moona-cel-hide") === key); } catch {} }, [key]);
  if (hidden) return null;
  const glitter = c.bold ? Array.from({ length: 18 }, (_, i) => {
    const r = (n: number) => ((Math.sin((i + 7) * 9301 + n * 49297) * 233280) % 1 + 1) % 1;
    return <i key={i} style={{ left: `${Math.round(r(1) * 100)}%`, top: `${Math.round(r(2) * 100)}%`, animationDelay: `${(r(3) * 2.4).toFixed(2)}s`, fontSize: 8 + Math.round(r(4) * 10) }}>✦</i>;
  }) : null;
  const href = c.cta ? `/create?kind=${encodeURIComponent(c.cta[1])}&title=${encodeURIComponent(c.cta[2])}` : "";
  return (
    <div className={`celeb ${c.calm ? "calm" : ""} ${c.bold || ""}`} style={{ ["--c1" as any]: c.bg[0], ["--c2" as any]: c.bg[1], ["--strip" as any]: c.strip[0] }}>
      {glitter && <div className="glitter" aria-hidden="true">{glitter}</div>}
      <div className="spark" aria-hidden="true">{c.spark}</div>
      <div className="ce">{c.emoji}</div>
      <div className="ct"><b>{c.hi}</b><span>{c.sub}</span>{c.provisional && <small>Date follows the moon sighting</small>}</div>
      {c.cta && <Link className="btn gold sm" href={href}>{c.cta[0]}</Link>}
      <button className="x" type="button" aria-label="Hide greeting" onClick={() => { try { localStorage.setItem("moona-cel-hide", key); } catch {} setHidden(true); }}>×</button>
    </div>
  );
}
