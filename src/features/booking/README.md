# Booking

A student books a lesson with their teacher. The teacher sets when they teach (weekly hours, extra dates, days off, a
notice period, how far ahead lessons can be booked and a gap between lessons) in their own time zone, and the student
picks a free start from the slots worked out from that and the lessons already booked. Spec:
`docs/superpowers/specs/2026-12-02-booking-design.md`.

## Parts

- `model/availability.ts`: the teacher's config, pure. `Availability`, `WEEKDAYS`, `LIMITS`, `defaultAvailability`, `cleanAvailability` (null on any bad field; sorts and merges touching ranges), and the zone maths: `zonedToUtc` (null when that local time does not exist, the hour skipped when clocks go forward), `localDate`, `weekdayOf`.
- `model/slots.ts`: free slots, pure. `slotsFor` (ascending UTC starts for a lesson length, given the lessons already booked and `now`; honours `notice`, `horizon`, `step` and `gap`) and `hoursOn` (weekly plus extra hours for a date, none in an off span).
- `model/changes.ts`: the change an AI agent sends, pure. `AvailabilityOp` (five ops), `MAX_OPS`, `parseChange` (a body or JSON string, with or without a Markdown code fence; a reason in plain words and no partial result on any fault), `applyChange` (null when the result fails `cleanAvailability`) and `describeChange` (one line per op for the teacher to read back).
- `model/prompt.ts`: `buildPrompt`, the text a teacher copies for their AI agent (the ask, today, the zone, the link, the current availability, the steps in order and the op formats).
- `model/types.ts`: the shapes sent over HTTP and shared by client and server (`PageSettings`, `Offer`, `BookingView`, `TeacherSetup`, `PublicPage`).
- `model/page.ts`: the teacher's page and offers, pure. `PAGE_LIMITS`, `RESERVED_HANDLES`, `cleanHandle`, `suggestHandle`, `cleanPage` and `cleanOffer` (null on any bad field), `canTakePayment` (Stripe on and the email's name part listed in `BOOKING_PAY_HERE_NAMES`) and `canEnable(page, offers, availability, today)`.
- `model/words.ts`: every string a person or an agent reads here. So far the prompt, the reasons `parseChange` gives and the lines `describeChange` writes.
- `server/repo.ts`: `BookingRepo` and its row types (`PageRow`, `OfferRow`, `PurchaseRow`, `BookingRow`), over the tables `booking_pages`, `booking_offers`, `booking_purchases` and `bookings` in `src/lib/db/schema.ts`. `repo.drizzle.ts` is Postgres, `repo.memory.ts` is the twin for tests. `insertBooking` is the only way a lesson gets in: it takes a lock for the teacher, refuses a clash with a booked row or a live hold (a held row past `holdUntil` blocks nothing), and inserts. Purchases and bookings copy the teacher's and student's names and emails and keep no foreign key to the offer, so a sale outlives the accounts.
- Tests: `model/*.test.ts`, `server/repo.test.ts` (over the memory twin; the lock itself is checked by hand against Postgres).
