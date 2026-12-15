# Free Account Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A $0 Free plan that a visitor gets in one step from a blurred cover on the open tools, which opens the covered parts; paid-only pages show an upgrade panel to a free account; a lapsed payer drops to Free.

**Architecture:** A `free` plan row and a server-worked `Account.paidTools` field (false only on Free) that `can("paidTools")` reads. Sign-up from a cover marks `next` with `?account=free`; `startSession` puts a newly created account on Free with terms agreed and skips setup. Visitor covers (`FreeCover`) and the signed-in upgrade gate (`PaidGuard`) live in `features/explore`, which may import account; account imports no feature.

**Tech Stack:** Next.js (repo's version: read `node_modules/next/dist/docs/` before touching routing/layout), TypeScript, Drizzle/Postgres, `node --test` via tsx, PostHog (cookieless).

**Spec:** `docs/superpowers/specs/2026-12-15-free-account-design.md`

## Global Constraints

- Work on main; commit with `scripts/commit.sh "msg" <paths>` naming only changed files. Never `git add/commit/stash`. Check `git status` before editing a file; leave files others changed.
- `src/features/account/CLAUDE.md` rules: `server/auth.ts` stays pure, tested over `repo.memory.ts`; a new query is a method on `AuthRepo` in both repos; `safeNext` on every `next`; `ui/` never imports `server/`; account imports no feature.
- Plan id `free`, name "Free", role student, `month_cents` 0, `year_cents` 0, `trial_days` 0, `enabled` true, sorted first.
- Free pages for a free account: `OPEN_TOOLS`, `OPEN_COURSE`, `/account/*`, `/feedback`, `SHARED` paths, `/plan/invite/*`, `/bookings`, `/practice` (hub). Paid: `/plan` (not `/plan/invite`), `/theory/*` not in `OPEN_TOOLS`, `/teachers/studio`, `/note`, `/creator`, `/cheatsheet`.
- `paidTools` true: every plan except `free`, comped plans included; no account / accounts off; admin permission.
- Gating is client-side only. No API refuses a free account.
- The tuner and the course get no cover.
- Covered content stays rendered in the HTML (blurred, `inert`/`aria-hidden`), never removed.
- No cover or upgrade panel flashes before the session read is done (`useVisitor()` / `loaded`).
- Copy: load `design:ux-copy` and `teaching-voice` ("Words about the app") before writing any string. User asked for marketing copy on the sign-up panels: warmer and persuasive, but plain, short, no exclamation marks, no fake urgency, no invented numbers. Exact line required on a cover: "This tool is available with a free account". Report every string old → new. Don't replace "More practice tools and daily practice plan" (user's wording) without showing the user the new line.
- PostHog events carry no email, name or account id.
- Prelaunch DB: no backfill scripts.
- After each task: that feature's tests, `npx tsc --noEmit 2>&1 | grep -v '^.next/'`, eslint on changed files.

## Review Focus

1. **Existing account signs in from a cover** (email or Google, already has a plan, or has none): must not be moved to Free; goes to `next` (or setup when no plan) as today. Test in Task 3.
2. **Paying subscriber whose webhook sends `past_due`**: still live, keeps paid plan and `paidTools`. Only `canceled`, `unpaid`, `incomplete_expired` move them to Free. Test in Task 4.
3. **`?account=free` on a `next` that already has a query or hash** (`/theory/scales?key=d#x`): marker read and stripped without losing the rest. Test in Task 3.
4. **Teacher's student on `taught` opening `/plan/invite/…` or `/plan`**: `paidTools` true, never sees the upgrade panel. Test in Task 2.
5. **Ended IndieAppCircle code plan**: reads as Free (`paidTools` false, `needsSetup` false), and `/join/INDIEAPPCIRCLE` still says "ended". Test in Task 1.

---

### Task 1: The Free plan row

**Files:**
- Create: `drizzle/0062_free_plan.sql` (via `npm run db:generate` custom, or hand-written with its snapshot/journal entry the way 0057 was)
- Modify: `src/features/account/plans.ts` (add `FREE_PLAN_ID`), `src/features/account/billing.ts` (`FREE_PLAN_IDS`, `onPlanNow`)
- Modify: `src/features/account/server/repo.memory.ts` (seed the row where memory plans are listed)
- Test: `src/features/account/billing.test.ts` (create if absent; else the existing test that covers `onPlanNow`), `src/features/account/server/invites.test.ts`

**Interfaces:**
- Produces: `export const FREE_PLAN_ID = "free"` in `plans.ts`; `isFreePlanId("free") === true`; `onPlanNow(u, now)` returns `planId: FREE_PLAN_ID` (not null) once `plan_ends_at` passed.

- [ ] **Step 1: Failing tests**

