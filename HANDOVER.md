# Moona: developer handover

**Version 1.13** · 4 Dec 2026. File names carry the version (e.g. `Moona-v1.13-app-source.zip`). If you have files with different numbers, use the highest and discard the rest.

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

**New in v1.13 (4 Dec):** **Sign out** and an **Account** page; sign-ins now stay alive (new `proxy.ts`); guests can cancel their own place; **Admin → Moderation** to take events down and suspend hosts; branded error pages, robots.txt, sitemap.xml, security headers and share pictures for event links. **Re-run the v1.13 database setup.** Notes section 9q.

**New in v1.11 and v1.12 (4 Dec):** events drop off What's on automatically **when they start**; RSVPs and ticket sales close when they **end**. **Re-run the v1.12 database setup** (it adds and back-fills `events.ends_at`). Notes section 9p.

**New in v1.10 (2 Dec):** the **Terms of Use** and **Refund Policy** are live at `/terms` and `/refunds`; people tick to agree before paying, before adding a bank account and when signing in; hosts record ticket refunds on their guest list; VAT receipts for Boost and Pro (add `COMPANY_TIN` in Netlify). Re-run the v1.10 database setup. The step-by-step Monnify sandbox test is in the "Moona payments go-live pack" doc. Notes section 9o.

**New in v1.9 (2 Dec): payments.** Event Boost, Moona Pro (`/pro`, with a 30-day trial) and paid tickets through Monnify, with ticket money going straight to each host's bank (`/host/payouts`). **To switch on:** (1) Beverley opens the Monnify account for Sports DNA Ltd; (2) put the **test** keys in Netlify (`MONNIFY_API_KEY`, `MONNIFY_SECRET_KEY`, `MONNIFY_CONTRACT_CODE`, `MONNIFY_BASE_URL=https://sandbox.monnify.com`) and redeploy; (3) set the webhook in Monnify to `https://www.moona.ng/api/monnify/webhook`; (4) re-run the v1.9 database setup; (5) test every flow with Monnify's test cards/transfers and check Admin → Payments; (6) only then swap all four values for the live ones. Don't go live before the Terms and Refund Policy are published (they're still placeholders). Notes section 9n.

**New in v1.8 (2 Dec), a fix:** free hosts could publish events with more than 100 guests without paying (there is no payment step yet). Now a free host can't publish or save a limit over 100: the screen, the server and the database all refuse it. **Re-run the v1.8 database setup**: it adds the database rule and, once, sets existing free events over 100 back to 100. Until Monnify is built, Beverley Boosts paid events by hand in **Admin → Boosts**. Notes section 9m.

**New in v1.7 (1 Dec):** **cities** on the site: Lagos, Abuja, Port Harcourt and Nairobi live (the v1.7 database setup opens the last three once), events per city, city choice in Create, themes follow each city's country, Notify me for other cities. Notes section 9l.

**New in v1.6 (1 Dec):** the **admin dashboard** at `/admin` (overview, listings, featured, partners, celebrations, cities) and an **Admin** button in the header for admins. Re-run the v1.6 database setup: it adds `admin_stats()` and `admin_transfer_event()`. Details in notes section 9k.

**New in v1.3 (28 Nov):** edit and cancel events (`/host/<slug>/edit`, guests emailed), "Get tickets" links to other ticketing sites, RSVP spam protection, the **privacy notice** at `/privacy`, and a daily retention job (needs pg_cron: see below). Contact email is **support@moona.ng**. Details in notes section 9j.

**Still to build** (the full, current list with owners is Beverley's "Moona launch gap list" sheet; re-checked journey by journey on 4 Dec):
1. **Test on the live site:** sign-in, sign-out and staying signed in (v1.13 adds `proxy.ts`); Monnify sandbox script (go-live pack).
2. **Monitoring:** error alerts (e.g. Sentry) and an uptime check.
3. **Guests:** day-before reminder email; waiting list when full; Apple/Outlook calendar file; "My plans" across devices.
4. **Hosts:** email all guests; delete or duplicate an event; edit questions and the bring list after publishing; door QR scanning; bring-list view, certificates, guest report, custom counter; statements showing Moona's fee and VAT; change email or close account in-app.
5. **Repeating events, guest side** (switched off in Create until built).
6. **Pro and Boost extras from the design:** logo switch, own logo and colours, co-hosts, sponsors, re-invite; Boost's "no Sent with Moona" and featured spot.
7. **Admin:** search all events and hosts; add admins without SQL; an action log; Boost/Pro refunds from inside Moona.
8. **Quality:** accessibility check, load test, automated tests in the deploy pipeline.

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
