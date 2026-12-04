# Moona: developer notes

**Version 1.13** · 4 Dec 2026. The version is in every file name we send (e.g. `Moona-v1.13-app-source.zip`) and in `VERSION`. Always work from the highest number.

Owner: **Sports DNA Ltd** (Moona is a product of Sports DNA; no separate company). Product owner: Beverley Agbakoba-Onyejianya.
Live domain: **moona.ng**. Keep this file current: every session that changes how Moona works updates the relevant section and the change log.

---

## 1. What Moona is
A guest-list and event-invitation platform (Luma-style) for corporates, event organisers and everyday hosts in Nigeria first, with London as a second time zone. Hosts create an event, share one link (mostly on WhatsApp), guests RSVP without an account, hosts manage approvals, check-in and who's bringing what. Paid tickets go through Monnify (Moniepoint) with split payments straight to organisers.

Brand rules: the name is **Moona** (never "Moona AI"). Logo: lowercase "moona" in Sora with the two o's as moon phases (crescent then full). Colours: plum `#12042A`, magenta `#FF1F8E`, violet `#6C1CFF`, gold `#FFC41F` (moons and highlights). Display type: Sora (from `@fontsource/sora`, open licence). Body text: the phone's system font (SF Pro / Roboto). Day / Night / Auto appearance; Auto follows the phone.

## 2. Stack
| Part | Choice | Why |
|---|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript | Server-rendered pages give WhatsApp link previews and fast first loads on mobile data |
| Database + auth | Supabase (Postgres, row-level security, email one-time codes) | Hosted Postgres with security enforced in the database |
| Hosting | Netlify (or Vercel Pro) | Git-based deploys; commercial use allowed |
| Payments | Monnify by Moniepoint | Bank-transfer-first, split payments to sub-accounts, cash at Moniepoint agents |
| QR codes | `qrcode` | Pass QR rendered in the browser |
| Share images | `next/og` | Auto-generated poster card per event for link previews |

## 3. Folder map
```
app/
  page.tsx                 Home + "What's on in Lagos" (approved public events)
  e/[slug]/page.tsx        Event page (server), metadata for previews
  e/[slug]/EventActions.tsx RSVP sheet, pass card, WhatsApp share sheet, bring-list claims (client)
  e/[slug]/actions.ts      Server actions: rsvpAction, claimAction
  e/[slug]/opengraph-image.tsx  1200x630 share card (Sora, occasion colours, moon phase)
  p/[token]/page.tsx       Guest pass (private link; shows hidden address once confirmed)
  plans/page.tsx           Guest's passes saved on this phone (localStorage "moona-passes")
  login/page.tsx           Host sign-in with 6-digit email code
  create/, host/           Placeholders until the next build session
  terms/, privacy/, refunds/  Placeholders; drafts to be reviewed by the product owner
components/                Header, Nav, ModeToggle, Poster + Moon (canvas), Sheet + toast, logo SVG
lib/
  core.ts                  Shared helpers: dates/time zones, moon phase maths, the 17 occasions (KINDS), money
  art.ts                   Canvas poster art + moon drawing (ported from the approved prototype; @ts-nocheck)
  data.ts                  All database reads/writes (server only); demo fallback
  demo.ts                  Sample events used when Supabase isn't configured
  types.ts                 EventVM, Pass, etc.
  supabase/server.ts       userClient (acts as signed-in host, RLS applies), adminClient (service role, server only)
  supabase/browser.ts      Browser client for sign-in
supabase/schema.sql        Full database schema, policies, triggers (run in the SQL editor)
docs/DEVELOPER_NOTES.md    This file
```

## 4. Environment variables
See `.env.example`. With Supabase variables empty the app runs in **demo mode** (sample events, nothing saved, sign-in disabled).
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`, from Settings > API Keys): public.
- `SUPABASE_SECRET_KEY` (`sb_secret_...`): **secret, server only**. Never expose to the browser, commit it or paste it in chat. Supabase is retiring the legacy `anon`/`service_role` keys by the end of 2026; the code still accepts the old variable names as a fallback.
- `NEXT_PUBLIC_SITE_URL`: `https://moona.ng`.
- `MONNIFY_*`: added when payments go live. Use sandbox first.

## 5. Data model (see `supabase/schema.sql`)
- `profiles`: one per signed-in host (auto-created on sign-up). `is_admin` marks Sports DNA staff.
- `events`: `slug` (public URL), `kind` (occasion key from `KINDS`), `visibility` public|private, `listing_status` pending|approved|rejected, `featured`, address fields (`venue` full, `area` shown when `hide_address`), approval, plus-ones, capacity, currency NGN|GBP, certificate/CPD, `handover_email`.
- `ticket_tiers`, `event_questions` (`is_child` triggers guardian consent), `bring_items` (claimed by an RSVP).
- `rsvps`: guest name, phone, optional email, status going|maybe|pending|declined|cancelled, answers (jsonb), `guardian_consent_at`, pass `code`, secret `manage_token` (the pass link), payment fields, `checked_in_at`.
- `event_counts` view: headcount without exposing names.

## 6. Security and privacy model (read before changing anything)
- **Guests never sign in.** RSVPs are written by server code (`lib/data.ts`) with the service-role key after validation (length limits, capacity, plus-one limits, consent). Never call the admin client from browser code.
- **Private events** are fetched only by exact slug through server code; they are never listed and pages send `noindex`.
- **Guest lists** are readable only by the event owner (RLS). Admins can manage events but are not given guest-list access by policy.
- **What's On** shows only `public + published + approved` events. A trigger stops organisers approving or featuring their own events; switching private to public re-queues approval.
- **Pass links** (`/p/<manage_token>`) are bearer secrets: treat them like passwords, never log them.
- **Children's data:** if any question has `is_child`, the RSVP requires a parent/guardian consent tick; time stored in `guardian_consent_at`. Collect the minimum, delete after the event (retention job to build).
- Data controller: Sports DNA Ltd. Laws in scope: Nigeria Data Protection Act 2023, UK GDPR for UK guests.

## 7. Payments (Monnify, built in v1.9: see 9n)
- Each organiser with paid tickets gets a Monnify **sub-account** (their bank details, entered once).
- Checkout is initialised server-side with `incomeSplitConfig` so the organiser's share goes to their sub-account and Moona's fee stays in Sports DNA's main account. Moona never holds organiser funds (avoids escrow / licensing questions; confirm the CBN position before launch).
- A pass is marked paid **only** from Monnify's server-to-server confirmation (webhook + verify call), never from the browser.
- Checkout and receipts state "Payments processed by Sports DNA Ltd" (that name appears on bank statements).
- Pounds (GBP) events need a UK provider (e.g. Stripe UK); not in scope for launch.
- Paystack can be added later for diaspora card payments; keep the payment code behind one interface so providers can be added.

