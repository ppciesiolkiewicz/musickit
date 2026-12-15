# Admin

`/admin` is a hub (`src/app/admin/page.tsx`) over three parts: `/admin/admin` (running the app: the overview, the health checks, messages, users, invites, class invites, paid lessons;
the `admin` permission), `/admin/content` (the tools for writing lessons; the `content` permission; its pages and frame live in `src/features/devtools`) and `/admin/dev` (the tools for building
the app: the prompt, player data, the code; the `dev` permission; `src/features/devtools`). The hub opens to any of the
three permissions and shows a card for each part the viewer may open (`hub.ts`). Open in development, and in production to a signed-in account with the permission
(`users.permissions`). Old URLs (`/admin/messages`, `/dev/messages`, the old `/dev` pages and so on) redirect: `src/features/devtools/moves.ts`,
read by `next.config.ts`. Rules: `CLAUDE.md`.

## Where each part lives

- `registry.ts`: the pages, read by the `/admin/admin` index (`src/app/admin/admin/page.tsx`) and the tabs.
- `hub.ts`: the hub's cards and `hubSections(open)`.
- `AdminShell.tsx`, `AdminNav.tsx`: the page frame and its tabs, with links back to the hub and over to `/admin/content` and `/admin/dev`, each only when the viewer may open it.
- `server/reads.ts`: what the overview and the health page read from the database (`adminFacts`, `libraryFacts`): accounts
  and plans through `AuthRepo`, the rest as a few plain selects across accounts that no repo has. Read-only, with a 20s limit.
