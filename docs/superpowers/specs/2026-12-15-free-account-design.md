# Free account — design

Date: 2026-12-15. Status: draft for approval.

## Why

More sign-ups. Today a visitor can use the open tools (`OPEN_TOOLS` in `src/lib/publicPaths.ts`) in full and the only
account on offer is a paid plan with a trial, so there is little reason to make one. A free account gives a reason: the
open tools keep most of what they do, but part of each is covered and opened by a free account. Signing up should be one
step and land the person back on the tool.

Success: more accounts made from the open tool pages (the existing PostHog signup funnel, `ui/signupEvents.ts`, plus the
cover's own events below).

## Goals

- A **Free** plan: $0, no trial, no Stripe, student role.
- On each open tool, part of the page is **covered** for a visitor: still on the page (blurred, so search engines read
  it and the visitor sees what they'd get), with a panel on top that sells the free account.
- A visitor who signs up from a cover goes **straight back to the tool**, on the Free plan, without the plan cards.
- A free account uses the open tools in full and the course. Everything else stays on the paid plans.

## Non-goals

- No change to visitor-facing pages that need a paid plan (they already ask for a login). (User: "your call"; builder's
  call recorded below.)
- No server-side refusal of paid features for a free account. The gate stays client-side, as the no-plan gate is today
  (`ui/LoginGuard`); the API routes don't check plans now and won't start here.
- No new tools opened, none closed.
- No change to pricing of the paid plans.

## Anti-goals

- A full-screen wall or a modal on the open tools. The page must stay useful to a visitor; most of each tool stays open.
- Covering anything on the tuner. It is the most-searched page ("free online guitar tuner"), and a half-covered tuner
  reads as broken.
- Removing the covered content from the HTML. It must still render (SEO).
- A signed-in player ever seeing the cover flash before the session read is done (same rule as `useVisitor()`).

## What gets covered (agreed with the user)

| Tool | Open to a visitor | Covered |
| --- | --- | --- |
| Scales (`/theory/scales`, `/theory/scales/[slug]/[key]`) | The scale list in every key; each scale's notes and degrees | Each scale's chords and positions on the neck |
| Chords (`/theory/chords`) | Chord search, open chords, movable shapes | Chords of a key or mode, and progressions |
| CAGED (`/theory/caged`) | The five shapes in any key | The arpeggio, scale and pentatonic boxes, and shape neighbours |
| Metronome & drone (`/theory/metronome-drone`) | Click and drone | Drums and bass |
| Tuner (`/tuner`) | Everything | Nothing |
| Course (`/course`) | Unchanged | Nothing |

The builder finds where each covered part is drawn (e.g. `NeighboursView` and the boxes in `CagedExplorer`, the band in
`JamPage`, the key/progression parts of `ChordKit`, the chords and positions sections of the scale detail page) and
wraps it; a tool that can't split cleanly where the table says is raised with the user, not guessed.

## How it works

### The Free plan

- A new `plans` row by migration (next number after `0061`): id `free`, name "Free", role student, `monthCents` 0,
  `yearCents` 0, `trialDays` 0, `enabled` true, sorted first.
- Added to `FREE_PLAN_IDS` (`billing.ts`), so it never needs Stripe with payments on.
- Shown as a card on the Individual side of `/account/setup` and `/account/subscription`, beside Student, with its own
  pitch in `ui/planPitch.ts`. No price struck through, no trial line, no `PaymentBox` (nothing to pay).
- A free account is set up (`needsSetup` false), so `ui/LoginGuard` no longer holds it out of the three places.
- `FEATURES`/`can()` know roles only, and Free and Student share the student role. So the server works out a field on
  `Account`, `paidTools` (false only on the Free plan, true on every other plan, the comped ones too: taught, demos,
  IndieAppCircle, teacher-unlimited; true with no account / accounts off and for the admin permission), and
  `can("paidTools")` reads it. `model.ts`'s comment is updated to say `can` reads this one plan-derived field.
  Nothing compares plan ids on a screen.

### Falling back to Free (user, 2026-12-15)

- An account on a paid plan that stops paying (a cancelled subscription, a trial that ended unpaid, a Checkout left
  unfinished) drops to Free and keeps the open tools, instead of being held on `/account/setup`. Today `mustPay` /
  `toAccount` set `needsPayment` and `needsSetup` for it; that changes to: treated as on Free (`paidTools` false), with
  an upgrade line on `/account/subscription` saying why ("Your subscription ended…", wording to be written).
- The webhook's subscription-deleted path moves the account to the `free` plan row, so the database says what the
  screen shows. An unfinished first Checkout is worked out the same way at read time; the builder picks whether it also
  writes `free` to the row.
- A subscriber can't pick Free on `/account/subscription` directly: they cancel in Stripe's portal (Manage billing),
  as now, and drop to Free when the subscription ends. The Free card says so for them.
- A code plan that ended (`plan_ends_at`, IndieAppCircle) drops to Free too, rather than no plan.

### Signing up from a cover

- The cover's button goes to `/login` with `next` = the tool page and a marker that it is a free sign-up (e.g.
  `?free=1` carried on `next`, or a separate param like `TEACHER_SIGNUP`'s `for=`). The login page's heading reads as a
  free account ("Create your free account"), via `loginWords`.
- A **new** account made through that flow is put on the Free plan at sign-in and goes straight to `next`, skipping
  `/account/setup`. Precedent: the teacher invite (`joinWithInvite`, `JoinForm`), which sets up a new account itself.
  - Name: Google's first name, else the email's stand-in (`startName`); changed later on `/account`.
  - Terms: agreed by logging in, with the line under the login form saying so, as the invite does; recorded with the
    current `TERMS_VERSIONS` and time.
  - Email updates off. The voice-care box is not asked (it is a setup-page box; a free account can tick it later if
    `/account` offers it; builder checks).
  - The daily reminder box from setup is not asked.
- An **existing** account that logs in from a cover goes to `next` as today (and to setup if it has no plan, as today).
- A visitor who makes an account any other way (home page, `/login` directly) goes through `/account/setup` as now,
  where Free is one of the cards.

### A free account on a paid-only page

- The three places (`APP_PLACES`) and the locked tools under `/theory` etc. are open to a free account by the guard. On a
  page that needs `paidTools`, a free account sees an upgrade panel in place of the tool: what the paid plan adds and a
  button to `/account/subscription`. One component, used by every such page (or by the guard for the paths, builder's
  choice).
- Which pages count as free: `OPEN_TOOLS`, the course (`OPEN_COURSE`), `/account/*`, `/feedback`, and every page
  reached by someone else's link or for booking (`SHARED` in `publicPaths.ts`, `/plan/invite/…`, `/bookings`). The
  paid pages are the app's own tools and places: `/plan` (but not `/plan/invite`), the tools under `/theory` not in
  `OPEN_TOOLS`, `/teachers/studio`, `/note`, `/creator`, `/cheatsheet`.
- `/practice` (the hub) stays open to a free account: the open tools' tiles work, the paid ones show a lock and lead to
  the upgrade panel.
- The nav is unchanged for a free account.

### The visitor's copy

All words go through `design:ux-copy` and "Words about the app" in `teaching-voice` (AGENTS.md). The user asked for
**marketing copy** here: these panels sell, so they may be warmer and more persuasive than the rest of the app's
interface copy, but still plain, short, with no exclamation marks, no fake urgency and no invented numbers. Record that
exception in `src/features/account/CLAUDE.md` beside the invite one.

- **Cover panel** (on a covered part of a free-account tool): a headline that names what is under it, the line "This
  tool is available with a free account", a **Create free account** button, and one small line under it pointing to the
  paid plans ("Want a daily practice plan? See plans" — wording to be written).
- **`SignUpCorner`** (title row of each open tool): leads with the free account ("Create free account").
- **`SignUpEnd`** (end of each open tool, the course, `/explore`): the general pitch, covering both — what a free
  account opens now, and what a paid plan adds (daily practice plan, every tool). Replaces the user's current line
  "More practice tools and daily practice plan" only if the new copy keeps its meaning; that line is the user's own
  wording (README of `features/explore`), so show them the new one.
- The upgrade panel on paid-only pages (signed-in free account).

Report every string changed, old → new.

### Analytics

Cookieless PostHog events, no ids: `free_cover_clicked` (tool, which cover), `free_account_created` (tool it came from).
The existing funnel events stay.

## Constraints

- Follow `src/features/account/CLAUDE.md`: rules in `server/auth.ts` stay pure with tests over `repo.memory.ts`; a new
  query is a method on `AuthRepo` in both repos; `safeNext` for every `next`; `server/` never imported by `ui/`.
- `src/features/explore` and `src/features/account` READMEs and CLAUDE.md files updated in the same commits.
- Terms: check whether `/terms` must mention a free plan (it already has "a free plan given by a code or an invite");
  if a new terms version is needed, add one, never edit an old one.
- Prelaunch: the DB can be reset; no backfill.
- Commit with `scripts/commit.sh`, naming only changed paths.

## Decided by the user

- Free account exists; it unlocks the covered parts of the open tools.
- Visitors keep most of each tool; part is covered and asks for a free account.
- The split in the table above.
- After signing up from a cover: straight back to the tool, no plan cards.
- Copy is marketing copy.
- An account that stops paying drops to Free.

## Builder's calls (Claude's, not agreed)

- Paid-only pages for visitors stay as they are.
- Tuner fully open.
- Covered parts blurred and kept in the HTML, not removed.
- The cover pitches free first, with one small line to the paid plans.
- Free plan id `free`, feature name `paidTools`, event names above.
- Client-side gating only.
- `paidTools` as a server-worked field on `Account`; comped plans count as paid.
- Subscribers reach Free by cancelling in Stripe, not by a Free button; an ended code plan drops to Free too.
- Free pages list (shared links, invites, bookings, account pages stay open; `/practice` hub open with locks).

## Left to the builder

- Exact component structure of the cover (`FreeCover` wrapping children, likely in `features/explore`).
- How the free-sign-up marker travels through `/login`, Google's callback and the email link.
- Blur style, within the existing panel look (`metal-panel`, sky accent of `SignUpEnd`).