```ts
test("free plan never goes through Checkout", () => {
  assert.equal(isFreePlanId(FREE_PLAN_ID), true);
  assert.equal(mustPay({ planId: FREE_PLAN_ID, paymentExempt: false, subscriptionStatus: null }, true), false);
});
test("an ended code plan reads as Free", () => {
  const u = { planId: INDIEAPPCIRCLE_PLAN_ID, planEndsAt: new Date("2026-01-01") };
  assert.equal(onPlanNow(u, new Date("2026-02-01")).planId, FREE_PLAN_ID);
});
```
Plus in `invites.test.ts`: joining `INDIEAPPCIRCLE` after it ended still answers "ended" (adjust the check there to use `planEnded`, not `planId === null`, if it reads the latter).

- [ ] **Step 2:** Run `npx tsx --test src/features/account/*.test.ts src/features/account/server/*.test.ts` → the new tests FAIL.
- [ ] **Step 3:** Add `FREE_PLAN_ID`, put it in `FREE_PLAN_IDS`, change `onPlanNow` to use it. Write the migration: `INSERT INTO "plans" (...) VALUES ('free','Free','student',0,0,0,0,0,0,false,true,<lower than every sort>) ON CONFLICT DO NOTHING;` (read current `sort` values first). Add the row to the memory repo. Update every caller that reads `onPlanNow(...).planId === null` as "ended" (grep `onPlanNow`) so setup/choosePlan still work.
- [ ] **Step 4:** Tests PASS; `npm run db:migrate` against the local Docker DB (check `.env.local` `DATABASE_URL` is localhost first; it may be Supabase).
- [ ] **Step 5:** Commit `feat(account): Free plan row`.

### Task 2: `Account.paidTools`, and lapsed payers on Free

**Files:**
- Modify: `src/features/account/model.ts` (`Account.paidTools`, `can`, `Feature`), `src/features/account/server/auth.ts` (`toAccount`)
- Test: `src/features/account/server/auth.test.ts`, `src/features/account/model.test.ts` (or existing model test)

**Interfaces:**
- Produces: `Account.paidTools: boolean` (optional in stored data; treat missing as true). `can(account, "paidTools")`: true for `null`, for admin permission, else `account.paidTools !== false`. Update `model.ts`'s doc comment: `can` reads this one plan-derived field.
- `toAccount`: on `free` → `paidTools` false. `mustPay` true → `paidTools` false, `needsSetup` false (was true), `needsPayment` true kept.

- [ ] **Step 1: Failing tests**

```ts
test("Free account: set up, no paid tools", () => {
  const a = toAccount(row({ planId: "free" }), true, now);
  assert.equal(a.needsSetup, false); assert.equal(a.paidTools, false);
});
test("paid plan with no live subscription drops to Free", () => {
  const a = toAccount(row({ planId: "student", subscriptionStatus: "canceled" }), true, now);
  assert.deepEqual([a.needsSetup, a.needsPayment, a.paidTools], [false, true, false]);
});
test("taught and comped plans keep paid tools", () => {
  for (const planId of ["taught", "personal-demo", "indieappcircle-student", "teacher-unlimited"])
    assert.equal(toAccount(row({ planId, termsAcceptedAt: now }), true, now).paidTools, true);
});
test("can(paidTools)", () => {
  assert.equal(can(null, "paidTools"), true);
  assert.equal(can({ ...acct, paidTools: false }, "paidTools"), false);
  assert.equal(can({ ...acct, paidTools: false, permissions: ["admin"] }, "paidTools"), true);
});
```
(`row`, `acct`, `now`: use the helpers `auth.test.ts` already has.)

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Check `SetupForm.tsx`'s use of `needsPayment` still makes sense now that a lapsed payer isn't sent to setup (it sends to Checkout when they choose a paid plan there; keep that).
- [ ] **Step 4:** Tests PASS; tsc clean.
- [ ] **Step 5:** Commit `feat(account): paidTools; a lapsed payer is on Free`.

### Task 3: Sign up from a cover → Free, straight back

**Files:**
- Modify: `src/features/account/loginGuard.ts` (`FREE_SIGNUP`, `asksForFree`, `withoutFreeMark`, `loginWords`), `src/features/account/server/auth.ts` (`startSession` or `emailProven`/`googleSignIn`, `pathAfterSignIn`), `src/features/account/server/repo.ts` + both repos if a new method is needed, `src/features/account/ui/LinkForm.tsx` (terms line when `asksForFree(next)`), `src/features/account/ui/signupEvents.ts`
- Test: `src/features/account/server/auth.test.ts`, `src/features/account/loginGuard.test.ts`

