# Booking lessons with a teacher: design

Date: 2026-12-02. Brainstormed with the user. Lines marked **(my call)** were chosen by the writer, not agreed with the
user: the builder may change them with a reason, and the user checks them when reading.

## Why

A teacher on attunr should be able to take lesson bookings without another tool: a page a student opens, picks a time
on, pays on (or not) and books. After that the teacher takes it from there: attunr does not run the lesson, the video
call or the follow-up. Today nothing in the app knows about a lesson time or about money paid for anything but an
attunr subscription.

## What it is

- A teacher turns on a **booking page** with their photo, bio, the styles and levels they teach, some tags, and a list
  of offers (kinds of lesson).
- A student opens the page, picks an offer and a free time, pays if the offer is paid here, and presses Book.
- Both get an email. The teacher sees upcoming bookings as a list and on a calendar. The student sees their own
  bookings in a free attunr account that the booking makes for them.
- Either can cancel. Cancelling sends emails and frees the time. A refund is done by hand.
- The teacher sets when they are free in a UI, or describes it in words to their own AI agent through a copied prompt.

## Goals

1. A teacher can set up and turn on a booking page in a few minutes, by hand, with no AI.
2. A person with no attunr account can book in one screen: time, name, email, pay, Book.
3. A time can never be booked twice.
4. Every booking and every cancel reaches the student and the teacher by email. The admin gets every paid booking
   and every cancel, paid or not (the user asked for the admin email on cancel).
5. Availability can be changed in plain words through the teacher's own AI agent, with the teacher's yes before a
   change.

## Non-goals (this version)

- Paying teachers out, Stripe Connect, fees or splits. attunr's own Stripe account takes the money; paying the teacher
  is done by hand outside the app.
- Refunds in the app. They are made by hand in Stripe.
- Rescheduling. Cancel and book again.
- Reminder emails before a lesson, calendar files (.ics) and syncing with Google or Apple calendars.
- Recurring bookings, group lessons, discount codes.
- Packages with lessons of different lengths, packages that run out on a date, and a teacher changing a student's
  lessons left by hand.
- A list of teachers to browse. A booking page is reached by its link.
- attunr calling an AI from its server. It still never does.
- Making the booker the teacher's registered student. That list stays the teacher's to manage on `/students`.

## Anti-goals

- A booking the student paid for that the teacher never hears about, or a slot sold twice.
- A link in a pasted AI prompt that can do anything but change that teacher's availability, or that still works the
  next day.
- A change to availability that cancels or moves a booking already made.
- A stranger reading someone's bookings because they know their email.

## Where it lives

- **Teacher: `/booking`**, a link in the site nav beside Students, shown by the same rule (`can(account, "students")`,
  `src/features/students/ui/TeacherOnly.tsx`). There is no `/profile` in the app, and `/account` is login and billing;
  booking is daily work like Students. Three parts on the page (tabs): **Bookings**, **Availability**, **Booking page**.
- **Public: `/book/<handle>`**, the teacher's booking page. Added to `src/lib/publicPaths.ts`.
- **Booker: `/bookings`**, the signed-in person's own bookings (any account). **(my call)**
- **Admin: a list of paid bookings** under `/admin/admin` (refunds owed, Mark refunded). **(my call)**
- Code: a new feature `src/features/booking` in the shape of `src/features/students`: `model/` (pure, tested),
  `server/` (rules over explicit deps and a repo with a memory twin; no HTTP in the rules), `server/http.ts` (routes
  as functions), `client.ts` (calls that never throw, 20 s timeout), `ui/` (views that draw every state from props),
  with its own `README.md` and `CLAUDE.md`. Routes under `src/app/api/booking`.

## The teacher's side

### Booking page (settings)

- **On / off.** Off: `/book/<handle>` says the page is not taking bookings. It can only be turned on with a handle,
  at least one offer that is on, and some availability.
