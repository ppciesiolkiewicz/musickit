# Account

Who is using the app, and what their role and permissions let them use: students, teachers and owners, and the few with permissions for /admin. People log in with a link or a
6-digit code we email them, or with Google. There are no passwords and no separate register form: `/login` is the one way in, and a
person with no account yet gets one straight away, with no plan, and is held on `/account/setup` until they give their
name (Google's is filled in) and choose a plan, with no payment; the three main sections send them there until then. Both are changed later on `/account`.
One plan is $0: **Free** (`FREE_PLAN_ID`), the open tools in full and the course, and nothing else (`Account.paidTools`
false). It is a card on setup beside Student, and a visitor who makes an account from a free-account cover on an open
tool is put on it at once and sent straight back to the tool (below). An account whose paid plan stops (a subscription
that ends, a Checkout left unfinished, a code plan past its days) falls back to Free instead of being held on setup. On a
paid page a free account sees the upgrade panel of `features/explore/PaidGuard` (pages split by `isFreeAccountPath` in
`src/lib/publicPaths.ts`), and on a paid tool under `/theory` a visitor and a free account get its preview (the top of the
page open); visitors see the covers of `features/explore/FreeCover`.

## Parts

- `model.ts`: `Role` (student, teacher, owner: the role the plan gives, `roleOnPlan`; an owner runs a school, can do all a teacher can and keeps the role on any plan), `Permission` (`dev`, `content`, `admin`, `notes`: which pages for building and running the app a person may open in production (`notes` opens none, only the Notes button), `users.permissions`, none implying another; `hasPermission`, checked by `features/devtools/server/access.ts`; `cleanPermissions`; set per person on /admin/admin/users; migration `0044_permissions` moved the old `admin` role to all three), `NEW_ACCOUNT_ROLE`
  (student: every account a person makes for themself starts as one; a teacher or owner is made one by us), `Account` (id, name, email, role, `taught`: on the `taught` plan, a student a teacher made), `FEATURES` (the parts
  of the app with the roles that may use them; every role gets every feature except `sharePlan` and `students` (having students, see `features/students`), for teachers and owners; the admin permission opens every feature) and `can(account, feature)`.
- `Account.paidTools` (`toAccount`; `can(account, "paidTools")`): false on Free and for a payer with no live subscription, true on every other plan, with payments off too; missing counts as true; no account and the admin permission always have it. Gating is client-side only.
- `plans.ts`: `FREE_PLAN_ID` (`free`: Free, $0, student, `enabled`, sorted first, migration `0062_free_plan`; in `FREE_PLAN_IDS`, so never Checkout; an ended code plan reads as it), `Plan` (a row of the `plans` table: name, the role it gives, a price in US cents a month (`monthCents`, paid monthly) and one a year (`yearCents`, paid yearly), a free trial (`trialDays`), students and `extraStudents` (extra active students a month, free: Solo 2, Music school 3, `0030_active_students`; see `features/students/model/places.ts`),
  AI autoplans a month, Batch, `enabled`, `sort`; every plan's autoplans and notes are written by one model, `SUBSCRIPTION_MODEL`, Haiku 5.5), `choosablePlans`
  (the enabled plans, plus the one the person is on even when turned off), `canChoose` (an enabled plan paid either way, or their own plan, even turned off, paid the other way), `roleOnPlan`, `Billing` (`"month" | "year"`) and the labels.
  Every plan can be paid monthly or yearly (migration `0013_yearly_and_monthly`, 2026-11-15): Student $9 a month or $27 a year,
  Teacher Basic $9 or $72, Pro $29 or $232, Unlimited $59 or $472 (a Teacher year is 8 months), each with 14 days free.
  Now (`0017_lower_prices_reuse_first`, 2026-11-15): Student $2.99 a month or $19 a year, Teacher Basic $5.99 or $48,
  Pro $14.99 or $120, Unlimited $79.99 or $640. Teacher Basic takes 15 students and Pro 50; Unlimited, any number, is
  priced well above Pro so that Pro's 50 reads as the one to take.
  Now (`0018_higher_prices_half_off_yearly`, 2026-11-15): Student $5.99 a month or $36 a year, Teacher Basic $11.99 or $72,
  Pro $29.99 or $180. A year is half of twelve months on each. Raised so that fewer accounts pay the fixed costs: 26
  Student accounts paid yearly, where 0017's prices took 50. Teacher Unlimited is deleted from the table (an account on it has no plan and
  chooses again on `/account/setup`): a price for any number of students read oddly beside Pro's 50.
  Open beta (`0021_open_beta_unlimited`, 2026-11-16): the app is free while we fix bugs. The plans, prices, trial and
  payment box stay as they are and choosing still records the plan, so we see who would pay for what; nothing is
  charged (`BETA_PLAN_LINE`, `ui/PlanPicker.tsx`).
  Teacher Unlimited is back, any number of students, with no price of its own: `pricedWithYou` (`plans.ts`, students
  null), $0 in its row, "Price set with you" on its card and in the payment box. Choosing it, on setup or `/account`, makes a `plan_requests`
  row (one a person, the first kept; `requestPlan` in the repo), which is who we write to; `contacted_at` is set by hand.
  `/account` says "You chose Teacher Unlimited on … We'll email you at … to set the price." while they are on it
  (`request` in `GET /api/account/plan`). It replaced the "More than 50 students?" message.
  The trial is 30 days on every plan (`0020_trial_30_days`, 2026-11-15; the column's default too), shown as "30-day free
  trial, cancel any time" (`trialLabel`).
  How a person pays is `users.billing` (accounts from before kept their plan's old period). The old single price,
  `plans.price_cents` and `plans.period`, is still in the table, unused and nullable, for the build before; drop it in a
  later migration. The free trial is shown, not kept: no trial start is stored and nothing ends it.
  The plans themselves are rows in the database, written by migration `0005_plans` and changed there; their prices and
  allowances come from *Plans* on /admin/dev/costs, which shows what each costs us. Rows once had `new_plan_percent`, the chance an autoplan was written new rather than
  taken from a `practice_plans` library; migrations `0010_lower_prices_more_reuse` to `0018_higher_prices_half_off_yearly` set
  prices on the strength of that reuse. Migration `0045_drop_practice_plans` dropped the column and the library. All of this is history: plans are now put together from the library by our own code, the app doesn't call an AI from the server, and /terms says so.
- Payments (`billing.ts`, `server/stripe.ts`, `server/paymentsEnabled.ts`), off unless `STRIPE_ENABLED=true` (2026-11-24).
- `server/permissions.ts`: `changePermissions`, behind `PATCH /api/admin/users` (the boxes on /admin/admin/users): a list of
  known permissions or nothing is written, and an admin can't take away their own admin permission.
  On: an account on a paid plan (`paidThroughCheckout`: not taught, a demo, or priced with you) must have a live
  Stripe subscription (trialing, active, past_due), else `Account.needsPayment` is true and the account is on Free (`paidTools` false, `needsSetup` false: nothing holds it). `/account/setup`'s Continue (Continue to payment) saves and opens Checkout (`POST /api/account/checkout`):
  card up front, the plan's trial once per account, `STRIPE_EARLY_COUPON` on every new subscription while it is set.
  Stripe returns to `GET /api/account/checkout/done`, which records the subscription at once; `POST /api/stripe/webhook`
  keeps status, plan and billing in step from the subscription as Stripe has it now (when the account's own subscription ends, `canceled`, `unpaid` or `incomplete_expired`, an account on a plan Checkout sells moves to Free in its row too, an owner staying owner; `payment_exempt` accounts, and one that has since moved to a plan that never takes payment (`isFreePlanId`: a code, an invite, a demo), keep their plan and role; an ended subscription that isn't the account's own, an older one cancelled late, changes nothing), fetched on each subscription event (events come in no set order and carry the subscription as it was: 2026-11-25, a late `trial_will_end` put a paid account back to trialing) (a price's metadata names its plan; prices are made from the plan rows on first
  use, keyed by plan, billing, currencies and amount; Australian dollars, tax included, and the same number in US dollars before sales tax; `STRIPE_MANAGED_PAYMENTS=true` makes Stripe the seller of record, collecting the tax itself). Every account with a plan before migration `0040_stripe_payments` is
  `payment_exempt`: it keeps that plan free, and `/account` offers it Pay for … on any paid plan; moving to another
  paid plan without paying, or starting to pay, ends the exemption. A subscriber changes plan, card or cancels in
  Stripe's billing portal (Manage billing, `POST /api/account/portal`); `choosePlan` refuses them a paid plan, and Free (they reach Free by cancelling).
  Each paid invoice is kept as an order in `payments` (webhook `invoice.paid`, `recordInvoice`): amount, currency, the plan and billing its price named, Stripe's reason, invoice number and link, when paid; one row per invoice, the trial's $0 first invoice included, kept when the account is deleted (`user_id` set null). Off, nothing here runs and the account has no payment fields.
- The account a booking makes (`features/booking`): a person who books a lesson signed out and whose email has no account gets one: role student, no plan, the terms recorded at booking (`TERMS_VERSIONS`, the time). It signs in by a single-use link mailed with the booking (token kind `booking`, 7 days, `/bookings/open`). Such an account is not held on `/account/setup` when it opens `/bookings` or `/book/...` (the login guard holds a no-plan account only on `APP_PLACES`). The token kinds `booking` and `availability` belong to the booking feature, not to the login flows here.
- `ui/signupEvents.ts`: the PostHog events of the way in, for a signup funnel (where people leave): `login_email_sent` / `login_email_failed`, `login_google_clicked`, `login_link_used` / `login_link_failed`, `login_code_used` / `login_code_failed`, then `account_setup_stopped` (`missing`: name, plan, terms, voice_care), `account_setup_failed` and `account_setup_completed` (plan, billing, taught, audience). Pageviews of `/login` and `/account/setup` are the steps between. No email, name or account id; PostHog is cookieless, so one visitor is one person for a day only, and a funnel over these uses a window of a day or less.
- `ui/SetupForm.tsx` (`/account/setup`): where an account with no plan (`Account.needsSetup`) stays. A teacher's student (`taught`) also stays until it has agreed to the terms (`terms_accepted_at`), and sees no Plan part: `setUpAccount` keeps it on the teacher's plan whatever is sent. Its name, labelled "First name or nickname" as on /account and /join (empty
  while it is only the email's stand-in, `emailName`; Google's first name filled in, `given_name` or the first word of `name`, so the full name is never saved) and a plan from the same list, none chosen for
  them, paid Monthly or Yearly (the switch beside the Plan heading), saved together by `POST /api/account/setup` with
  `{ name, planId, billing }` (`setUpAccount` in `server/auth.ts`: the plan and billing are checked before anything
  changes), then on to the page it was going to. Under the plans, `PaymentBox`: the chosen plan, its price, its free
  trial, and a dashed box where the card details will go. A placeholder: there is no payment provider yet, and the open beta charges nothing.
  The page renders it through `reminders/ui/SetupWithReminder`, which adds the daily reminder box first among the
  boxes (`boxes`) and `reminder` to the body (`extra`); this folder imports no feature.
  Last, under the email box, "I agree to the terms of use" (the words link to `/terms`, in a new tab): never ticked for
  them, and Continue needs it. Sent as `acceptTerms: true`; `setUpAccount` refuses anything else (`error: "terms"`) before
  it saves anything, and keeps `users.terms_accepted_at` and `users.terms_version` (migration `0029_terms_accepted`;
  a number since `0047_terms_version_number`): the version shown on `/terms` then (`TERMS_VERSIONS` in `terms.ts`,
  numbered, never edited: 1 the beta terms, 2 the paid terms, 3 and 4 the same with no early-price section (user, 2026-11-27: it is an offer, not a term), 5 and 6 the same with no price written in them (user, 2026-11-28: the pricing page and the checkout show it) a refund of the months left worked out from what was paid, a line on a free plan given by a code or an invite, and an account deleted by asking us, 7 and 8 the same with the looper's code open source under MIT and the amp models credited to TONE3000 (user, 2026-12-04), 9 and 10 the same with a section on the free account anyone can make, and an ended subscription or code plan becoming a free account where it used to keep every tool (2026-12-15); `termsVersion` picks by `STRIPE_ENABLED`, and the
  terms page shows the number and its date). An invite's setup (`joinWithInvite`) saves it the same way.
- The early price (`EARLY_OFFER` in `pricing.ts`): 50% off the monthly price of every plan, locked in while the person
  stays subscribed, for the first 20 schools and the first 500 students to sign up. It is for paying monthly only (user,
  2026-11-18, `earlyApplies`): a yearly price is shown and paid as it is, which is what twelve early months come to, so
  while a side's early price is open its cards show no "Save …" on Yearly. A plan priced with the school is half the
  monthly price agreed. It is not in /terms (user, 2026-11-27: an offer, like a coupon). The 20 are the founding partners (`src/lib/foundingOffer.ts` reads it): one picks any teacher
  plan, of any size, at 50% off (`FOUNDING_OFFER`; the old $360 AUD a year is gone). `src/lib/studentOffer.ts` reads the 500. Every page that quotes a
  price shows the early price beside the full one struck through, with the red `DiscountBadge` (`@/components/ui`): the
  plan cards on setup and `/account`, the line over them (`EarlyOffer`, by the side shown), `PaymentBox`, the home
  Pricing section, /kickstarter, the FAQ and the intro video. Shown only: the rows keep the full price.
  No count of places closes the early price on the plan cards or in Checkout (user, 2026-11-28): they follow
  `earlyPriceOn()` (`server/paymentsEnabled.ts`: always in the beta, and with payments on while `STRIPE_EARLY_COUPON` is
  set, so a card never shows a price Checkout won't charge), which `GET /api/account/plan` gives as `early`, the same
  answer for both sides. The plan cards, `EarlyOffer` and `PaymentBox` show the early price while it is on. How many
  places are taken, `earlyTaken()` (`server/earlyTaken.ts`, typed in by hand), is /kickstarter's alone: its countdown,
  through the page and `GET /api/early-price` (`{ schools, students: { taken, places }, open }`), and it drops its half
  price when the 20 have joined. The home Pricing section, the FAQ and the intro video read neither.
- `?for=teachers` (`TEACHER_SIGNUP` in `loginGuard.ts`, `/account/subscription?for=teachers`; an old `/account?for=` link is sent there): where every "Become a founding
  partner" on /kickstarter goes. Signed out, the login page says "Create your teacher account"; a new account's setup
  and `/account/subscription` open their plans on the Teachers side (`startAudience`'s `wanted`).
- `ui/EmailUpdates.tsx`: the marketing consent, "Email me news and offers". Unticked until the person ticks
  it: on setup (sent as `emailUpdates` with the rest) and in the Profile card on /account (saved as it changes, `PATCH
  /api/account` with `{ emailUpdates }`). Kept as `users.email_updates_at` (migration `0022_email_updates`), the time of
  the first yes, null when off; `Account.emailUpdates` is whether it is set. Nothing sends these emails yet.
  A Continue that can't go on marks what is missing (a red name field, a red ring round the plans, the terms box, each with its
  line) and scrolls the first of them into view and focuses it.
  The card is wide (`Card wide`): the plans sit side by side and wrap to one column on a phone. Each plan card has its
  own colour (`planHue`, by its place in the list, the same on `/account`; no rose or red, which mean an error).
- The plans are split by who they are for (`AudienceSwitch`, over the plans on setup and `/account`): Individual (the
  Student plan) and Teachers (every Teacher plan), opening on the side of the person's own plan, else Teachers for a
  teacher or owner. Only the shown side's plans can be picked. The Teacher plans are named Solo, Music school and
  Unlimited (`0024_plan_names`, 2026-11-17). The selling words on each card (who it is for, what it gives) and each
  side's line are in `ui/planPitch.ts`, by plan id; prices and allowances still come from the row.
- `ui/PlanPicker.tsx`: the Plan part of `/account` (and `PlanLines`, what a plan gives, shared with the setup page). `GET /api/account/plan` gives `{ plans, current, billing, request }`. The same Monthly/Yearly switch
  and plan cards as setup; picking another plan, or the other billing, shows `PaymentBox` (no trial line: the trial is for a
  new account) and a Move to … (or Pay monthly / Pay yearly) button, which `POST`s `{ planId, billing }` and moves the person
  at once, with no payment during the beta (`choosePlan` in `server/auth.ts`); the page reloads. Leaving a Teacher plan
  for Student says above the button that sharing plans goes.
  The Free card (`PLAN_PITCH.free`: the open tools in full and the course, never the practice plan) shows $0 with no "a year", no struck price, no trial and no daily-plans line; Continue on setup says Continue (Free is never `paidThroughCheckout`). For a live subscriber (`subscribed`) the Free card is disabled with a line: cancel in Manage billing, and the account moves to Free when the subscription ends. A lapsed payer (`needsPayment`) sees a line over the plans saying so, and Pay for … on its own plan (`offersCheckout` in `billing.ts`; `POST /api/account/checkout`), its way back since setup no longer holds it. Paying for the same plan the other way never changes the role.
- Teacher invites (`server/invites.ts`, table `teacher_invites`, migration `0032_teacher_invites`): a link we make on
  `/admin/admin/invites` and send a teacher, `/join/<token>` (`JOIN_PATH`, `joinHref` in `loginGuard.ts`). It puts the
  account that opens it on the Teacher Demo plan (`TEACHER_DEMO_PLAN_ID`: teacher, 2 students, 8 autoplans a month,
  free, `enabled` false), with the plan's role (an owner stays an owner). One invite, one account; the invite is found by
  its token's hash, and the token is kept too, so /admin/admin/invites can copy the link again. The page is public (`SHARED` in
  `src/lib/publicPaths.ts`) and stands in for /login: a visitor who isn't logged in sees the invite and logs in on it
  (`LinkForm` with `bare`, email and code or Google), and `pathAfterSignIn` sends a new account straight back to the
  invite, not to setup: `ui/JoinForm.tsx` joins it by itself, titled "Setting up your teacher account" with the plan
  shown, named from the invite's note (else its own name), terms agreed by logging in under the line saying so, email
  updates off. An account that is already set up presses Join as a teacher, since it leaves its plan. A student of a teacher (the
  `taught` plan) can't join. Routes: `GET/POST /api/join/<token>`; the admin's are `/api/admin/invites`.
- Personal invites: the same table, link and page, onto the Personal Demo plan (`PERSONAL_DEMO_PLAN_ID`, migration
  `0038_personal_demo_plan`: student, free, `enabled` false). `makeInvite(deps, note, "personal")`; the invite's kind is
  read from its plan's role (`kindOf`), and the GET says it (`kind`). A new account doesn't join by itself: it sets up on
  the page (`ui/JoinSetup.tsx`: name, email updates, the voice-care box, `ui/VoiceCare.tsx`, shared with setup, whose notes are on their own public page, `/voice-care`; terms agreed by logging in), then joins and
  goes to /plan. A set-up account presses Join. A teacher who joins becomes a student (an owner stays an owner).
  `inviteEmail(link, kind)` has the words for each.
- Invite permissions (migration `0054_invite_permissions`, `teacher_invites.permissions`): either kind of invite may
  also carry any of `dev`, `content`, `admin`, `notes`, ticked on /admin/admin/invites and listed on its row. Joining adds them
  to what the account has (`setPermissions`, never removing one); joining again changes nothing. The POST checks them
  with `cleanPermissions` and refuses an unknown one (400). Join codes carry none.
- Join codes (`JOIN_CODES` in `server/invites.ts`, 2026-11-25): a word in place of a token in a `/join/<code>` link,
  for a place we list the app. `INDIEAPPCIRCLE` (`/join/INDIEAPPCIRCLE`, any case) puts the account on the IndieAppCircle
  plan (`INDIEAPPCIRCLE_PLAN_ID`, id `indieappcircle-student`: student, free, `enabled` false, migration
  `0057_indieappcircle_teacher`) for 60 days,
  with no Stripe even with payments on (`FREE_PLAN_IDS`). The same page and flow as a personal invite (a teacher who
  joins becomes a student), with "Free for 60 days" in place of a year (`days` in the GET). Opening the link stores nothing; joining makes the person their own
  one-use invite noted `INDIEAPPCIRCLE` and claims it, so /admin/admin/invites lists who joined with it. Once per
  account: joining again on the plan changes nothing; after it ended the page says so ("ended") and sends them to
  choose a plan. The end is `users.plan_ends_at`, set only by a code and cleared by any other plan change; past it
  `onPlanNow` (`billing.ts`) treats the account as on Free (`FREE_PLAN_ID`), so it is not held on setup, and the
  ended plan isn't offered or kept. A new code is one line in `JOIN_CODES` (and a plan row if it needs its own).
  The first IndieAppCircle row (id `indieappcircle`, 0049) is now IndieAppCircle-Teacher (`INDIEAPPCIRCLE_TEACHER_PLAN_ID`:
  teacher, 15 students, free): 0057 kept the teachers on it and moved everyone else to the new row. It is the code's
  `earlierPlanIds`, so a teacher on it still reads the code as theirs.
- A free sign-up from a cover (`FREE_SIGNUP_PARAM` `account=free` in `next`; `freeSignupHref`, `asksForFree`, `withoutFreeMark` in `loginGuard.ts`): `next` carries the mark through the mailed link or code and Google's state, nothing new in transport. `startSession` puts only a NEWLY created account on the Free plan (terms agreed with `termsVersion` first, then month, plan's role, email updates off; if the terms aren't recorded the account stays planless and setup asks for them), returns `next` without the mark and `SignedIn.free` true, so `pathAfterSignIn` goes straight back (no setup). An existing account is left as it is (its plan, or setup with no plan). `/login` shows the terms line under the form when `asksForFree(next)`. The code and link routes answer `free: true`, and the client fires `free_account_created` (`tool`: the path, no query) in `signupEvents.ts`; `free_cover_clicked` is the cover's own event (`features/explore/FreeCover`). Google's callback redirects server-side, so a Google sign-up does not fire `free_account_created` yet.
- `loginGuard.ts` also has `loginWords(next)`: the login page's heading and line, "Create your account or log in to view" when `next` is a plan invite (`/plan/invite/…`), else the usual.
- `loginGuard.ts` + `ui/LoginGuard.tsx`: the client half of the login wall (mounted in the root layout), which also keeps an account with no plan out of the three main sections until `/account/setup`. The server half
  is `src/proxy.ts`, which only checks that the session cookie is there (and, for a shared note's page load, asks the share's
  public API through `src/lib/sharedNoteGone.ts`, so a stopped link is answered with 404 before the page streams: a clear 404
  only, 2 s at most, failing open); both read the public paths from
  `src/lib/publicPaths.ts` (public: the marketing pages, the demos, the Practice page (`/practice`) and the open tools (`OPEN_TOOLS`: scales, chords, CAGED, tuner, metronome, looper; see `features/explore`), the course (`/course`), logging in, and a shared note at `/notes/shared/<id>`).
  A free account is not held by this guard: which pages it may use is `isFreeAccountPath` in the same file, read by
  `features/explore/PaidGuard` (also in the root layout), which lays the upgrade panel over a paid page.
  The guard catches a stale cookie, and keeps a gated page's URL hash (which the server never sees, such as
  `/admin/content/stories#<story>`) across logging in.
- `AccountStore.ts`: `current()` and `signOut()`, all a page needs.
- `serverAccountStore.ts`: the real store, over `/api/auth`. `accountsOpen()` says whether the site has accounts at all. The session is read once per page (`sessionReader`), shared by every `useAccount()`; with the hint cookie, only a 200 answers it (`{ account: null }` is signed out), and a network error or any other answer is asked again after 2, 5, 15, 30 s (`readSession`), the page waiting meanwhile. `pageAccountId()` is the id the page loaded for; `accountHeaders(extra)` adds it as `X-Account-Id` to every request that changes the account or its data (the data clients take it through `userData/client/accountHeader.ts`, since this folder imports no feature), and `isAccountChanged(status, body)` / `ACCOUNT_CHANGED_WORDS` read the server's 409 `account-changed` ("Another account is logged in now. Reload the page, then try again.").
- `useAccount.tsx`: `useAccount()` gives `{ account, loaded, can }`. It asks the real session (the page's one shared read), and nothing at all when
  there is no session cookie.
- `ui/`: the screens. `LinkForm` (`/login`), `ConfirmLink` (`/login/confirm`), `AccountNav` (the side menu of
  the account pages, all titled Your account: Profile `/account`, Subscription `/account/subscription`, and Booking, a
  teacher's `/booking` or everyone else's `/bookings`; tabs over the page on a narrow screen), `AccountPanel`
  (`/account`, Profile: the open-beta line with a Send feedback link (to `/feedback`) across the top; under it who is logged in (initial, name, email, role), then cards: Name, About you for a teacher (the page passes `booking/ui/AboutEditor`: photo, bio, styles, levels, tags), Emails, and Account with Log out and Delete account; Delete account opens a contact form, source `delete-account`, with the email and the message filled in, and for a subscriber a line pointing to Manage billing on Subscription; there is no `DELETE /api/account` since 2026-11-28 (user): we delete the account on /admin/admin/users, after cancelling any subscription in Stripe; /terms and /privacy promise it here), `SubscriptionPanel` (`/account/subscription`: the Plan card, `PlanPicker`, plans side by side, with Manage billing), `AccountLink` (the corner of the top nav: Log in, or the name with a
  menu of Your account, Send feedback and Log out, opened on hover or a tap).
- The Send feedback page is `/feedback` in `src/features/messages` (`FEEDBACK_HREF`): each send starts a new thread with us, answered in its Messages tab (the nav's chat icon opens it). `/account#feedback` sends people there.
- `server/`: sign-in itself, server only.
  - `auth.ts`: the rules, with no HTTP and no SQL in them: `requestEmailLink`, `openEmailLink`, `openEmailCode`, `googleSignIn`,
    `startName`, `pathAfterSignIn`, `setUpAccount`, `sessionAccount`, `signOut`, `rename`.
  - `repo.ts`: what those rules need from storage. `repo.drizzle.ts` is Postgres, `repo.memory.ts` is for tests.
  - `publicPlans.ts`: the plans anyone can choose, for a public page. The Pricing section of `/` and `/schools` reads it (rebuilt at most once an hour), so the home pages show the same rows as `/admin/dev/kickstarter/teachers` and `/admin/dev/costs`. Null with no database or no answer in 8 seconds: the section then shows no number and says so.
  - `http.ts`: cookies, the same-site check, `auth()` (null when there is no database), `requestAccount(req)`.
  - `google.ts`: the Google code flow with PKCE. `mail.ts`: the email with the link and the code, sent through Resend.
- `emailHtml.ts`: the look every email shares (`emailPage`, `row`), with no server code, and the teacher invite email (`inviteEmail`), which /admin/admin/invites copies for us to send by hand.

The tables are in `src/lib/db/schema.ts` and the migrations in `/drizzle`.

## The flows

| | |
| --- | --- |
| Email | `/login`: email → `POST /api/auth/email-link` mails a link and a code → either `/login/confirm?token=`, whose script calls `POST /api/auth/email-link/confirm`, or the code typed on `/login` → `POST /api/auth/email-code`. An email with an account is signed in; one without gets an account named from the email, is signed in, and goes to `/account/setup` for its name and plan. |
| Google | `GET /api/auth/google/start` → Google → `GET /api/auth/google/callback`. A known Google id, or a Google-verified email that has an account, logs in. A new person gets an account with Google's name, is signed in, and goes to `/account/setup` to keep the name and choose a plan. |
| Session | `GET /api/auth/session` → `{ account }`. `POST /api/auth/logout`. |
| Account | `PATCH /api/account` (name), `DELETE /api/account`. Both go through `signedIn` (`userData/server/http.ts`), so a page open for another account than the session's gets 409 `account-changed` and never renames or deletes the account logged in now; `send()` in `ui/parts.tsx` sends `X-Account-Id`, and `errorOf` shows the reload line. |

Things that are on purpose:

- **The mailed link does nothing alone.** It opens a page whose script spends the token, with no button to press. Mail
  programs fetch links to scan them; a plain fetch runs no script, so it can't use the link up. (A scanner that runs
  the page's script would; then the person asks for a new link or types the code.)
- **A new account has no plan, and can't use the app until it chooses one.** Signing in stays one step; the account is
  made with Google's name or the email before the @, and `users.plan_id` null (migration `0012_new_accounts_choose_plan`;
  accounts from before it kept Student). While it is null, `Account.needsSetup` is true: `pathAfterSignIn` sends every
  sign-in to `/account/setup?next=…` (`setupHref`, `loginGuard.ts`), and `ui/LoginGuard` sends the app's three places
  there (Practice plan, Interactive notes, Practice: `APP_PLACES` in `src/lib/appPlaces.ts`), keeping the page as `next`.
  Every other page stays open: the landing pages, the FAQ, `/account`. It is held in the browser only: the API routes don't refuse
  an account with no plan, which is a student meanwhile.
- **Only hashes are stored.** The session cookie and every link carry a random token; the database holds its SHA-256
  (a teacher invite keeps its token too, for /admin/admin/invites).
  A code is stored as the SHA-256 of the email and the code.
- **The link and the code are one proof.** They are the same row: using one spends the other. The code works on the
  page that asked for it, so it logs in there even when the email was read on a phone.
- **A code takes 5 tries**, right or wrong, counted before it is compared, so guesses sent at once can't pass the
  limit. With 10 emails a day, that is 50 guesses a day at a million codes.
- **Two cookies.** `mk_session` (hidden from scripts) is the session. `mk_in` only tells the page that a session
  exists, so a visitor's page never asks the server who they are. The server never trusts `mk_in`.
- **The answer to "email me a link" never says whether the email has an account.**
- **A role comes with a plan.** A new account is a student with no plan until it chooses one on `/account/setup`. Choosing a Teacher plan there or on `/account` makes a student a teacher, and choosing Student makes a teacher a student again; an owner or an admin is set by us and keeps that role on any plan. A plan turned off (`enabled = false`) can't be chosen, but whoever is on it keeps it. Logging in again, by link or
  Google, never changes the name or role of an account.
- **The old addresses still work.** `/register` and `/register/teacher` go to `/login`, `/register/finish` to
  `/login` (`next.config.ts`).
- **Emails are limited**: one to an address a minute (`RESEND_WAIT`; the log-in page counts it down on "Send a new email"), 3 in 15 minutes, 10 in a day. A link and its code live 1 hour, a session a
  year from its last use, so a person who comes back now and then is never logged out.

## Setting it up

Local, once:

```
npm run db:up        # Postgres in Docker, port 5433
npm run db:migrate   # make the tables
```

and `DATABASE_URL=postgres://musickit:musickit@localhost:5433/musickit` in `.env.local`. Without `RESEND_API_KEY`,
development mails nothing: the link is shown on the page and printed in the server log. When Resend refuses the mail
(or can't be reached), development shows the link the same way with Resend's reason, and every environment logs the
reason (`[auth] the log-in email ... was not sent`). Each try at Resend gives up after 8 s and a timeout, a lost connection, a 429 or a 5xx is tried once more with the same `Idempotency-Key` (`MAIL_TIMEOUT`, `MAIL_TRIES`), so one email is never sent twice. The page itself gives up on any account request after 30 s (`SEND_TIMEOUT` in `ui/parts.tsx`) and shows the error under the form. An `AUTH_URL` that isn't an http(s) address is ignored. `.env.example` lists the rest
(`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_URL`, `AUTH_FROM_EMAIL`).

`npm run db:unplan` takes the account set in its package.json script off its plan (plan_id null; a teacher becomes a student, an owner stays
one), so it is held on `/account/setup` again: for trying the setup page. Same localhost rule as `db:wipe`.

`npm run db:seed-fake` fills a local database with made-up accounts (`scripts/db-seed-fake.ts`, names from
`@faker-js/faker`, the same every run): an owner, teachers with 2 to 6 students each (made with `addStudent`, then a first
week with `makeWeek` when the library is seeded), and students on their own, one of them before setup. A teacher's
student who opened their link started 1 to 4 weeks ago and gets better week by week: the persona's answers with one or
two weak topics a level or two lower, a week made at a time, each one's past days rated (climbing from about 3 stars to
5, the weak topics from 1.5 to 4) with day-timer time before the next week is composed from them, and the teacher moving
a few sliders up before each next week. `-- --no-progress` leaves that out. Every email ends in `@seed.musickit.test`; each run deletes the last run's accounts first, and `-- --wipe` only deletes them.
`-- --teachers N --solo N --seed N` change the numbers. It refuses a database that isn't on this machine unless you pass
`-- --allow-remote`. Log in as one by its email.

`npm run db:wipe` deletes every row in a local database: accounts, sessions and saved data. The tables and the
migration record stay. It refuses a database that isn't on localhost unless you pass `-- --yes-really`.

A changed table: edit `src/lib/db/schema.ts`, then `npm run db:generate` and `npm run db:migrate`. Commit the new file
in `/drizzle`. Production: set `DATABASE_URL` (and run `db:migrate` against it) before the deploy; the site reads at
build time whether it has accounts.

## Without a database

No `DATABASE_URL` means no accounts: the nav shows no Log in, `/login` says accounts aren't open, and the routes answer
503. `useAccount()` gives `account: null`, the local person, who can use everything. This is how the site ran before.

## Not here yet

- The plan page's Share plan asks `can("sharePlan")` (Share, or Upgrade to Teacher account), and the share rules (`userData/server/shares.ts`) ask `can(account, "sharePlan")` again on the server.
- Plans aren't paid for yet (the open beta): the payment box is a placeholder, and the free trial isn't started, counted or ended. Practice plans are unlimited on every plan: they are put together by our own code with no AI, so no screen, FAQ line or term shows an allowance (2026-11-18). `autoplansPerMonth` stays on the row, unused, for /admin/dev/costs (`allowanceLabel`); the column goes with the code rename (Rebrand3). A teacher plan's students are counted as active students a month (`studentsLabel`, `ACTIVE_STUDENTS_LINE`; enforced in features/students).
- Schools are not modelled. A teacher's students are: a `teacher_students` row links a teacher to a student account (`addStudent`, `studentsOf`, `studentLink`, `teacherOf`, `markClaimed` on `AuthRepo`; one teacher a student); the student's account is on the `taught` plan (`TAUGHT_PLAN_ID`, free, not `enabled`, so no one chooses it; `Account.taught`) and signs in the first time with a `claim` token (`TokenKind`, stored as a hash, used once). Any sign-in of an account on the `taught` plan (`startSession`: the email link or code, Google, the claim) records the link as claimed the first time (`markClaimed`), so a student who logs in the normal way no longer shows as "Not opened yet". The rules and routes are in `features/students`.
- Links are limited per email only, not per network address.