**Interfaces:**
- Produces in `loginGuard.ts`: `export const FREE_SIGNUP_PARAM = "account"` / value `"free"`; `freeSignupHref(pathAndQuery: string): string` (adds `account=free`, keeps hash after it); `asksForFree(next: string | null): boolean`; `withoutFreeMark(next: string): string`.
- `startSession(..., created)`: when `created && asksForFree(next)`: `movePlan` to Free (billing "month", role student), `acceptTerms(termsVersion(...))`, email updates untouched (off). Returned `next` is `withoutFreeMark(next)`. `pathAfterSignIn` then goes straight to it (account not `needsSetup`).
- `SignupEvent` adds `"free_cover_clicked"` and `"free_account_created"` (props: `tool`, `part`).

- [ ] **Step 1: Failing tests**

```ts
test("new account from a cover: Free, terms agreed, straight back", async () => {
  const r = await openEmailCode(deps, { email: "new@example.com", code }, null); // token made with next "/theory/caged?account=free"
  assert.equal(r!.account.paidTools, false);
  assert.equal(r!.account.needsSetup, false);
  assert.equal(pathAfterSignIn(r!), "/theory/caged");
  assert.ok((await repo.userByEmail("new@example.com"))!.termsAcceptedAt);
});
test("existing account from a cover keeps its plan", ...);           // planId "student" stays; path "/theory/caged"
test("existing account with no plan from a cover goes to setup", ...); // setupHref("/theory/caged")
test("Google new account from a cover is on Free", ...);
test("free mark kept with other query and hash", () => {
  assert.equal(withoutFreeMark("/theory/scales?key=d&account=free"), "/theory/scales?key=d");
  assert.equal(asksForFree(freeSignupHref("/theory/scales?key=d")), true);
});
test("login words for a free sign-up", () => assert.match(loginWords("/tuner?account=free").title, /free account/i));
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. The `/login` form for a free sign-up shows the terms line under it (copy the JoinForm pattern: "By creating an account you agree to the terms of use", link `/terms` in a new tab; final wording from the copy skills). Fire `free_account_created` client-side when the page lands with a new free account (the login result's `created`, as the existing funnel does). The `loginWords` title/intro are written in Task 8; put placeholder strings that the test matches and mark them for Task 8.
- [ ] **Step 4:** Tests PASS.
- [ ] **Step 5:** Commit `feat(account): sign up from a cover puts a new account on Free`.

### Task 4: Webhook moves an ended subscription to Free

**Files:**
- Modify: `src/features/account/server/stripe.ts` (`syncSubscription`)
- Test: `src/features/account/server/payments.test.ts`

**Interfaces:**
- Consumes: `FREE_PLAN_ID`, `repo.setUserPlan(id, planId, billing, role, now)`.
- When the synced subscription is the user's current one and its status is `canceled`, `unpaid` or `incomplete_expired`, and the user is not `paymentExempt`: `setUserPlan(user.id, FREE_PLAN_ID, "month", roleOnPlan(user.role, freePlan))` (an owner stays owner).

- [ ] **Step 1: Failing tests**: `canceled` → planId `free`, role student; `past_due` → plan unchanged; an older cancelled subscription while a newer one is live → unchanged; exempt account → unchanged.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(account): an ended subscription moves the account to Free`.

### Task 5: Free card on setup and subscription

**Files:**
- Modify: `src/features/account/ui/planPitch.ts` (`PLAN_PITCH.free`), `src/features/account/ui/SetupForm.tsx`, `src/features/account/ui/PlanPicker.tsx`, `src/features/account/ui/SubscriptionPanel.tsx`

- Free card on the Individual side, first. No price struck through, no trial line, no `PaymentBox`, Continue says Continue (not "Continue to payment").
- A live subscriber sees the Free card disabled with a line: cancel in Manage billing, and the account moves to Free when the subscription ends.
- An account with `needsPayment` (lapsed) sees a line over the plans on `/account/subscription` saying their subscription ended and they're on Free.
- Pitch and lines written in Task 8; use clear placeholders now.

- [ ] **Step 1:** Implement; tests for any pure helper touched (e.g. which cards show `PaymentBox`) in `src/features/account/*.test.ts`.
- [ ] **Step 2:** Check on the dev server: `/account/setup` (use `npm run db:unplan` on a local account), `/account/subscription`. Signed-in walk per memory: scratch server on 127.0.0.1:3107 with the local DB, never localhost.
- [ ] **Step 3:** Commit `feat(account): Free card on setup and subscription`.

### Task 6: Free pages, upgrade gate, practice hub locks

**Files:**
- Modify: `src/lib/publicPaths.ts` (`isFreeAccountPath`)
- Create: `src/features/explore/PaidGuard.tsx`; export from `src/features/explore/index.ts`
- Modify: `src/app/layout.tsx` (mount `PaidGuard` beside `LoginGuard`), `src/features/practice/PracticeTiles.tsx` (lock on paid tiles)
- Test: `src/lib/publicPaths.test.ts` (create or extend)

