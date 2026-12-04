import Link from "next/link";
import { LOGO_INNER, LOGO_VIEWBOX } from "./logo-inner";
import Nav from "./Nav";
import ModeToggle from "./ModeToggle";

/** Swaps the logo's two "o" rings and moons to the day's celebration colours (default pink and gold). */
function themedLogo(rings?: string[], moons?: string[]) {
  if (!rings && !moons) return LOGO_INNER;
  let r = 0, m = 0;
  const ok = (c?: string) => (c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : null);
  return LOGO_INNER.replace(/fill="#FF1F8E"/g, () => `fill="${ok(rings?.[r++]) || "#FF1F8E"}"`).replace(/fill="#FFC41F"/g, () => `fill="${ok(moons?.[m++]) || "#FFC41F"}"`);
}

export default function Header({ rings, moons, title, isAdmin, signedIn }: { rings?: string[]; moons?: string[]; title?: string; isAdmin?: boolean; signedIn?: boolean }) {
  return (
    <header className="head">
      <Link className="logo" href="/" aria-label="Moona home" title={title || undefined}>
        <svg viewBox={LOGO_VIEWBOX} role="img" aria-label="moona" style={{ height: 40, width: "auto", display: "block", margin: "-6px 0 -6px -10px" }}
          dangerouslySetInnerHTML={{ __html: themedLogo(rings, moons) }} />
      </Link>
      <Nav />
      <div className="headtools">
        {isAdmin && <Link className="adminpill" href="/admin">Admin</Link>}
        {signedIn && <Link className="acctpill" href="/account" aria-label="Your account and sign out">Account</Link>}
        <ModeToggle />
      </div>
    </header>
  );
}
