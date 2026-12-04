import { signOutAction } from "@/app/account/actions";

/** A plain form button, so it works even before the page's scripts load. */
export default function SignOut({ block = false }: { block?: boolean }) {
  return (
    <form action={signOutAction}>
      <button type="submit" className={`btn sm ${block ? "block" : ""}`}>Sign out</button>
    </form>
  );
}