- **Handle**: the last part of the link, chosen by the teacher, lower-case letters, digits and hyphens, unique. A
  suggestion from their name is filled in. The page shows the full link with Copy link.
- **Who can book**: *Anyone with the link* or *Only my students* (people with a `teacher_students` row to this
  teacher, signed in).
- **About you**: photo (one image, cropped square, made small in the browser before upload, stored the way the
  builder finds best with the existing Vercel Blob set-up; it must be readable by the public page), bio (plain text,
  about 600 characters).
- **Styles** (what they specialise in), **Levels** (New, Beginner, Intermediate, Advanced, the app's `LEVEL_MARKS`
  words), **Tags** (for example music theory, ear training, songwriting). Styles and tags are short chips: suggested
  ones to press plus free typing, up to 8 of each. **(my call on the limits and on suggestions)**
- **Offers**: up to 10. Each has a name, a length in minutes, a short description, a price, how it is paid, "once
  per student", on/off, and an order.
  - How it is paid: **Pay here** (attunr's Stripe) or **Pay the teacher** (no payment in attunr; the page says the
    teacher arranges payment, and shows the price if the teacher gave one). A price of 0 is a free lesson.
    The choice is per offer **(my call; the user said "teachers can set no payment")**.
  - **Once per student**: for an introductory class. A person can hold or have had one booking of that offer with
    that teacher; a cancelled one does not count.
  - Prices are Australian dollars, GST included, like the plans (`CURRENCY` in `src/features/account/plans.ts`).
- **Packages**: an offer can be a package instead of a single lesson. The teacher gives it a name, says what is
  included (the length of a lesson and how many lessons), a short description, one price for the lot, and how it is
  paid, the same two ways. Example: "Starter pack", 5 lessons of 45 minutes. See "Packages" below.
- **Pay here is limited for now.** Only the owner's own accounts can turn it on: an account whose email is a full
  address listed in the environment (`BOOKING_PAY_HERE_EMAILS`, so no address is written in the code), or is one once a
  `+tag` is taken off its part before the "@". Keep the rule in one function (`canTakePayment(account)`), and off whenever `STRIPE_ENABLED`
  is not true. Every other teacher sees the Pay here choice disabled with a line under it that paid booking is not
  open yet and a link to Contact (`FEEDBACK_HREF`). The server refuses it too. Pay the teacher works for every teacher.

### Availability

Stored as one JSON config per teacher, edited as a draft on the page and saved with Save:

```
{
  zone: "Australia/Sydney",             // the teacher's time zone; set from the browser the first time, can be changed
  weekly: { mon: [{ from: "15:00", to: "19:00" }], tue: [], ... },   // hours that repeat every week
  extra:  [{ date: "2026-12-09", from: "15:00", to: "19:00" }],       // hours on one date, on top of weekly
  off:    [{ from: "2026-11-17", to: "2026-12-20" }],                 // whole days with no hours, both ends included
  step: 30,          // minutes between slot starts
  notice: 12,        // hours: the soonest a slot can be booked from now
  horizon: 60,       // days ahead a slot can be booked
  gap: 0             // minutes kept free before and after a lesson
}
```

The field names, defaults and limits are **(my call)**; what is fixed by the user is that it holds weekly hours,
hours on single dates ("the next 2 weeks on Wednesday 3pm to 7pm" is two `extra` entries) and removals over a range of
dates ("remove all my availability between 17 Nov and 20 Dec" is one `off` entry).

Free slots are worked out, never stored: (weekly + extra) minus off, minus bookings that are booked or held (with the
gap), cut into starts every `step` minutes that fit the offer's length, after now + notice and before now + horizon.
One pure function in `model/`, tested, including a daylight-saving change and a student in another zone.

The UI, by what works in known booking tools:

- A row per weekday: a switch, and one or more from–to ranges; add a range, remove a range, "Copy to other days".
- **Dates**: a list of extra hours on a date and of days off (a from–to range of dates), each with Add and Remove.
- A read-only preview of the next weeks as a student will see them, drawn from the draft, so a mistake shows before
  Save.