## 8. Commercial model (current decisions)
- **Moona (free): up to 100 guests per event**, counting plus-ones (decided 2026-11-21). Unlimited events. **Moona's fee on paid tickets: 5%** (decided 22 Nov 2026). "Sent with Moona" shown on invitations. Enforced server-side in `createRsvp` via `guestCap` and in the database via `public.guest_cap()`.
- **Moona Pro**: **annual billing only** (name chosen to avoid confusion with "Luma Plus"); **₦50,000 a year introductory price** (set 21 Nov 2026), with a 30-day trial. **Moona's fee on paid tickets for Pro hosts: 3.5%** (decided 22 Nov 2026; Monnify's processing charge applies on top for everyone). Implement as the Monnify split: Moona's sub-account share = 5% or 3.5% of the ticket price depending on the host's plan at the time of sale. **Early subscribers keep ₦50,000 a year for two years** from their first subscription (decided 21 Nov 2026): stored as `profiles.pro_price_ngn` and `profiles.pro_price_locked_until`, set by the payment webhook on first purchase and protected from user edits; renewals use the locked price until that date, then the list price. Checkout and the Pro sheet say "fixed for your first two years"; the terms of service must say the same. The introductory offer **closes after the first 500 Pro subscribers** (decided 21 Nov 2026); the webhook calls `claim_pro_price()`, which counts locked profiles under an advisory lock. **Usual price after the first 500: ₦100,000 a year** (decided 21 Nov 2026); the Pro sheet shows it struck through next to ₦50,000. Consider showing "X early spots left" on the Plans page once real numbers exist. Unlimited guests, 0% Moona ticket fee, own logo and colours, no "Sent with Moona", team seats, full export and analytics, re-invite past guests, sponsor showcase, certificates, featured spots, priority support. Stored as `profiles.pro_until`.
- **Event Boost**: one-off **₦10,000 per event** (lowered from ₦20,000 on 21 Nov 2026 so it stays sensible next to Pro at ₦50,000 a year) that lifts the cap for a single event and adds: unlimited guests, no "Sent with Moona" on that event, full guest-list export, and priority/featured spot on What's On for approved public events. Stored as `events.boosted`. Host dashboard shows "X of 100 free spots used", warns at 80%, and offers Boost or Pro. Since v1.8 a free host **cannot** publish or save a guest limit over 100 (see 9m); before v1.8 the Create flow only showed a note and let them through.
- Only payment confirmations (server, service role) or admins can set `pro_until` / `boosted`; triggers block organisers from granting themselves either.
- One-off premium upgrades for life events; WhatsApp message credits; aso-ebi orders later.

## 9b. Cities across Africa (updated 24 Nov 2026)
What's On is per city, grouped by **region → country → city**: West Africa (Nigeria: Lagos, Abuja, Port Harcourt, Enugu, Ibadan; Ghana: Accra), East Africa (Kenya: Nairobi; Uganda: Kampala; Tanzania: Dar es Salaam), North Africa (Egypt: Cairo). **Only Lagos is live.** Others show "Moona is coming to <city>" with a "Notify me" email sign-up (`city_waitlist`) and "Host an event in <city>". Home has a "What's on in <city ▾>" switcher and a scrolling row of city tags; the choice is remembered on the device. `cities` now stores country, country code, region, time zone and currency.
**Before opening a city outside Nigeria:** payments (Monnify is Nigeria/Naira only; Ghana, Kenya, Uganda, Tanzania and Egypt need another provider, e.g. Paystack, Flutterwave or M-Pesa), local currency display, local data-protection law (Ghana, Kenya, Uganda, Tanzania and Egypt each have their own), and that country's national days in the celebration calendar. **Celebration themes are country-scoped:** Nigeria's Independence Day, Democracy Day and Children's Day only show in Nigerian cities; Detty December shows in Nigeria and Ghana; faith and international days show everywhere.

**Opening a city (admin, to build with the admin area).**
- **Live switch:** a city goes live when `cities.live` is set to true. Only admins can change it (RLS policy "admins manage cities"). Until the admin area exists, do it in Supabase → Table Editor → `cities` → tick `live`. Build it as a simple on/off per city in admin, with a confirm step ("Open Abuja? Public events there will appear on What's on").
- **Real app:** What's on is still hard-coded to Lagos. Read the city list from `cities` (ordered by `position`) and filter events by `events.city`, so switching a city on needs no code change. Hosts can only pick live cities in Create; non-live cities show the "coming soon" box with Notify me, as in the prototype.
- **Waitlist announcement:** in admin, next to each city, show how many people are on its waitlist and an "Email the waitlist" button (only enabled once the city is live). It sends one email per person via Resend: "Moona is now open in <city>", a link to What's on for that city, and a line saying they're getting it because they asked to be notified. Server-only; admin-only; mark each row with `city_waitlist.notified_at` so nobody is emailed twice, and skip rows already marked. Send in batches. Resend's free plan allows 100 emails a day, so a long waitlist needs a paid plan or sending over several days.
- **Waitlist emails are for this one announcement only.** People signed up to hear when their city opens, not for marketing. Don't add them to newsletters without separate consent (NDPA). Delete or anonymise waitlist rows once notified, in line with the retention schedule.
- **Checklist before switching on** (business decision, not technical): Nigerian cities need only enough public events lined up for the first few weeks, so the page doesn't look empty. Cities outside Nigeria also need payments in that country (with split payments), local currency prices, a check of local data-protection law, and that country's national days in the celebration calendar.

