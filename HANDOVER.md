# Moona: developer handover

**Version 1.7** · 1 Dec 2026. File names carry the version (e.g. `Moona-v1.7-app-source.zip`). If you have files with different numbers, use the highest and discard the rest.

Prepared 24 November 2026. Owner: Sports DNA Ltd. Product: **moona.ng**, an event registration and guest-list app for Nigeria (Luma-style), launching for Detty December 2026.

Read this first, then `docs/DEVELOPER_NOTES.md` (the full spec, decisions and change log).

## 1. What's in this package

| Path | What it is |
| --- | --- |
| `app/`, `components/`, `lib/` | The real app: Next.js 16 (App Router), React 19, TypeScript |
| `supabase/schema.sql` | The whole database: tables, row-level security, triggers, storage bucket. Safe to run more than once |
| `docs/DEVELOPER_NOTES.md` | Spec and every product decision, with dates |
| `docs/prototype/moona-prototype.html` | **The design spec.** A single-file clickable prototype of every screen. Open it in a browser. Where the real app and the prototype differ, the prototype shows the intended behaviour |
| `.env.example` | Every environment variable, with notes |

## 2. Status

**Built and building cleanly (`npm run build`):** home / What's On, event pages, RSVP with email confirmation (Resend), passes with QR, share buttons (WhatsApp, Email, Facebook, X, Threads; private events one-to-one only), link-preview images with Moona branding, sign-in by email code, the Pro-only guest export route (`/api/events/[slug]/export`), demo mode when no Supabase keys are set.

**New in v1.2 (28 Nov):** the **Create flow** (`/create`, 5 steps, sign-in first, flyer upload, free tickets only for now), **Hosting** (`/host`: your events; `/host/[slug]`: guest list with approve/decline, door check-in, CSV for Pro/Boost), **admin listing approvals** (`/admin`, for `is_admin` profiles), and **celebration themes** (`lib/celebrations.ts`; Detty December shows automatically from 1 December; preview any theme in your own browser with `/theme?id=detty`, back with `/theme?id=auto`). Also a database fix: see notes section 9i.

**New in v1.7 (1 Dec):** **cities** on the site: Lagos, Abuja, Port Harcourt and Nairobi live (the v1.7 database setup opens the last three once), events per city, city choice in Create, themes follow each city's country, Notify me for other cities. Notes section 9l.

**New in v1.6 (1 Dec):** the **admin dashboard** at `/admin` (overview, listings, featured, partners, celebrations, cities) and an **Admin** button in the header for admins. Re-run the v1.6 database setup: it adds `admin_stats()` and `admin_transfer_event()`. Details in notes section 9k.

**New in v1.3 (28 Nov):** edit and cancel events (`/host/<slug>/edit`, guests emailed), "Get tickets" links to other ticketing sites, RSVP spam protection, the **privacy notice** at `/privacy`, and a daily retention job (needs pg_cron: see below). Contact email is **support@moona.ng**. Details in notes section 9j.

**Still to build (copy the behaviour from the prototype):**
1. Create flow extras: paid ticket types (with Monnify), writing help, editing questions and the bring list after publishing.
2. Host dashboard extras: camera QR scan at the door, bring-list view, certificates, guest report, Boost and Pro upgrade, session moves/cancellations for repeating events, branding switch (Pro).
3. Admin extras: feature listings, add events for partners, celebration date overrides and custom celebrations screens (the tables already work; edit them in Supabase meanwhile), city live switch and waitlist email.
4. Celebration themes per city (the engine supports every country; the app shows Nigeria's calendar until cities are ported).
5. Monnify: Pro and Boost checkout, paid tickets with split payments (Moona fee 5% free plan / 3.5% Pro), payment webhook that sets `pro_until`, `boosted`, `pro_price_*`.
6. Legal pages: `/privacy` is live and complete (RC number and "based in Lagos, Nigeria"; the registered address is deliberately not published). `/terms` and `/refunds`: text from Beverley once their open points are settled.
7. Scheduled clean-up jobs for data retention (see notes section 13, 22 Nov entries).

## 3. Setting up

1. **Supabase:** run `supabase/schema.sql` in the SQL Editor (it may already have been run; running again is safe, and **v1.2 must be re-run** for the fix below). Authentication > URL Configuration: Site URL `https://moona.ng`, redirect `https://moona.ng/**` (add the Netlify preview URL while testing). Authentication > Email Templates > Magic Link: include `{{ .Token }}` so hosts receive the 6-digit code the sign-in page asks for.
   - **Before running the v1.3 schema:** Database → Extensions → enable **pg_cron** (for the daily retention job).
   - **Authentication → SMTP Settings:** connect Resend (host `smtp.resend.com`, port `465`, username `resend`, password = a Resend API key, sender support@moona.ng; or use Supabase's Resend integration, which fills these in). Supabase's built-in sender only emails your own team and is capped at a couple of emails an hour, so hosts can't get sign-in codes without this. Then raise the email limit under Authentication → Rate Limits.
   - **Plan:** move the project to Supabase Pro before launch (no pausing, daily backups).
   - **Make Beverley (and team) admins:** after each has signed in once at `/login`, run in the SQL Editor: `update public.profiles set is_admin = true where id = (select id from auth.users where email = 'their@email');`
2. **Netlify:** import the GitHub repo. Build command `npm run build`; Netlify detects Next.js automatically. Add the variables from `.env.example` under Site configuration > Environment variables.
3. **Domain:** point moona.ng to Netlify (DNS at the registrar), and turn on HTTPS.
4. **Resend:** add and verify moona.ng (DNS records), then set `RESEND_API_KEY` and `EMAIL_FROM`. Free plan is 100 emails a day; plan for the paid tier at launch.
5. **Monnify:** sandbox keys first (`MONNIFY_BASE_URL=https://sandbox.monnify.com`); live keys once Sports DNA is approved.

## 4. Rules that must not be broken

- `SUPABASE_SECRET_KEY`, `RESEND_API_KEY` and Monnify secret keys are **server only**. Never in client code, never committed.
- Do not relax row-level security. Guest lists are readable only by the event owner; guests never sign in (RSVPs are written by server code).
- Plan features are enforced on the server and in the database, not just the UI: the 100-guest free limit (`guest_cap`), Pro-only repeats (`guard_repeat_pro`), exports (Pro or boosted), branding removal (Pro). `pro_until` and `boosted` can only be set by the payment webhook (service role) or an admin.
- Children's details need the parent/guardian consent tick (already enforced in `createRsvp`).
- Design rule: **no craters, holes, dot clusters or speckled textures** anywhere (moon, posters, patterns).
- Private events are fetched only by exact link and served with `noindex`.

## 5. Before launch: test checklist

- [ ] RSVP free event → confirmation email arrives (check spam), pass opens, QR shows
- [ ] Approval event → "Request received" email; full address hidden until approved
- [ ] 101st guest on a free event is refused; Boost or Pro lifts it
- [ ] Free host cannot export (403) or create a repeating event (database error)
- [ ] Share preview on WhatsApp shows the poster or flyer with the Moona logo
- [ ] Private event never appears in What's On or search engines
- [ ] Monnify sandbox: ticket purchase, host split, refund, webhook sets Pro/Boost
- [ ] Phones: test on a mid-range Android on mobile data

Questions on product decisions: Beverley. Everything decided so far is in the change log at the end of `docs/DEVELOPER_NOTES.md`.