**Interfaces:**
- `isFreeAccountPath(path: string): boolean` per the Global Constraints list.
- `PaidGuard`: when `loaded && account && !can("paidTools") && !isFreeAccountPath(path)`, render the upgrade panel in place of the page content (a fixed full-content panel over `main`, with a button to `/account/subscription`); else null. Read `node_modules/next/dist/docs/` on layouts before choosing how it covers the page.

- [ ] **Step 1: Failing tests**

```ts
for (const p of ["/theory/scales/dorian/d", "/tuner", "/course/1/x", "/account/subscription", "/feedback", "/plan/invite/abc", "/bookings", "/practice", "/notes/shared/x", "/join/x"]) assert.equal(isFreeAccountPath(p), true, p);
for (const p of ["/plan", "/plan/today", "/theory/ears", "/teachers/studio", "/note/x", "/creator", "/cheatsheet"]) assert.equal(isFreeAccountPath(p), false, p);
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5:** On the dev server as a Free account: `/plan` and `/theory/ears` show the panel, `/theory/caged` and `/practice` don't, no flash on load; as a Student account nothing changes.
- [ ] **Step 6:** Commit `feat(explore): upgrade panel for a free account on paid pages`.

### Task 7: The covers on the open tools

**Files:**
- Create: `src/features/explore/FreeCover.tsx`; export from `index.ts`
- Modify: the scale detail page (`src/app/theory/scales/[slug]/[key]/page.tsx` or the component it renders the chords and positions with), `src/components/chordKit/ChordKit.tsx` (key/mode chords and progressions), `src/components/chordKit/CagedExplorer.tsx` + `src/app/theory/caged/page.tsx` (arpeggio/scale/pentatonic boxes, `NeighboursView`), `src/features/instruments/jam/JamPage.tsx` (drums and bass)

**Interfaces:**
- `FreeCover({ tool, part, title, children }: { tool: string; part: string; title: string; children: ReactNode })`: for a visitor (`useVisitor()`), renders children blurred, `inert`, `aria-hidden`, with a panel on top: `title`, the line "This tool is available with a free account", **Create free account** (`freeSignupHref(path + search)`, fires `free_cover_clicked` {tool, part}), one small line to `/account/subscription` about paid plans. Otherwise renders children as they are. `components/` may not import features: if a cover point is inside `src/components/chordKit`, pass a `cover` render prop / slot from the page instead of importing `FreeCover` there.

- [ ] **Step 1:** Wrap each part in the spec's table. If a part can't be split cleanly where the table says, stop and ask the user. Don't guess.
- [ ] **Step 2:** Dev server, signed out: each of the four tools shows its cover over only the named part, the rest works; `/tuner` and `/course` unchanged; view source still contains the covered text; signed in, no cover and no flash.
- [ ] **Step 3:** Commit `feat(explore): free-account covers on the open tools`.

### Task 8: Copy

**Files:** `FreeCover.tsx`, `PaidGuard.tsx`, `VisitorSignUp.tsx` (`SignUpCorner`: lead with "Create free account"; `SignUpEnd`: free now + paid adds), `loginGuard.ts` (`loginWords` for a free sign-up), `LinkForm.tsx` terms line, `planPitch.ts` (`free`), `SetupForm.tsx` / `PlanPicker.tsx` / `SubscriptionPanel.tsx` lines from Task 5.

- [ ] **Step 1:** Load `design:ux-copy` and `teaching-voice`. Write every string from the Global Constraints copy rule.
- [ ] **Step 2:** Show the user the new `SignUpEnd` line beside "More practice tools and daily practice plan" before replacing it.
- [ ] **Step 3:** Dev server read-through of every changed screen.
- [ ] **Step 4:** Commit `copy(account): free account wording`. Report strings old → new.

### Task 9: Terms, docs, final check

**Files:** `src/app/terms` / `src/features/account/terms.ts` (only if needed), `src/features/account/README.md`, `src/features/account/CLAUDE.md`, `src/features/explore/README.md`, `docs/db/schema.dbml` (memory: offer to update the DB schema artifact)

- [ ] **Step 1:** Read `/terms`. If it doesn't cover a free plan anyone can choose, add a new `TERMS_VERSIONS` entry (never edit an old one) and say so to the user.
- [ ] **Step 2:** READMEs: the Free plan, `paidTools`, the cover flow, lapsed → Free, `isFreeAccountPath`, `PaidGuard`, `FreeCover`. CLAUDE.md (account): `can` reads `paidTools`; the marketing-copy exception for the sign-up panels (user, 2026-12-15) beside the invite exception.
- [ ] **Step 3:** `npm test`, tsc, eslint on all changed files; full walk on the dev server as visitor, new free account (email and Google), Student account, lapsed account.
- [ ] **Step 4:** Commit `docs(account): free account`.