- `overview/model.ts` (pure: `overview`, `money`, `weekOf`) and `overview/OverviewView.tsx`: the overview's numbers and its cards.
- `health/model.ts` (pure: one function a check, `healthChecks`, `SETTINGS`) and `health/HealthView.tsx`: the checks and their rows.
- `messages/MessagesInbox.tsx`: the inbox.
- `invites/InvitesAdmin.tsx`: invites (teacher and personal).
- `classInvites/ClassInvitesAdmin.tsx` and `classInvites/email.ts` (pure: the email, its default words, `bookingUrl`), over `server/classInvites.ts`: the free class invite.
- `actions/`: the buttons that change something from a read-only page: `RowActions.tsx` (the health rows), `RefundButton.tsx` (Transactions and the health page), `call.ts` (their fetch, with a 30 s limit). Their Stripe work is `server/stripeActions.ts` (`checkWithStripe`, `refundPayment`).
- `src/app/admin/admin/users/page.tsx`: the users list, a server page over `listUsers`, `listSessionTimes`, `listPlans` and `listInvites` on `AuthRepo` (each account's plan, and the invite or join code it came through, counted per join code above the table),
  `listPlanSummaries` on `UserDataRepo` and `listAll` on `ReminderRepo`, drawn by `users/UsersTable.tsx`.
- `src/app/admin/admin/users/[id]/page.tsx`: one account's page, a server page over `userById` on `AuthRepo` and the plan
  document as stored (`getDoc`), laid out by `users/userPlans.ts` (pure: `userPlans`, `allComments`) and drawn by
  `users/UserDetail.tsx`. `users/Answers.tsx` draws a questionnaire's answers, here and in the list's fold.
- `src/app/admin/admin/transactions/page.tsx`: Transactions, over `transactionFacts` (`server/reads.ts`: paid invoices joined to their account, the plans, each account's plan), counted by `transactions` (`transactions/model.ts`, pure) and drawn by `transactions/TransactionsView.tsx`: paid invoices newest first (trial $0 left out), totals by currency, and accounts per plan.
- `users/PermissionTicks.tsx`: one person's Dev, Content, Admin and Notes boxes on the users list; `users/messages.ts` holds what it says when a save fails.
- `users/DeleteUser.tsx`: Delete on a users row and its question; `users/deleteLines.ts` turns the count of what goes into its lines.
- Routes: `src/app/api/admin/messages`, `src/app/api/admin/invites`, `src/app/api/admin/class-invites` (GET the accounts and the last words, POST send), `src/app/api/admin/stripe-check` (POST Check with Stripe), `src/app/api/admin/payments/[id]/refund` (POST Refund), `src/app/api/admin/users` (PATCH a person's permissions), `src/app/api/admin/users/[id]` (GET what deleting the account takes, DELETE it), `src/app/api/admin/bookings` (GET the paid lessons) and `src/app/api/admin/bookings/[id]/refunded` (POST Mark refunded).
- Paid lessons (`/admin/admin/bookings`) is drawn by the booking feature (`features/booking/ui/AdminBookings.tsx`, its words in `ADMIN_WORDS`); its registry entry reads those words.

## Overview (`/admin/admin/overview`)

The business at a glance, read-only, counted by `overview(facts, now)` from the rows `adminFacts` reads. Five cards:

- **Accounts**: all, new in the last 7 and 30 days, still in setup (no plan chosen: `plan_id` null), by role, by plan.
- **Money**: subscriptions by Stripe status (Trialing, Active, Past due, Cancelled always, any other status as Stripe
  writes it); subscription payments (`payments`) summed by currency for the last 30 days and all time, without a trial's
  invoice of 0; paid lessons (`bookings` and `booking_purchases` with `paid_at`): sold, sold in the last 30 days, what
  was paid, refund owed, refunded.
- **Use**: accounts seen in the last 7 and 30 days (the newest `sessions.last_seen_at`), accounts that practiced (the
  newest `progress_entries` or `plan_day_times` row), accounts whose plan document holds a running plan; and the inbox:
  open threads and those waiting for our reply (open, the sender wrote last).
- **Teachers**: how many, how many have students, students with a teacher, and the 10 teachers with the most students,
  each linked to their account page.
- **Sign-ups by week**: new accounts in each of the last 12 weeks (a week starts on Monday, UTC), as bars.

Each number carries `data-stat="<name>"`, which the e2e spec reads.

## Health (`/admin/admin/health`)

Checks that the app is in shape. Each is one row: OK, Warning or Problem (`data-level` ok, warn, fail), what
it found, what to do, and the rows it found (the first 20), linked to the account's page where there is one. A flagged
row carries the buttons that deal with it (`RowAction`, drawn by `actions/RowActions.tsx`):

- `setup`: Send class invite (opens Class invites with the account ticked).
- `past-due` and `customer-no-status`: Check with Stripe (`checkWithStripe`: the customer's newest subscription through
  `syncSubscription` and its paid invoices through `recordInvoice`, as the webhook would have) and Open in Stripe (the
  test dashboard when `STRIPE_SECRET_KEY` is a test key).
- `payments-no-user`: Refund, as on Transactions. A refunded payment drops off the check.
- `messages`: Close.
`healthChecks` runs them in this order:

| Check (`data-check`) | Flags | Level |
| --- | --- | --- |
| `setup` | accounts with no plan more than 7 days after signing up | Warning |
| `past-due` | subscriptions `past_due` or `unpaid` | Problem |
| `customer-no-status` | a Stripe customer and no subscription status | Warning |
| `payments-no-user` | payments with no account (a deleted account's stay, so an old one needs nothing) | Warning |
| `messages` | open threads where the sender wrote last, more than 2 days ago; links to the thread in Messages | Warning |
| `reminders` | reminders on, set more than 3 days ago, with no email in 3 days | Warning; Problem when no reminder at all has sent in 3 days (the run has stopped) |
| `library` | the seed files (`curatedBlocks`, as `db:seed-blocks` reads them) against the curated blocks and choices stored | Problem when a seed exercise or choice is missing or a file doesn't parse; Warning when the database only has extras |
| `settings` | the server's settings by name (`SETTINGS`): set or not, never a value | Problem in production, Warning elsewhere, when one the app needs is missing; the Stripe keys are needed once `STRIPE_ENABLED` is true |

A reminder with no email is often right: a player with nothing left to practice that day gets none (`planWantsReminder`).
The cron keeps no log of its runs, so the check reads `reminders.sent_on` alone.

## Transactions: Refund

Each paid invoice has Refund. It asks first, with "Also cancel the subscription" ticked, then `refundPayment` finds the
invoice's payment in Stripe (`invoicePayments`), refunds it in full (an idempotency key per invoice, so it refunds once),
sets `payments.refunded_at`, and when asked cancels the subscription at once and syncs it. The row then says
"Refunded" and the date. The totals still count a refunded payment.

## Class invites (`/admin/admin/class-invites`)

Emails a free music class, booked on our Calendly page (`CALENDLY_CLASS_BOOKING_URL`, an https address; listed under
Server settings on the health page), to the accounts ticked. The page shows the booking link, the words to edit
(subject, message, the last line for an account with a subscription and the one for everyone else), and a preview of
the email as either gets it (`classInviteEmail`, the same code that sends). The words start from the last send (the
defaults, `DEFAULT_CLASS_TEXT`, before the first). A subscriber is `trialing`, `active`, `past_due` or `unpaid`: Stripe
may still charge them, so their last line offers to cancel and refund.

Send asks first, then emails each account through Resend (`sendClassInvites`, at most 50 at a time), replies going to
`CONTACT_TO_EMAIL`, and keeps a `class_invites` row per email sent with the words. The list shows each account's
subscription status, News and offers, and the days it was invited. Any account can be sent to: News and offers is shown,
not enforced. A failed send stays ticked and says why.

## Users (`/admin/admin/users`)

Every account, newest first: name, email, role, its permissions, its consents, the day it was made, when it was last seen,
and how many plans it holds (its own, the running one and earlier ones, plus any a teacher gave). The consents are three
boxes the admin can't change: Terms of use (`termsAcceptedAt`), News and offers (`emailUpdatesAt`) and Daily reminder
(`listAll` on `ReminderRepo`, ticked when on). Under each row a fold opens on its last log-in, the consents' dates and
versions, the reminder's time, zone and last send, then its latest questionnaire answers: areas, minutes a day and how
many times it answered, then each topic's picked line, voice, keys, styles and notes, in the questionnaire's own words.

The fold's line also counts the comments there are to read ("2 comments": the questionnaire's notes and the comments on
the plans, `comments` on `PlanSummary`). The name, and "Questionnaires, plans and comments" in the fold, open the
account's own page.

### One account (`/admin/admin/users/<id>`)

Read-only, for reading what a player and their teacher told us. An id with no account is a 404. Three parts:

- **Comments**: every comment in one list. The player's notes in the questionnaire, then each plan's: the teacher's
  comment on a week they made (written for our team; the player never sees it), the player's notes on a week
  (`StoredPlan.feedback`, which no screen writes now), and the why of a whole-plan review. Reviews were dropped on
  2026-11-18 (the `plan_reviews` table too), so a review shows only for a document not saved since: a save drops it.
- **Questionnaire**: the latest answers in full, then every earlier finished questionnaire by date. The history keeps
  the topic lines only (`AnswersEntry`), so styles and notes are those of the latest answers.
- **Plans**: every plan, newest start first: the player's own, a week from their teacher, a shared plan. Each with how
  many exercises are rated, its comments, an old review's stars, and under Ratings each rated exercise with its stars.

Log-in times come from `sessions`: the newest `created_at` and `last_seen_at` over all the account's browsers.
`last_seen_at` moves at most once a day, and logging out deletes the session, so an account logged out everywhere
shows a dash.

Permissions (`dev`, `content`, `admin`, `notes`, see `features/account/model.ts`) are ticked in place and saved at once with
`PATCH /api/admin/users` (`changePermissions` in `features/account/server/permissions.ts`). A failed save puts the boxes
back and says so under them. An admin can't untick their own Admin, so the last admin can't lock everyone out; in
development a signed-in person without Admin may change their own row, and with no login there is no "own" row.

Delete, on every row but your own, asks first: it lists what goes with the account, counted (`GET /api/admin/users/<id>`,
`userFootprint` on `AuthRepo`), what stays (their students' accounts, which lose their teacher; payment records, with no
account on them), and warns when their Stripe subscription is still live, since deleting doesn't cancel it. Delete
account deletes it all in one step (`adminDeleteUser` in `features/account/server/adminDelete.ts`, `purgeUser`): the
account and everything the database cascades, plus the invites they joined with and the email links for their email,
which the player's own Delete account leaves. Then their video files. Plan counts and answers are summed up in the database from the `plan` document, which is never loaded
whole.

## Messages (`/admin/admin/messages`)

Our inbox for `src/features/messages` (`messages/MessagesInbox.tsx`, over `GET/POST/PATCH /api/admin/messages`):
threads from signed-in users (the Send feedback page and its Messages tab) and contact form messages, newest first,
filtered Open / Closed / All. Opening one shows every message with where it was sent from (path, headings, the text
they had selected) and marks it read on our side; reply, or Close / Reopen. A contact message from a visitor (tagged
"contact") has no reply box, only an email link. `?thread=<id>` opens one; the email we get about a message links there.
In production an admin answers them on the live site; in development, against whichever database the dev server reads.

Drafting with an AI in the browser (Claude in Chrome): under the reply box, "How to write a reply" shows the reply guide
(`messages/replyGuide.ts`: voice, what the email adds, facts, layout), so an AI reading the page writes in our voice.
Where the browser has WebMCP (`@/lib/webmcp`) the page also offers `get_reply_guide`, `get_open_message` and
`draft_reply`, which fills the Reply box and never sends: we read the draft and press Send reply.

`/admin/messages` and `/dev/messages`, where the inbox used to be, redirect here and keep `?thread=`.

## Invites (`/admin/admin/invites`)

Links we send a teacher so they can try the app on the Teacher Demo plan (`teacher-demo`: a teacher plan with 2
students, free, `enabled` false, so no one can choose it), or a player on the Personal Demo plan (`personal-demo`: a
player's own plan, free, `enabled` false). Pick Teacher or Personal under Invite for, type who it is for and press Make invite link; the link,
`/join/<token>`, is shown with Copy link and Copy email. The list shows each invite, its Copy link and Copy email (the
token is kept beside its hash; invites made before that say "Link not saved") and who joined with
it; Delete removes an invite (a teacher who joined keeps the plan). One link, one account. The rules are
`features/account/server/invites.ts`; the teacher's side is `/join/<token>` (`features/account/ui/JoinForm.tsx`).
The link points at this server when the database is local, else at the public site (`SITE_URL`), so a link made in
development against the release database works for the teacher.
Copy email copies the invite email (`inviteEmail` in `features/account/emailHtml.ts`, the same look as the log-in
email) as HTML, so it pastes drawn into a mail program, and as its HTML source for a plain-text box. Nothing sends it.