- The time zone is named on the page. A line says how many bookings already made fall outside the new hours; they
  are kept.
- Unsaved changes show a Save bar; leaving with unsaved changes asks first (the app's `Modal`).

### Availability in words (the AI prompt)

1. The teacher types what they want in a box on Availability and presses **Copy prompt**.
2. The copied prompt holds: their sentence; today's date and their time zone; their availability now; the format of
   a change; a link that works for 20 minutes; and instructions to the agent: ask about anything unclear, say the
   change back in plain words, ask for a yes before sending, then send it, and if it cannot send requests, print the
   change so the teacher can paste it into attunr.
3. The agent POSTs the change to the link. attunr checks it, saves it, and answers in plain words what changed.
4. The page has a **Paste the result** box for agents that cannot send requests. Same check, same save.
5. After a change made either way the Availability page shows a line saying it was changed by their AI and what
   changed, with **Undo** (puts back the config from before that one change).

Rules:

- The link holds a token made for this purpose only: stored as its hash, 20 minutes, can be read any number of times
  and can save once, changes availability and nothing else. A new Copy prompt ends the one before.
- Saving is a POST with a JSON body. A GET never changes anything (link previews and scanners open links).
- The change is a short list of operations rather than a whole new config **(my call)**: set the weekly hours of a
  day, add hours on a date, remove hours on a date, add days off between two dates, remove days off, clear everything
  between two dates. The same parser checks the pasted result.
- Limits on the size of a change and on tries per token; errors answer in plain words the agent can act on.
- Bookings already made are never touched; the answer says how many now fall outside the hours.
- The prompt text is interface copy plus instructions to an AI: no music teaching in it.

### Bookings

- **Upcoming**: a list, soonest first: date and time (teacher's zone), the student's name and email, the offer, and
  *Paid here*, *Pay the teacher* or *Free*, with Cancel. The student's note if they left one.
- **Calendar**: a month view with the bookings on their days; choosing a day lists that day. **(my call: month, not a
  week grid, for this version)**
- **Past and cancelled**, folded.
- Cancel asks first (the app's `Modal`) and takes an optional line for the student.

## The student's side

### The booking page, `/book/<handle>`

One page, top to bottom: the teacher (photo, name, bio, styles, levels, tags), the offers to choose from, the free
times for the chosen offer, then the booking form and the Book button.

- Times show in the student's own time zone (the browser's), and a line names that zone.
- Days with no free time can't be chosen; the first day with a free time is open to start.
- **Not signed in**: the form asks name and email, and has a line that a free attunr account will be made for them
  to manage their bookings, with links to the terms and privacy pages. Signed in: no such fields and no such line.
- An optional note to the teacher.
- **Pay the teacher or free**: Book makes the booking at once.
- **Pay here**: the button goes to Stripe's hosted Checkout (the way `startCheckout` in
  `src/features/account/server/stripe.ts` does for plans, here as a one-off payment). The time is held while they
  pay. Back from Stripe the page says the lesson is booked, or that the payment did not go through and the time is
  free again.
- **Only my students** pages: a person not signed in sees who the page is for and Log in; a signed-in person who is
  not that teacher's student sees that the page is for the teacher's students.
- A teacher cannot book themself. An offer marked once per student that the person already used shows as used.
- A time taken by someone else between loading and pressing Book: the page says so and shows the times again.
- Page off, or no such handle: a plain not-taking-bookings or not-found state.

### Packages

The user asked for packages a teacher names and describes by lesson length and number. How a student uses one is
**(my call)**: the user was asked and said to continue.

- On the booking page a package shows its name, what is included ("5 lessons, 45 minutes each"), its price and the
  price per lesson.
- Buying: the student chooses the package and the time of the first lesson, then pays (Pay here) or books (Pay the
  teacher), as for a single lesson. The first lesson's time is held while they pay.
- The other lessons stay with their account as lessons left. Signed in on that teacher's booking page, they see
  "4 of 5 lessons left" on the package and book a time with no payment step. `/bookings` shows the same count with a
  link to the page.
- Cancelling a lesson of a package before it starts, by either side, gives the lesson back. No refund is owed for it.
- Giving the money back for a package is by hand like any refund: the admin list has the package with what was paid
  and how many lessons were used, and Mark refunded closes it, so its lessons left can no longer be booked.
- A package has no end date. Once per student does not apply to packages. Turning a package off, or changing it,
  changes nothing for people who already bought it: the purchase keeps a copy of what was bought.
- The teacher's Bookings list names the package on a lesson ("Starter pack, lesson 2 of 5"), and has a folded list of
  the packages students hold with their lessons left.
- The booked emails say which lesson of the package this is and how many are left.

### The account made by a booking

- An email with no attunr account gets one: role student, no plan. An account with no plan is normally held on
  `/account/setup`; `/bookings` and `/book/…` are let through for it, and everything else behaves as today (it chooses
  a plan when it wants the app). **(my call: no new plan row.)**
- The confirmation email of a newly made account carries a link that signs them in once and opens `/bookings` (a new
  kind of auth token, hashed, single use, 7 days). An email that already had an account gets a plain link to
  `/login?next=/bookings` instead: a booking never mints a sign-in for an account that existed. **(my call)**
- Because the email is typed, not proven, at booking time: no page shows bookings by email alone; a free or
  pay-the-teacher booking by a person not signed in is limited (for example 3 open bookings per email per teacher, and
  a rate limit per address) **(my call)**.
- Once per student is checked by account, and for a person not signed in by the account their email belongs to.
- Pressing Book while not signed in records that they agreed to the terms (the current `TERMS_VERSIONS` number and
  the time), and the line by the button says so. **(my call)**
- There is no "unclaimed" state and no clean-up job: the account is a normal one. If the owner of the email later
  logs in through `/login`, it is their account with its bookings, which were mailed to them anyway. **(my call)**
- A student a teacher made (`taught`) can book any teacher's *Anyone with the link* page. On an *Only my students*
  page a student who has never signed in has to sign in first (their claim link, or `/login`). **(my call)**

### `/bookings`

The person's own bookings: upcoming (teacher, offer, time in their zone, paid or not, Cancel) and past. Empty state
when there are none. A paid booking shows a link to Stripe's receipt when there is one.

## Money

- A Pay here booking is a one-off Stripe Checkout payment on attunr's account, with the booking id in the metadata
  and the student's email set as the receipt email, so Stripe sends the receipt.
- attunr is the seller. While Pay here is limited to the owner's own accounts, the lessons sold are the owner's own.
  The session is a plain Checkout: never Stripe Managed Payments (`STRIPE_MANAGED_PAYMENTS` is for the plans, whose
  tax code is software), no tax worked out by Stripe, the price as shown with GST included. Agreed with the user:
  attunr is the seller, and this is only their own account for now. It needs a new look before Pay here opens to
  other teachers.
- Australian dollars only (agreed): no US dollar price as the plans have (`ALSO_IN`), and adaptive pricing off, so
  the amount on the page, on the booking row, in the emails and in the admin list is one number.
- The booking becomes *booked* when the webhook hears the payment (`checkout.session.completed`; the handler in
  `src/app/api/stripe/webhook/route.ts` today only acts on subscriptions, so this is a new branch), and the page
  the student returns to checks the same thing (as `finishCheckout` does) so it does not wait on the webhook.
- The amount, currency, Stripe ids and receipt link are kept on the booking row. The `payments` table stays what it
  is, paid subscription invoices. **(my call)**
- The hold: a paid booking starts as *held* and blocks the time until it is paid or the hold ends. Stripe's Checkout
  session lives at least 30 minutes, so the hold is 30 minutes and the session is made to expire with it. A payment
  that lands after the hold ended and the time went to someone else: the booking is cancelled, marked refund owed, and
  the student and the admin are told.
- Refunds are by hand. A cancelled paid booking is marked refund owed; the admin list shows it with **Mark refunded**,
  which is all the app records. The student's `/bookings` shows refund owed or refunded.
- Paying the teacher their money is by hand and not tracked beyond the admin list of paid bookings.

## Cancelling

- The teacher or the student can cancel a booking any time before it starts. **(my call: no cut-off.)** It is
  cancelled at once and the time is free again. A Pay here lesson still being paid for (held) can't be cancelled by
  either: only the system releases a hold (see "Decided while building").
- Emails: to the student, to the teacher, and to the admin address. For a paid booking the student's says a full
  refund will be made, with no date promised, and the admin's says a refund is owed.

## When an account goes or changes

- Accounts are only deleted by hand, by the owner (the user's word), so nothing is built for it: no cancelling on
  delete and no emails. Only the foreign keys matter: deleting a user must not delete booking rows. The teacher or
  student is set to null and each row keeps a copy of both names and emails, so the money record still reads.
- **(my call)** A teacher moves to a plan without the teacher role: the booking page turns off and `/booking` goes with the nav
  link; bookings already made stand, and the emails still reach them. Back on a teacher plan, the page can be turned on
  again as it was.

## Emails

All through `sendMail` (`src/features/account/server/mail.ts`), plain text plus simple HTML like the others. A failed
email never undoes a booking or a cancel: it is logged, and the page tells the person the email did not go.

| When | To | Says |
| --- | --- | --- |
| Booked | Student | Teacher, offer, time in the student's zone, paid here / pay the teacher / free, the link to their bookings (sign-in link for a new account), how to cancel |
| Booked | Teacher | Student's name and email, offer, time in the teacher's zone, payment, the note, a link to `/booking` |
| Booked, paid here | Admin | Who paid what to whom **(my call: the user asked for the admin email on cancel)** |
| Cancelled | Student, teacher, admin | Who cancelled, which lesson, the optional line; refund wording when paid |

The admin address: a new env value, falling back to `CONTACT_TO_EMAIL`. Stripe sends the payment receipt itself.

## Data

New tables in `src/lib/db/schema.ts` (drizzle migration, RLS on like the rest). Shapes are a guide, **(my call)**:

- `booking_pages`: one a teacher. Handle (unique), on, who can book, photo, bio, styles, levels, tags, the
  availability config, the config before the last AI change with what changed and when (for Undo).
- `booking_offers`: teacher, name, minutes, description, price cents, how paid, once per student, on, sort.
- `bookings`: teacher, student (a user), the offer's id and a copy of its name, minutes, price and how paid at the
  time, start and end (timestamps with zone), state (held, booked, cancelled), hold end, the note, who cancelled and
  when and their line, Stripe session and payment ids, amount and currency paid, receipt link, refund owed since,
  refunded at. A deleted account leaves the paid booking rows (the record of the money stays).
- `booking_purchases`: one bought package: teacher, student, a copy of the package's name, lesson minutes, number of
  lessons, price and how paid, the payment fields as on a booking, closed at. A booking made from it points to it;
  lessons left is the number bought minus its bookings that are held or booked (past ones included).
- A new auth token kind (or two) for the booking sign-in link and the availability link, beside `claim`.

No two live bookings of one teacher may overlap: enforced in the database, not only by a check before the insert (an
exclusion constraint on the time range, or a lock per teacher inside the transaction; the builder picks).

The DB schema diagram page should be offered for an update when the tables land.

## Constraints from the repo

- `AGENTS.md`: read the Next.js docs in `node_modules/next/dist/docs/` before writing routes or pages; commit with
  `scripts/commit.sh`; read a screen change on the screen.
- Every word on these pages is interface copy: written with `design:ux-copy` and "Words about the app" in
  `teaching-voice`. Plain, short, no exclamation marks, a control named by its label. Australian English, "practice".
- Every failure shows on the page (inline or a toast) and every fetch has a timeout.
- No client file imports `server/`; shared shapes go in `model/types.ts`.
- The new tests' paths must be added to the `test` script in `package.json`.
- `src/features/guide` tracks which pages have a "Show me around" tour; check its `CLAUDE.md` for what a new page
  needs.
- The database is pre-launch: no backfill scripts.

## Left to the builder

- Table and column names, the token kinds, route names under `/api/booking`, the exact operation names of an AI
  change.
- How the photo is stored and served.
- How overlap is enforced in the database.
- The layout within each tab and the calendar's look, inside the existing UI components (`src/components/ui`).
- The order to build in. A sensible one: model and slots; teacher settings and availability UI; public page with
  pay-the-teacher booking, account making and emails; bookings list, calendar and cancel; Pay here and the admin
  list; packages; the AI prompt and link.

## Decided while building

What the code does, where it differs from or adds to the text above.

- Paid booking is opened by `BOOKING_PAY_HERE_EMAILS`, full addresses (and `STRIPE_ENABLED`), checked by `canTakePayment`: the account's email equals a listed address, or does once a `+tag` is taken off its part before the "@", so the name part alone on another domain opens nothing; no address is in the code. (Until the final review it matched the name part alone.)
- The booker's own list is My bookings, a link in the profile menu for every signed-in account.
- A signed-out booking's answer never says whether the email already had an account.
- A signed-out booking is limited to 10 per teacher per hour, 3 upcoming per address with one teacher and 5 made per address in a day over every teacher; there is no per-IP limit, since an in-memory one does nothing on serverless.
- The teacher can open their own booking page, also while it is off, and cannot book on it.
- The time is checked against the hours before any account is looked up or made.
- The link under the closed Pay here choice is Send feedback.
- In an AI change, "days off" stands in for "clear everything between two dates".
- The AI link's token is in the URL path (`/api/booking/ai/<token>`), so the host's request logs hold it for its 20 minutes; accepted, and our code never logs it.
- Cancelling is one conditional write (`cancelIfLive`); so is confirming a payment (`bookIfHeld`). Using the last lesson of a package is checked under the teacher's lock in the same transaction as the insert.
- A payment that arrives for a booking that can no longer be booked is recorded on it and a refund is owed.
- The hold is 31 minutes, one more than Stripe's shortest Checkout life.
- Pay here was not exercised against Stripe: it is tested over a stand-in `StripePort` only.
- A held booking (a Pay here lesson while the student pays, or a hold that ran out) can't be cancelled by the teacher or the student: `cancelBooking` answers `not-found` and neither list draws Cancel on it. A payment may be landing on it; only the system releases a hold. And should a payment land between a cancel's read and its write anyway, the cancelled row found paid with no refund owed gets one, in a conditional write. (Until the final review a person could cancel a held row, and a payment confirmed at the same moment was left with no refund owed.)
- The gap between lessons is kept on both sides of a lesson already booked, in the slots offered as in the insert, so every time offered can be booked.
- Booking again with the same teacher while signed in first releases the account's own earlier unpaid hold with that teacher (through the same release as Stripe's back link, which ends the Checkout and leaves a hold paid meanwhile alone), so the browser's Back from Stripe doesn't leave the student's own hold in the way. Signed out it doesn't: a typed email proves nothing, and releasing on it would let anyone end someone else's payment.
- Pay here Checkout takes cards only (`payment_method_types: ["card"]`): a delayed method would complete the session unpaid and might pay days after the hold.
- A Pay here price is 0 (free) or at least 50 cents, Stripe's least in Australian dollars; the offer form says so by the price.
- A lesson booked from a package shows which lesson of the package it is and no price; the package's price and how it is paid show once, on the package (the packages lists and the buying confirmation).
- An account a signed-out booking made is taken back on a refusal only when no other booking or purchase names it, so a second request for the same new email that booked with it meanwhile keeps it.
- Weekly hours and extra hours on the same date that touch or overlap are one range, so a lesson can run across the join.
