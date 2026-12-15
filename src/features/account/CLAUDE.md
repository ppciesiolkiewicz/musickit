# Account: rules

- **Ask through `useAccount()`.** A screen that splits by role calls `can("<feature>")`; it never compares roles
  itself, never reads the account keys in localStorage and never reads the cookies. A new split is one entry in
  `FEATURES` (`model.ts`). One feature reads the plan, not the role: `can("paidTools")` reads `Account.paidTools`,
  worked out on the server by `toAccount` (false on Free and for a payer with no live subscription; true on every other
  plan, comped ones too, with accounts off, and for the admin permission). Nothing on a screen compares plan ids, and
  no API refuses a free account: the gate is client-side (`features/explore/PaidGuard`, `FreeCover`).
- **The app needs a login; every role gets nearly all of it.** Which pages a visitor may open is one list,
  `src/lib/publicPaths.ts`, read by the proxy (`src/proxy.ts`), `ui/LoginGuard` and the nav. Nothing is gated when
  accounts are off. A teacher gets the same app as a student, plus sharing a plan as an invite (`sharePlan`: teachers and owners). With no
  account (`can(null, …)`, accounts off) everything is allowed, which is safe for `sharePlan` because there is no database to share from.
- **A signed-in person's data is on the server; device setup stays in the browser.** Plans, progress, notes, about me and
  videos belong to the account (`features/userData`, `features/videos`). Theme, audio devices, tool knobs and the other
  device keys stay in the browser. Old browser data was dropped with no import (2026-11-15), so don't write a carry-over.
  Without accounts (no database) the local source still keeps everything in the browser. Log out
  reloads the page, so no in-memory store can send under another account's cookie.
- **The rules of sign-in live in `server/auth.ts`, and stay pure.** No `Request`, no cookie and no SQL there: they take
  `AuthDeps` (the repo, the clock, the token maker). A route in `app/api/auth` reads the request, calls one of them and
  turns the result into cookies. A new rule gets a test in `server/auth.test.ts` over `repo.memory.ts`.
- **A new query is a method on `AuthRepo`**, written in both `repo.drizzle.ts` and `repo.memory.ts`.
- **Every route that changes something starts with `auth()` and `sameOrigin(req)`**, and finds the person with
  `requestAccount(deps, req)`. Never trust an id or an email from the request body for who is asking.
- **A plan is a database row.** Prices, allowances and `enabled` live in the `plans` table; the AI model is not per plan: every plan uses `SUBSCRIPTION_MODEL` (`plans.ts`); a screen shows
  what `GET /api/account/plan` gives and never writes a price of its own. The plan's role comes with it (`roleOnPlan`).
- **A teacher's student is a normal account on the `taught` plan** (`TAUGHT_PLAN_ID`: free, `enabled` false, so no one
  chooses it; `Account.taught`), linked by a `teacher_students` row (`addStudent`, `studentsOf`, `studentLink`,
  `teacherOf`, `markClaimed` on `AuthRepo`). A student has one teacher. It sets up once, like any account, but with no plan to pick: name, boxes and terms (`needsSetup` until the terms are agreed; `setUpAccount` never moves it off `taught`). `startSession` marks a taught account's link claimed on any sign-in (a failure there is logged, never stops the sign-in). Anything that reaches a student's data checks the
  link on the server first; never trust a student id from a request. `students` in `FEATURES` is for teachers and owners, and anyone with the admin permission.
- **The Teacher Demo and Personal Demo plans come only from an invite.** `teacher-demo` and `personal-demo` are `enabled` false; `joinWithInvite`
  (`server/invites.ts`) is the one way onto it, never `canChoose`. A teacher invite's page (`/join/<token>`) is public: it logs a
  visitor in itself (the terms line sits under its log-in form) and sets a new account up itself, joining with no second
  step (name from the invite's note, terms agreed), so `pathAfterSignIn` doesn't send it to `/account/setup`. A personal
  invite sets a new account up on the page instead (`JoinSetup`), never on `/account/setup`, which would make it pick a plan.
  Its GET shows the invite's note (who it is for) to anyone with the link, except once someone else has used it.
- **A join code (`JOIN_CODES`) is the one way onto the IndieAppCircle plan**, once per account, for its days. Every check of an
  account's plan goes through `onPlanNow` (or `toAccount`, with the rule's `deps.now()`), so an ended plan reads as Free (`FREE_PLAN_ID`).
- **A token is stored as its hash, used once, and never logged** (exceptions: the development log-in link is logged;
  a teacher invite also keeps its token, so /admin/admin/invites can copy the link again: it puts someone on a free demo
  plan, once, and only admins can read it. An invite may also carry permissions, which `joinWithInvite` adds to the
  account that joins and never takes away; its link is then worth as much as those permissions).
- **Where to go next is checked with `safeNext`**, wherever it comes from. Never redirect to a raw `next`.
- **`server/` is server only.** Nothing in `ui/` or any client file imports from it; pages (server components) may.
- **This folder imports no feature.** Plan, progress, dev tools and the site nav import it.
- The words on these screens follow "Words about the app" in `teaching-voice`: Log in, Log out, Create account, the
  same on every screen. One exception (user, 2026-11-19): the teacher invite (`ui/JoinForm.tsx`) is warmer and
  excited, with confetti (`@/components/confetti`) and "You're in!", since it's the moment a teacher says yes. A second
  (user, 2026-12-15): the sign-up panels (the free-account covers, `SignUpCorner` and `SignUpEnd` in `features/explore`,
  the Free plan card, the upgrade panel `PaidGuard`) are marketing copy: warmer and more persuasive, but still plain and
  short, with no exclamation marks, no fake urgency and no invented numbers. A cover always says "This tool is available
  with a free account", and its button is Create free account.