## 9a. Themed guest counters
Every occasion has its own counter shown on the event page and host dashboard: an icon row (10 slots fill with the occasion's emoji) plus a moon that waxes 🌑→🌕 as the event fills, and themed wording. Examples: birthday 🎈 "balloons up", hen 🥂 "glasses raised", cinema 🍿 "seats filled", committee 🪑 "seats taken", launch 🚀 "on board", sip & paint 🎨 "easels taken", wedding 💐 "guests celebrating", other ✨ "guests coming". Full map: `COUNTERS` in the prototype; port to `lib/core.ts`.
**Moona Pro: bespoke counters**: hosts pick any emoji and their own wording (e.g. 🏆 "members confirmed"). Store as `events.counter_icon` / `events.counter_label` (to add), only editable when the owner has Pro.

## 9. Occasions (19)
birthday, playdate (Children's playdate; replaced "Sleepover" for cultural fit), hen, retreat (Office retreat), launch, webinar (Webinar or online talk 💻; public, online, 60 min, certificates optional; counter "people joining"; **same 100-guest free limit as every event**, unlimited with Moona Pro or an Event Boost), committee, catchup, lunch, teammeet, cinema, sippaint, wedding, babyshower, naming, dinner, training (Team training; repeats weekly by default; ⚽ "players in"), workshop (Workshop or class; certificates), other ("Other — create your own"). Each has colours, a poster motif, default visibility, questions and bring-list suggestions in `lib/core.ts` → `KINDS`. Public by default: launch, workshop, cinema, lunch, sippaint, other.

## 9c. Repeating events (Moona Pro only)
**Pro only (decided 22 Nov 2026).** Free hosts see Weekly / Every 2 weeks / Monthly with a 🔒 that opens the Pro offer; One-off works for everyone. Team training defaults to weekly only for Pro hosts. Enforced in the database by `guard_repeat_pro()` (blocks creating or changing a series unless the owner has active Pro; admins and trusted server code allowed). If Pro lapses, an existing series runs to its last session, with a note in the host view; new series need Pro. Event Boost does not unlock repeats.
Any event can be one-off or repeat **weekly, every 2 weeks or monthly** for 2–52 sessions, so a training season, PTA meeting or supper club shares **one link**. Schema: `events.repeat_freq`, `events.repeat_count`; `starts_at` is the first session and later dates are generated (prototype: `sessions(ev)`, `repeatLabel(ev)` → "Every Tuesday · 12 sessions"). Guests choose **next session** or **every session** (`rsvps.occurrence_date`, null = every session). The event page shows a 🔁 pill and the next six dates; the host view shows the run of sessions. The free 100-guest cap applies per session. **Single-session changes:** the host taps a date to move it (new date and time) or cancel it; only that session changes (`event_exceptions`, keyed by the original generated date). Guests see "Cancelled" (struck through) or "(moved)" on the event page, and are told by WhatsApp. **Door check-in per session:** the At the door tab has a session picker; each tick-in is a row in `checkins`, and the list shows how many sessions each guest has attended (useful for picking match squads). **Reminders:** "Send this week's reminder" opens WhatsApp with a ready message; "Remind guests automatically" (`events.auto_remind`) is a prototype switch. Real automatic sending needs the WhatsApp Business Platform through an approved provider, which is paid per message, so decide whether it's Pro-only before building it. Until then, the fallback is email reminders or the host's one-tap WhatsApp send.

## 9d. Celebration themes
Moona dresses up for big days, like a Google Doodle: the logo's two "o" rings and moons change colour, a coloured strip runs under the header, and Home shows a greeting with a matching button that opens Create with the occasion and a title filled in (e.g. "Plan a Christmas party" → Dinner, "Christmas party"). Guests can hide the greeting (remembered per celebration per year). Most specific day wins when two overlap (e.g. Mother's Day over International Women's Day).
**Calendar (Nigeria):** New Year (31 Dec–1 Jan), New Year, New You (2–15 Jan: meetups, meetings, catch-ups), Valentine's (13–14 Feb), Ramadan 🌙, Mother's Day (Mothering Sunday, 3 weeks before Easter), International Women's Day (7–8 Mar), Eid al-Fitr 🌙, Easter (Sat–Mon, computed), Workers' Day (1 May), Eid al-Adha/Sallah 🌙, Children's Day (26–27 May), Democracy Day (12 Jun), Father's Day (3rd Sunday of June), Eid-el-Maulud 🌙, Independence Day (30 Sep–1 Oct; shows years since 1960), International Men's Day (18–19 Nov), Detty December (1–19 Dec; bold launch look: gold-and-black glitter card, spinning 🪩, shimmering headline, glowing logo and moving strip), Christmas (20–26 Dec).
🌙 = moon-sighted: **worked out automatically every year** from the Islamic (Umm al-Qura) calendar built into browsers and Node (`Intl.DateTimeFormat("en-u-ca-islamic-umalqura")`): 1 Ramadan, 1 Shawwal, 10 Dhul Hijja, 12 Rabi al-Awwal. Nigeria's sighting can differ by a day, so an admin *may* add an override in `celebration_dates`; otherwise nothing needs entering, ever. Checked: 2027 gives Ramadan 8 Feb–8 Mar, Eid al-Fitr 9 Mar, Eid al-Adha 16 May, Maulud 14 Aug, matching published forecasts.
**Everything runs automatically once live**: fixed dates repeat yearly, Easter/Mother's/Father's Day are computed, Islamic dates come from the calendar. Admin work is optional: correct a moon date by a day, switch a theme off, or **add their own celebration** (one-off or yearly) from "＋ Add a celebration": name, emoji, greeting, message, dates, two colours (logo rings, strip and card are derived from them), and an optional button that opens Create as a chosen occasion. Admin-made themes take priority over automatic ones on overlapping days. Table `custom_celebrations` (admin write, public read; colours validated as hex, lengths capped; all text escaped on render). Ramadan and Maulud use a calm style (no bouncing). Prototype: `CELEBS`, `celebWindows()`, `activeCeleb()`, `applyCeleb()`; footer link "🎉 Celebration themes" previews each (admin-only in the real app). Port to `lib/celebrations.ts`.
Tone: greetings are warm and inclusive across faiths; never use religious days for hard-sell copy.
**Per country (added in v1.1).** Every city follows its own country's calendar automatically; the city's `cc` decides which themes show. Each entry in `CELEBS` can carry `cc` (only these countries) or `xcc` (everywhere except these). Dates checked against official or published 2026 holiday lists:
- **Everywhere:** New Year, New You; New Year; Valentine's; Ramadan 🌙; International Women's Day; Eid al-Fitr 🌙; Workers' Day (message names the city's country); Eid al-Adha 🌙; Eid-el-Maulud 🌙; International Men's Day; Christmas.
- **Nigeria:** Mothering Sunday, Western Easter, Children's Day, Democracy Day, Father's Day, Independence Day, Detty December.
- **Ghana** (Public Holidays and Commemorative Days Act, as amended 2025): Constitution Day 7 Jan, Independence Day 6 Mar, Mother's Day (2nd Sunday of May), Father's Day, Republic Day 1 Jul, Founder's Day 21 Sep, Farmers' Day (1st Friday of December), Detty December (greeting names the city, e.g. "in Accra"), Western Easter.
- **Kenya:** Mother's Day (2nd Sunday of May), Father's Day, Madaraka Day 1 Jun, Mazingira Day 10 Oct (button: tree-planting day), Mashujaa Day 20 Oct, Jamhuri Day 12 Dec, Western Easter.
- **Uganda:** Mother's Day, Father's Day, Uganda Martyrs' Day 3 Jun, National Heroes' Day 9 Jun, Independence Day 9 Oct, Western Easter.
- **Tanzania:** Zanzibar Revolution Day 12 Jan, Karume Day 7 Apr, Union Day 26 Apr, Mother's Day, Father's Day, Saba Saba 7 Jul (Dar es Salaam trade fair; button: list your launch), Nane Nane 8 Aug, Mwalimu Nyerere Day 14 Oct, Independence Day 9 Dec, Western Easter.
- **Egypt:** Coptic Christmas 7 Jan, Mother's Day 21 Mar, Coptic (Orthodox) Easter instead of Western Easter (`orthodoxEasterMs`, Julian computus + 13 days; 2026 gives 12 Apr), Sham el-Nessim (Monday after Coptic Easter), Sinai Liberation Day 25 Apr, Revolution Day 23 Jul (National Day), Armed Forces Day 6 Oct. No Father's Day (not widely marked).
- **Calm, no button** for remembrance days (Martyrs', Heroes', Nyerere, Karume, Zanzibar Revolution, Constitution, Sinai, Revolution, Armed Forces). Party-political days (e.g. Uganda's NRM Liberation Day; Egypt's 25 January and 30 June) are deliberately left out to keep Moona neutral; an admin can add any of them as a custom celebration if wanted.
- **Eid wording by country:** Nigeria "Eid Mubarak · Barka da Sallah" and Sallah buttons (Ghana also uses "Sallah"); Kenya, Uganda, Tanzania "Eid Mubarak · Idd Mubarak"; Egypt "Eid Mubarak · عيد مبارك"; others "Eid Mubarak".
- **Clashes:** admin themes first, then major festivals (`prio:2`: Eid al-Fitr, Eid al-Adha, Christmas, Coptic Christmas, Easter, Coptic Easter), then the shortest window. Example: Egypt's Mother's Day (21 Mar 2026) falls during Eid al-Fitr, so Eid shows.
- **Moon dates per country:** an override can apply to one country (prototype key `eidfitr@EG`; database `celebration_dates.country`, empty = all countries). Use it when a country's sighting differs by a day.
- **Holidays moved by government** (e.g. Ghana now moves mid-week holidays to a Friday or Monday by executive instrument): the theme still shows on the actual day. If a moved day matters more, an admin adds a custom celebration for it.
- **Admin-made celebrations** have a "Show in" choice: all countries or one country (`custom_celebrations.countries`, null = all).
- New country: add its days here with `cc`, decide Mother's/Father's Day and Easter rules, and check against that government's published list before launch.

## 9e. Guest list exports and reports (paid: Pro or Event Boost)
Decided 21 Nov 2026: **guest list exports and data reports are paid features: available with Moona Pro (every event) or on a Boosted event (that event only).** Free hosts can still see their guests on screen (to approve, check in and run the event), but they cannot copy, download or view reports. Prototype helper: `canExport(ev) = state.pro || ev.boosted`.
- **Guests tab:** free hosts see "Export 🔒", which offers Boost this event (₦10,000) or Moona Pro; paid hosts get "Copy list" (for WhatsApp) and "Download" (spreadsheet).
- **Report tab:** free hosts see a locked card with Boost and Pro buttons; paid hosts see totals (going, plus-ones, maybe, to approve, declined, arrived), ticket sales and money taken, and answers added up. Only answers that repeat (dietary needs, sizes, positions) are charted; names, phone numbers and contacts never appear in charts, only in the spreadsheet.
- **Event Boost includes the export and report for that event** (listed in its perks).
- **Server enforcement (real app):** `GET /api/events/[slug]/export` returns the CSV only if the signed-in user owns the event AND either `profiles.pro_until` is in the future, or `events.boosted` is true (set only by the payment webhook; protected by `guard_plan_fields`), or they are an admin; otherwise 403. Hiding buttons is not security, so this check must stay on the server. The CSV blocks spreadsheet formula injection (cells starting with = + - @ are prefixed with ') and includes a BOM so Excel shows ₦ correctly.
- Exports carry guests' personal data: the report reminds hosts to share them only with people who need them for the event and delete copies afterwards (privacy policy and terms must say the same; children's data stays subject to the parent-consent rules).

## 9f. Email confirmations, sharing and flyers (added 22 Nov 2026)
**RSVP contact details:** name and **email are required**; WhatsApp number is **optional** (reminders). `rsvps.phone` is now nullable; `rsvps.email` has a format check; `rsvps.confirmation_sent_at` records a sent email.
**Confirmation emails:** sent right after a free RSVP (`lib/email.ts`, Resend HTTP API, no package). Three versions: "You're in" (pass code, Open my pass button, Add to calendar), "Request received" (approval events; full address withheld until confirmed), "Saved as maybe". Paid tickets get their email from the Monnify payment webhook once payment clears (to build with payments). If `RESEND_API_KEY` isn't set, the RSVP still succeeds and no email is sent. The email tells guests the pass link is personal.
- Resend's free plan allows 100 emails a day (3,000 a month); a busy launch event can pass 100 RSVPs in a day, so plan on the Pro plan (about $20 a month for 50,000) from launch. Check resend.com/pricing before signing up.
- Setup: create a Resend account (Sports DNA email), add and verify the domain moona.ng (DNS records at the registrar), create an API key, put `RESEND_API_KEY` and `EMAIL_FROM="Moona <support@moona.ng>"` in Netlify's environment variables.
**Share buttons** (share sheet, and "Share with friends" on every pass): WhatsApp, Email (opens the guest's own email app with the invite filled in), Facebook, X, Threads, Copy link, and "More…" (the phone's own share menu, where supported). Intent URLs: `wa.me/?text=`, `mailto:?subject=&body=`, `facebook.com/sharer/sharer.php?u=`, `x.com/intent/tweet?text=&url=`, `threads.com/intent/post?text=&url=`. **Private events show WhatsApp, Email and Copy link only**, so private invites aren't posted publicly. Buttons are labelled brand-coloured buttons; if using the platforms' official icons later, take them from each brand's press kit and follow their guidelines.
**Flyer upload (free and Pro):** hosts can upload their own flyer (JPG, PNG or WebP, up to 10 MB) in Create (last step) or from the host view ("Add flyer" / "Change flyer"). It replaces the generated poster everywhere: cards, event page (shown whole over a blurred copy of itself), passes and the 1200×630 link-preview image. The prototype resizes uploads to max 1600px. Real app: `events.flyer_url` (must be https) and the Supabase Storage bucket `flyers` (public URLs, 10 MB cap, images only; hosts can only write to `flyers/<their user id>/…`; the bucket can't be listed, so private events' flyers can't be discovered). Upload UI comes with the real Create flow. Create shows: "Only use images, logos and photos you have permission to use" (terms must make hosts responsible for flyer content and give Moona a licence to display it).

## 9g. Moona branding on everything shared (added 22 Nov 2026)
Every invite a guest or host shares carries the Moona wordmark:
- **Link preview card** (what WhatsApp, iMessage, Facebook, X and LinkedIn show): `app/e/[slug]/opengraph-image.tsx` puts the logo top-left on generated posters; for uploaded flyers it shows the flyer whole with a "moona | RSVP · moona.ng" badge bottom-right.
- **Share sheet picture and "Save poster/flyer"** (drawn in the browser): same logo and badge.
- **Confirmation emails:** logo in the header (`/moona-logo-share.png`, alt text "moona" when images are blocked).
- **Invite message sign-off:** "🌙 Sent with Moona · moona.ng".
The logo always uses brand colours on shared images, even when a celebration theme recolours the on-site logo.
**Free plan: the Moona logo is always on, including on the host's own uploaded flyer.** **Moona Pro hosts can switch it off per event** (host view: "Moona logo on shared invites"; `events.hide_branding`). The app honours it only while the owner's Pro is active (`brandingOff = pro && hide_branding`), so the logo returns automatically if Pro lapses. With branding off: no logo or badge on previews and saved images, the pill reads "RSVP now", and the invite drops "Sent with Moona". Confirmation emails keep the Moona logo, since they come from Moona. Logo file: `public/moona-logo-share.png` (720×124, for dark backgrounds, from the logo kit).

## 9h. Categories on What's on (added 24 Nov 2026)
Public events are filed under one of four categories, shown as filter chips on What's on: **Business** 💼, **Learning** 🎓, **Social** 🎉, **Family** 🧸 (plus "All"). Private events are never listed, so their category only matters if the host makes them public later.
- **Defaults by occasion** (`KIND_CAT` in `lib/core.ts`, mirrored by `public.kind_category()` in the schema): Business = launch, committee, teammeet, retreat. Learning = webinar, workshop, training. Social = lunch, cinema, sippaint, dinner, catchup, hen, other. Family = birthday, playdate, wedding, babyshower, naming.
- **Hosts can change it** on public events: in Create (step 3, "Category · where it shows on What's on", shown only when Public is picked) and on the host page under the Public/Private switch. Changing category does not need re-approval.
- **Database:** `events.category` (not null, check in the four values). A trigger fills it from `kind` when it's left empty on insert or update. Index `events_category_idx (city, category, visibility, listing_status, starts_at)`.
- **Real app (done):** `getPublicEvents(category?)`, `/?cat=business|learning|social|family` (anything else shows all), chips are plain links so they work without JavaScript and can be shared, empty state per category. `EventVM.category` added; demo data includes a public Family event.
- **Still to build** with the Create flow and host dashboard: the category picker in both places, matching the prototype.
- If more categories are wanted later (e.g. Sport, Faith, Music), add them to `CATEGORIES`, `KIND_CAT`, `kind_category()` and the check constraint together.

## 9i. Built in v1.2 (28 Nov 2026)
- **Create** (`app/create`): hosts sign in first (`/login?next=/create`). Steps as the prototype: occasion → name, date (moon strip), time zone, length, repeats (Pro only, locked otherwise) → public/private, category, in person/online, address, guest limit, private address, approval, plus-ones → questions, bring list, certificates → flyer, message. `createEventAction` re-checks every field on the server, makes a unique slug (`title-xxxx`), inserts as the signed-in host (row-level security applies), then the free "Guest" ticket, questions and bring items; on any failure it deletes the half-made event. Public events start as `listing_status = pending`. `?kind=&title=` pre-fill it (used by celebration buttons). Afterwards the host lands on `/e/<slug>?new=1` with a "Your invite is live" box.
- **Tickets:** free only until Monnify is connected. The step says so. Add ticket types back with payments.
- **Flyers:** resized in the browser (max 1600 px, JPEG), uploaded to `flyers/<user id>/<uuid>.jpg`; the server only accepts a URL inside that user's folder of this project's storage.
- **Questions about children** on birthday/playdate events (text mentions child, kids or age) are marked `is_child`, so RSVPs need the guardian consent tick.
- **Hosting** (`/host`): the host's events with going / maybe / waiting counts and listing status (and the admin's note if declined). **Guest list** (`/host/<slug>`): tabs Going / Waiting / Maybe / Declined / All; Approve (emails the guest their pass; respects the guest limit and the 100-guest free cap), Decline, Check in / undo; answers shown; "Download list (CSV)" only for Pro, boosted events or admins.
- **Admin** (`/admin`, `profiles.is_admin` only): public events waiting for approval, Approve / Decline with an optional note shown to the host. Linked from Hosting for admins.
- **Celebrations** (`lib/celebrations.ts`, `lib/celebrations-server.ts`, `components/CelebBanner.tsx`): same calendar as the prototype; today's theme recolours the logo rings and moons, adds the strip under the header and, on Home, the greeting with its button. Admin corrections (`celebration_dates`, including `enabled = false` to switch one off) and admin themes (`custom_celebrations`) are read from the database. Uses Lagos date and Nigeria's calendar until cities are ported (then pass the city's country). **Preview:** `/theme?id=<id>` sets a one-day cookie for your browser only (ids as in `CELEBS`, e.g. `detty`, `christmas`, `newyou`); `/theme?id=auto` clears it.
- **Database fix:** the guards that protect `pro_until`, `is_admin`, `pro_price_*` and `boosted` checked only the legacy `request.jwt.claim.role` setting. Current Supabase passes the role in `request.jwt.claims` (JSON), so the server's secret key and the SQL editor were also being blocked (making the first admin silently did nothing). New `public.request_trusted()` reads both, and also trusts direct database sessions (SQL editor). Tested: SQL editor and service role can set them; a signed-in host still cannot.

## 9j. Built in v1.3 (28 Nov 2026)
- **Edit and cancel** (`/host/<slug>/edit`, linked from Hosting and the guest list): every field from Create except the occasion, questions and bring list. Server checks are shared with Create (`lib/event-fields.ts`). The guest limit can't go below the number already going. If the date, time, length, place or format changes, the host can email everyone going, waiting or maybe (with an optional note). **Cancel** sets `status = 'cancelled'` and `cancelled_at`, emails the same guests, and can't be undone; the event page stays up with a notice and RSVPs are refused (`createRsvp`). Emails use Resend's batch endpoint, 100 per call (`sendBatch`, `noticeEmail` in `lib/email.ts`).
- **Ticket links:** `events.ticket_url` (https only; checked in `cleanTicketUrl` and by a database constraint). Field in Create step 4 ("Details") and Edit. The event page shows "Get tickets ↗" with the site's name and a line that Moona isn't part of that sale. Guests still RSVP on Moona. Links open with `rel="noopener noreferrer nofollow"`.
- **RSVP spam protection** (`createRsvp`): a hidden honeypot field; one reply per email per event (a repeat gets their pass re-sent instead of a duplicate); limits per hashed IP (25 per event per 10 minutes, 80 per hour across events) and per email (10 per hour). Limits are generous because offices and Nigerian mobile networks share IP addresses. The IP is stored only as `rsvps.ip_hash`: HMAC-SHA256 with `RATE_LIMIT_SALT` (falls back to the Supabase secret) and the date, so it can't be reversed or linked across days; cleared after 30 days. On Netlify the IP comes from `x-nf-client-connection-ip`. If bots still get through, add Cloudflare Turnstile to the RSVP form.
- **Privacy notice** live at `/privacy` (`app/privacy/page.tsx`), from Beverley's draft with her 28 Nov decisions: controller split as drafted, children's details 30 days, replies within 30 days, contact support@moona.ng. **Company details:** RC 8323820 and place of business "Lagos, Nigeria" (`COMPANY` at the top of the file). The registered address is not to be published (Beverley's decision)., the database region in P6 if it is to be named, and the NDPC registration once granted. Terms and Refunds stay unpublished until their open points are settled.
- **Retention job** (`public.run_retention()`, daily at 02:15 UTC by pg_cron): removes children's answers (questions marked `is_child`) 30 days after the event ends, clears `ip_hash` after 30 days, deletes registrations six years after the event. **Enable pg_cron first** (Supabase: Database → Extensions → pg_cron), then run the schema; if pg_cron isn't there the schema prints a notice and skips the schedule. Check runs with `select * from cron.job_run_details order by start_time desc limit 5;`. On birthday events whose questions mention a child, and on every playdate, all guest questions are marked `is_child`.
- **Contact email** is support@moona.ng everywhere (footer, emails' reply-to, `.env.example`).

## 9k. Admin dashboard (v1.6, 1 Dec 2026)
- **Who sees it:** profiles with `is_admin = true` (set in the SQL editor; see the handover note). They get a gold **Admin** button in the header (`lib/viewer.ts` → `components/Header.tsx`). Everyone else gets "not found" at `/admin`. Every action re-checks admin on the server (`requireAdmin` in `app/admin/actions.ts`) and the database checks again with row-level security.
- **Tabs** (`/admin?tab=…`):
  - **Overview:** figures from `public.admin_stats()` (admins only; raises an error for anyone else) and quick links, including theme previews.
  - **Listings:** public events waiting for approval; Approve / Decline with a note to the host.
  - **Featured:** approved upcoming public events; Feature puts them first on What's on (`events.featured`; hosts can't set it, `guard_listing_fields`).
  - **Partners:** the Moona team creates an event, the partner signs in once, then **Hand over** moves it to the partner's account (`public.admin_transfer_event(event, email)`, admins only; returns `ok`, `no_user`, `no_event` or `not_admin`).
  - **Celebrations:** this year's and next year's calendar (Nigeria, as Lagos is live) with Preview, Change dates, Switch off this year and Reset. Stored in `celebration_dates` (one row per celebration per country per year; `enabled = false` switches it off). **Your own celebrations:** add (name, emoji, greeting, message, two colours, dates, button, every year, one country or all) and delete, in `custom_celebrations`.
  - **Cities:** open or close a city (`cities.live`; Lagos stays live), see how many are waiting, and send the one-off "Moona is now open in <city>" email (`emailWaitlist`, Resend batch, marks `notified_at`). The public city picker and Notify-me form are still to be ported, so for now opening a city has no visible effect on the site.
- Not yet: a list of all events/hosts with search, suspending accounts, refunds, Pro management. Edit Pro or admin flags in the SQL editor meanwhile.

## 9l. Cities on the site (v1.7, 1 Dec 2026)
- **Which cities are live** comes from `cities.live` (Admin → Cities). The v1.7 database setup opens **Abuja, Port Harcourt and Nairobi** once (recorded in `setup_steps`, so re-running the file never re-opens a city an admin has closed).
- **Home:** live cities as chips (`/city/<slug>` sets the `moona-city` cookie for a year, live cities only, then returns to What's on); "What's on in <city>" lists that city's approved public events (`getPublicEvents(category, city)`); coming-soon cities sit in a fold-out list by region, each with **Notify me** (`app/waitlist-action.ts`: honeypot, valid email, non-live city, one row per city per email).
- **Create / Edit:** a City field (live cities only; checked again on the server in `parseEventFields`) that also sets the time zone; time zones offered are the live cities' own plus London (Nairobi = East Africa Time). Area falls back to the city name. Currency stays NGN (GBP for London) until payments and local currencies come; tickets are free for now, so nothing is charged.
- **Celebrations follow the visitor's city:** `getActiveCelebration` passes the city's country, so Nairobi gets Kenya's calendar (Madaraka, Mashujaa, Jamhuri, Kenyan Eid wording; no Detty December), Abuja and Port Harcourt Nigeria's.
- **Privacy:** the notice now covers the waitlist (one email, deleted within 30 days of sending; `run_retention()` does it) and the city cookie.
- `lib/cities.ts` has a built-in list for demo mode; the database is the real source.

## 10. Deploy
1. Supabase: new project → SQL editor → run `supabase/schema.sql` → Auth → enable Email OTP; set the email template to show the 6-digit code.
2. Make the first admin: run the `update public.profiles set is_admin = true ...` line at the bottom of the schema with the owner's email (after they sign in once).
3. Netlify: import the GitHub repo; build `npm run build`; add env vars; deploy.
4. Domain: add `moona.ng` in Netlify; add the DNS records at the .ng registrar; enable HTTPS.

## 11. Roadmap
- [x] Session 1: schema, brand, Home/What's On, event page, RSVP, pass + QR, WhatsApp share + preview image, sign-in, demo mode
- [x] Session 2a (v1.2, 28 Nov): Create flow (5 steps, moon date strip, flyer upload, free tickets), Hosting list + guest list (approve/decline with email, check-in button, CSV for Pro/Boost), admin listing approvals, celebration themes (Nigeria)
- [x] v1.3: edit/cancel event, ticket links, RSVP spam protection, privacy page, retention job
- [ ] Session 2b: writing help, camera check-in, bring list view, certificates, admin feature/partners/celebration screens, cities
- [ ] Session 3: Monnify paid tickets + organiser payouts, emails, legal pages, retention job for children's data, launch checklist
- [ ] Later: WhatsApp Business API reminders, Moona Pro billing, aso-ebi orders, vendor marketplace, waitlists

## 12. Known gaps / decisions to revisit
- Sign-in uses email codes; WhatsApp/phone sign-in later.
- `lib/art.ts` and `lib/core.ts` are ported JS with `@ts-nocheck`; type them when touched.
- RSVP limits added in v1.3 (honeypot, per email, per hashed IP). Consider Cloudflare Turnstile if bots get through.
- Next.js 16 may expect `proxy.ts` instead of `middleware.ts` for session refresh; currently not needed (sign-in happens client-side).

## 9m. Guest limit over 100 is enforced (v1.8, 2 Dec 2026)
- **The bug:** a free host could set a guest limit above 100 and publish. The Create screen showed "over 100 needs an Event Boost or Moona Pro" but there was no payment step and nothing stopped them. (Replies still stopped at 100 via `guest_cap()`, so the event page showed a limit the host could never reach.)
- **Now blocked in three places:**
  - **Create and Edit screens:** over 100 without Pro (or, in Edit, a Boost on that event) shows a "paid option" box (`components/OverLimit.tsx`) with **Set limit to 100** and **Email support@moona.ng**; Next / Publish / Save refuse until it's 100 or less.
  - **Server actions:** `createEventAction` and `updateEventAction` refuse it (`OVER_LIMIT_MSG` in `lib/core.ts`).
  - **Database:** trigger `guard_guest_limit()` refuses a limit over 100 on insert, or when the limit is raised, unless the owner has active Pro, the event is already Boosted, or it's an admin / Moona's server. A new event can't arrive already Boosted. Lowering a limit, or keeping an existing one, is always allowed (so a lapsed Pro host can still edit other fields).
- **Existing events:** the v1.8 database setup runs once (`setup_steps`: `v1.8-free-limit-100`) and sets free, un-Boosted events with a limit over 100 to 100 (or to the number already going, if higher).
- **Until Monnify is live** (`PAYMENTS_LIVE = false` in `lib/core.ts`): a host who needs more than 100 emails support; once they've paid, an admin pastes the event link in **Admin → Boosts**, which sets `events.boosted`. The host can then raise the limit in Edit and download the guest list. Admin → Boosts also lists Boosted events (with Remove) and free events sitting at the 100 limit.
- **When Monnify checkout is built:** the payment webhook sets `boosted` / `pro_until` (server key, so the triggers allow it), and the "paid option" box should link to checkout instead of email. Flip `PAYMENTS_LIVE` and update `OverLimit.tsx`.

## 9n. Payments: Event Boost, Moona Pro, paid tickets (v1.9, 2 Dec 2026)
**One rule:** nothing is switched on (a Boost, Pro, a guest's pass) until Moona's server has asked Monnify directly and Monnify says it's paid. The return page and the webhook only tell us *when* to ask. `fulfil(reference)` in `lib/payments.ts` does this and is safe to run any number of times (it claims the payment row with `update … where status <> 'paid'`, so the effect runs once).

- **Settings (Netlify):** `MONNIFY_API_KEY`, `MONNIFY_SECRET_KEY`, `MONNIFY_CONTRACT_CODE`, `MONNIFY_BASE_URL` (sandbox `https://sandbox.monnify.com`, live `https://api.monnify.com`). Until all three keys are set, `paymentsReady()` is false and every pay button says "coming soon" (Boost falls back to emailing support). **Webhook:** set Transaction Completion to `https://www.moona.ng/api/monnify/webhook` in the Monnify dashboard.
- **Monnify calls** (`lib/monnify.ts`, server only): login `POST /api/v1/auth/login` (Basic apiKey:secret → bearer token, cached); `POST /api/v1/merchant/transactions/init-transaction` (returns `checkoutUrl`, valid 40 min); `GET /api/v2/merchant/transactions/query?paymentReference=` (the truth: `paymentStatus`, `amountPaid`); `GET /api/v1/banks`; `GET /api/v1/disbursements/account/validate`; `POST /api/v1/sub-accounts`. Webhook signature: header `monnify-signature` = HMAC-SHA512 of the raw body with the secret key (hex), compared in constant time.
- **Flow:** our reference `MNA-<KIND>-…` → row in `payments` (status pending) → Monnify checkout → back to `/pay/return?ref=` → `fulfil` → effect. Paid = `PAID` or `OVERPAID` with `amountPaid ≥ amount`. `FAILED/EXPIRED/CANCELLED` mark the payment and free a ticket hold. `PENDING/PARTIALLY_PAID` wait.
- **Event Boost** (₦10,000): button on the host's guest list page (plan bar: "X of 100 free spots used") and in Edit when the limit goes over 100. Effect: `events.boosted = true`. Admin → Boosts can still Boost by hand for off-Moona payments.
- **Moona Pro** (`/pro`): 30-day free trial once per account (no card; `pro_trial_used_at`), or pay for a year. Price: the host's locked early price, else ₦50,000 while fewer than 500 are locked, else ₦100,000 (`proPriceFor`). Effect: `claim_pro_price()` on first purchase, then `pro_until` = later of now / current end + 365 days (renewing early adds a year). **Pro does not auto-renew** (one-off annual payment); the draft Terms (T6.5) and Refund Policy (R5) currently say it renews automatically and must be changed before publishing, unless recurring billing is built.
- **Paid tickets:** hosts add ticket types (name + price, ₦100 minimum, up to 8) in Create step 4 and in Edit, plus an optional **refund policy** shown before guests pay (`events.refund_note`; blank = Moona's Refund Policy). Before any paid type, the host adds a bank account at **Hosting → Get paid** (`/host/payouts`): Monnify checks the account name, we create a Monnify **sub-account**, and store only the sub-account code, bank, name and last 4 digits (`profiles.payout_*`, writable only by the server key). Guest flow: RSVP sheet shows the total (price × people) → registration saved as `status = 'unpaid'` (doesn't count as going; held 45 min in `event_counts.held` so a paying guest is never turned away) → Monnify checkout with `incomeSplitConfig`: host sub-account gets 95% (96.5% if the host has Pro) and **bears Monnify's processing charge** (`feeBearer: true, feePercentage: 100`, per the 22 Nov decision "applies on top"); Moona's fee stays in Sports DNA's main account → on payment the registration becomes `going`, `payment_status = paid`, and the pass is emailed. **Check in the sandbox** exactly what the host receives before going live.
- **Rules:** paid tickets are naira only (London events can't sell), can't be combined with "I'll approve each guest", ticket types with guests can't change price or be removed. The database enforces the bank-account rule (`guard_paid_tier`) and the ₦100 minimum.
- **Cancelling an event with paid tickets** emails support@moona.ng the list of paid references for refunds (made in the Monnify dashboard). The host's money has usually settled already: **how refunds are funded is a decision still open** (see the gap list).
- **Admin → Payments:** Monnify connection state (TEST or LIVE), totals (Boost, Pro, ticket sales, Moona's income) and the last 100 payments.
- **Retention:** unpaid holds deleted after a day; payment records kept 6 years, then deleted (`run_retention`).
- **Repeating events are switched off** in Create (v1.9): the database stores a series but guests can't see or choose sessions yet. Re-enable once the event page, RSVP and host views handle sessions.
- **Tested** (2 Dec) against a local PostgREST and a fake Monnify with the same endpoints: guest buys VIP (₦15,000, fee ₦750) → paid → pass; reload doesn't double-apply; full event refuses; failed payment frees the hold; webhook with a bad signature refused (401), good signature fulfils once; Boost and Pro (365 days, early price locked 2 years, early renewal → 730 days); payout validation and sub-account; database guards. **Not yet tested against Monnify's real sandbox**: do that first with the test keys.

## 9o. Terms, Refund Policy, agreeing, refunds, VAT (v1.10, 2 Dec 2026)
- **Legal pages are live in the app:** `/terms` and `/refunds`, text from the legal notices doc as decided by Beverley on 2 Dec. Shared constants in `lib/legal.ts` (`TERMS_VERSION`, `VAT_RATE`). If the Terms or Refund Policy change in a way people must accept again, bump `TERMS_VERSION`.
- **Agreeing before paying** (FCCPA and the FCCPC's draft Consumer Protection Regulations, reg. 4: continued use or silence isn't agreement): a tick box before every payment (`PayButton` for Boost and Pro; the RSVP sheet for tickets), before a host adds a bank account (seller terms), and at host sign-in. The server refuses a payment without it, and saves `payments.terms_version` / `profiles.payout_terms_version`.
- **Refund model (decided):** the host who sold a ticket owes its refund and pays it from their own account; Sports DNA never fronts refunds (Monnify's refund API only works for bank-transfer payments and takes money from Sports DNA's wallet). Hosts record refunds on the guest list (**Mark refunded**, full or part, which releases the place and emails the guest). Cancelling an event with paid tickets emails each paying guest ("Refund due… within 7 business days"), the host ("Refunds you owe") and support. Host and guest can't change payment fields through the API (`guard_rsvp_payment`).
- **Standard refund policy** (when the host writes none): full refund if cancelled by the host or by the guest 7+ days before; a reasonable charge capped at the host's actual loss under 7 days; none on death or hospitalisation; refunds within 7 business days. The RSVP sheet shows "Sold by <host>" and the policy before payment.
- **VAT:** all prices include 7.5% (decided). Boost and Pro buyers get a receipt email with the VAT split (`receiptEmail`); set `COMPANY_TIN` in Netlify to print the Tax ID. Admin → Payments shows the VAT inside Moona's income.
- **Sandbox vs live:** `profiles.payout_env` records which Monnify a host's sub-account was made on; a sandbox account is treated as not set once live keys are in, so hosts re-add it.
- **Monnify settlement** is described as "currently the same day" (Monnify docs: 10 PM same day for transfer, card and USSD).

## 9p. Events come off What's on when they start; RSVPs close when they end (v1.11 and v1.12, 4 Dec 2026)
- `events.ends_at` = start + duration, kept up to date by trigger `events_set_ends_at` (back-filled for existing events).
- **What's on** lists an event only until it **starts** (`starts_at > now()`, decided by Beverley on 4 Dec, v1.12). Before v1.11 the rule was "started less than 6 hours ago". The home page refreshes every minute. The event's own link keeps working while it runs, and guests can still RSVP until it ends.
- **After the end:** the event page says "This event has ended", hides Going/Maybe and the external ticket link; RSVPs and paid-ticket holds are refused by the server and by the database (`guard_rsvp_after_end`); a Boost can't be bought. Guests' passes still open.
- **Admin:** the approvals queue, Featured tab and the "On What's on now" / "Waiting for approval" counts ignore events that have started; the Boosts tab ignores events that have ended.
- Hosts still see their past events under Hosting, with their guest lists.

## 9q. Accounts, sign-out, moderation and site basics (v1.13, 4 Dec 2026)
- **Sign-in sessions now stay alive:** `proxy.ts` (Next 16's name for middleware) refreshes the Supabase session on every page. Without it, hosts and admins were left half signed-in after about an hour.
- **Sign out:** an **Account** button in the header for anyone signed in, and **Sign out** on Account, Hosting and Admin. It's a plain form posting to a server action (`app/account/actions.ts`).
- **Account page** (`/account`): email, name (used on receipts and as the default host name), plan, payout account, links; email change and account closure go through support (Terms T10).
- **Guests can cancel their own free place** from their pass page; paid tickets point to support for a refund.
- **Moderation** (Admin → Moderation): take an event down (status `removed`: hidden everywhere, link shows not found, host sees "Taken down by Moona" and the reason) or restore it; suspend or unsuspend a host by sign-in email (no new events, no ticket sales; existing events can still be edited or cancelled). Admins can now read and update profiles (RLS); payout fields stay server-only.
- **Site basics:** branded error pages (`app/error.tsx`, `app/global-error.tsx`), `robots.txt` (keeps passes, hosting, admin and payments out of search), `sitemap.xml` (upcoming approved public events), security headers (HSTS, no framing, nosniff, referrer policy), and a share picture for every event link (`app/e/[slug]/opengraph-image.tsx`; the host's flyer when there is one).

## 13. Change log

**Versions.** Each new set of files gets the next number: v1.0, v1.1, v1.2… The same number goes on the app code, design file, database setup, these notes and the handover note, so all files with one number belong together. Dated entries below are the detail; this list is the summary.
- **v1.13** (4 Dec 2026): sign out and an Account page; sessions kept alive (`proxy.ts`); guests cancel their own place; Admin → Moderation (take down events, suspend hosts); error pages, robots, sitemap, security headers, share pictures. See 9q.
- **v1.12** (4 Dec 2026): events now leave What's on when they start (not when they end); approvals and Featured ignore started events. See 9p.
- **v1.11** (4 Dec 2026): events come off What's on automatically when they end; RSVPs, ticket sales and Boosts close at the end; admin queues ignore ended events. See 9p.
- **v1.10** (2 Dec 2026): Terms of Use and Refund Policy published in the app; tick-to-agree before every payment, before adding a bank account and at sign-in; hosts record refunds; refund emails when a paid event is cancelled; VAT receipts; sandbox bank accounts don't carry over to live. See 9o.
- **v1.9** (2 Dec 2026): payments through Monnify: Event Boost, Moona Pro (with 30-day trial) and paid tickets with money going straight to hosts' banks; host bank account page; admin Payments tab; refund-policy field; repeating events switched off until guests can see sessions. See 9n.
- **v1.8** (2 Dec 2026): free hosts can no longer publish or save a guest limit over 100 without Pro or an Event Boost (screen, server and database); existing over-limit free events set to 100 once; Admin → Boosts to Boost an event by hand until online payment is live. See 9m.
- **v1.7** (1 Dec 2026): cities live on the site: Lagos, Abuja, Port Harcourt and Nairobi (city chips on Home, events per city, city and time zone in Create and Edit, celebration themes follow the city's country, Notify me for coming-soon cities). See 9l.
- **v1.6** (1 Dec 2026): admin dashboard at /admin with an Admin link in the header for admins: overview figures, listings, featured, partners (hand events over), celebrations (preview, move dates, switch off, add your own), cities (open/close, email the waitlist). See 9k.
- **v1.5** (28 Nov 2026): privacy notice gives Sports DNA's place of business as Lagos, Nigeria. The registered address is deliberately not published.
- **v1.4** (28 Nov 2026): privacy notice now shows Sports DNA Ltd's RC number (8323820, from the CAC certificate). Registered address still to come.
- **v1.3** (28 Nov 2026): edit and cancel events (guests emailed), ticket links to other sites, RSVP spam protection, privacy notice published at /privacy, daily retention job, contact email now support@moona.ng. See 9j.
- **v1.2** (28 Nov 2026): Create flow, Hosting and guest lists, admin listing approvals, celebration themes in the real app (Detty December from 1 Dec), and a database fix for who may set Pro/admin/Boost. See 9i.
- **v1.1** (24 Nov 2026): national days and local Mother's Day, Easter and Eid wording for Ghana, Kenya, Uganda, Tanzania and Egypt; per-country moon-date overrides; admin celebrations can target one country. See 9d.
- **v1.0** (24 Nov 2026): first numbered release. Includes everything below up to and including categories on What's on and the city-opening notes.

- 2026-11-24: Opening a city documented (admin live switch, waitlist announcement email, `city_waitlist.notified_at`). See 9b.
- 2026-11-24: Categories on What's on (Business, Learning, Social, Family) with filter chips; `events.category` with defaults from occasion; host can change it on public events. See 9h.
- 2026-11-24: Pan-African city switcher (West, East, North Africa; Accra, Nairobi, Kampala, Dar es Salaam, Cairo added as "coming soon"); city waitlist; national celebration days scoped to their country.
- 2026-11-22: Ticket fees set: 5% on the free plan, 3.5% on Pro (Pro previously advertised as 0%). Monnify processing charge applies on top.
- 2026-11-22: Retention decided: guest registrations six years after the event; host accounts six years after closure; payment records six years. Children's details still to decide (suggested 30 days after the event, given NDPA s.24 storage limitation). Build a scheduled clean-up job for each. NDPC registration as a data controller of major importance: Beverley handling.
- 2026-11-22: Repeating events made Pro only (wizard lock, Pro perks list, database trigger).
- 2026-11-22: Webinars follow the 100-guest free limit like every event (default limit 100; sample webinar 86 going).
- 2026-11-22: "Webinar" occasion added (public by default, so webinars appear in What's on); sample "AI and Your Contracts: Live Webinar".
- 2026-11-22: Moona logo stays on all shared invites for free hosts (own flyers included); Pro hosts can remove it per event.
- 2026-11-22: Moona logo added to shared link previews (posters and flyers), share images, confirmation emails and the invite sign-off.
- 2026-11-22: Email required on RSVP (WhatsApp optional) with confirmation emails via Resend; share buttons for WhatsApp, Email, Facebook, X, Threads (private events: one-to-one only); flyer upload for all hosts with a `flyers` storage bucket. Schema tested on Postgres 16 with stand-ins for Supabase auth and storage.
- 2026-11-21: schema.sql tested on Postgres 16 (with stand-ins for Supabase's auth schema): runs cleanly and is safe to run twice (every policy is dropped-if-exists first).
- 2026-11-21: Switched to Supabase's new publishable/secret API keys (legacy anon/service_role accepted as fallback).
- 2026-11-21: Correction: Boosted events also unlock the export and report for that event (Boost is paid). Server route checks Pro OR boosted.
- 2026-11-21: Guest list exports (copy, spreadsheet download) and guest reports made Pro only; locked Report tab for free hosts; server-side Pro check on the export route; Boost no longer includes exports.
- 2026-11-21: "Sleepover" occasion replaced by "Children's playdate" 🧸 (daytime, 3 hours, approval on, address hidden until approved, child consent box applies; counter "little friends coming").
- 2026-11-21: Moon redrawn sharp (full-resolution on 3x phone screens, crisp edge and day/night line, cached between pages) but deliberately stylised and smooth. **Design rule: never draw craters, holes, dot clusters or speckled textures anywhere in Moona** (moon, posters, patterns): they can trigger discomfort for some people, including trypophobia.
- 2026-11-21: Pro usual price set at ₦100,000 a year after the first 500; Detty December given a bold gold-glitter launch look.
- 2026-11-21: Admin "Add a celebration" form for custom one-off or yearly themes; `custom_celebrations` table.
- 2026-11-21: Islamic celebration dates now computed automatically (admin override only); "New Year, New You" (2–15 Jan) added.
- 2026-11-21: Celebration themes added (17 days incl. Ramadan, both Eids, Easter, Christmas, Independence, Women's/Men's/Children's Day); `celebration_dates` table for moon-sighted dates.
- 2026-11-21: Introductory Pro price limited to the first 500 subscribers; `claim_pro_price()` added.
- 2026-11-21: Early-subscriber Pro price fixed for two years; schema fields and Pro sheet wording added.
- 2026-11-21: Event Boost lowered to ₦10,000 per event.
- 2026-11-21: Moona Pro price set to ₦50,000 a year (introductory), replacing the suggested ₦200,000.
- 2026-11-21: Repeating events: move/cancel a single session, per-session door check-in with attendance count, weekly WhatsApp reminder (manual now; automatic needs WhatsApp Business Platform).
- 2026-11-21: Team training occasion (18th; pitch poster motif) and repeating events (weekly / every 2 weeks / monthly) added to prototype, schema and notes.
- 2026-11-21: Cities added to schema (Lagos live; Abuja, Port Harcourt, Enugu, Ibadan ready to switch on).
- 2026-11-21: Themed guest counters for all 17 occasions (moon waxes as the event fills); bespoke counters as a Moona Pro feature.
- 2026-11-21: Event Boost (₦20,000, one-off) and Moona Pro screens designed in the prototype (free-spots counter, 80% warning, Boost and Pro sheets); to be built in session 2 with Monnify checkout.
- 2026-11-21: Free plan capped at 100 guests per event; Moona Pro (annual) and Event Boost recorded; plan fields and guards added to schema; cap enforced on RSVP.
- 2026-11-21: Session 1 built. Admin groundwork added to schema (listing approval, featured, handover, is_admin). Name fixed as "Moona" (not "Moona AI"); domain moona.ng; owner Sports DNA Ltd; payments via Monnify.
