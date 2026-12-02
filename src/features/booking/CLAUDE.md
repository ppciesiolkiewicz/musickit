# Booking: rules

- **No client file imports `server/`.** A shape both sides need goes in `model/types.ts`.
- **Slots are computed, never stored.** `slotsFor` works them out from the availability config and the booked lessons each time; only a booked lesson is saved.
- **Times are kept in UTC; the teacher's rules are in their zone.** Convert only with `zonedToUtc` and `localDate`, so a weekly hour stays at the same local time across a clock change.
- **All strings a person reads live in `model/words.ts`.**
- **An AI change is all or nothing.** `parseChange` returns every op or one reason, and `applyChange` returns the new availability or null. The server never calls an AI: the teacher's own agent reads the prompt and sends the change.
- **A change is read back before it is saved.** `describeChange` writes the line the teacher confirms.
- **Who may use Pay here comes from the environment.** `canTakePayment` reads `BOOKING_PAY_HERE_NAMES`; no name or address is written in code.
- **Page and offer input is cleaned, never trimmed to fit.** `cleanPage` and `cleanOffer` return null on any bad field; chips are trimmed and de-duplicated first.
- **A lesson is inserted only through `insertBooking`.** It holds a per-teacher lock and checks overlap in the same transaction; never write a `bookings` row any other way, and never check free time in one call and insert in another.
- **A sale is a record.** Purchases and bookings copy names and emails, ids go to null when an account is deleted, and `offer_id` has no foreign key. A held row blocks only while `hold_until` is in the future.
- **`photoUrl` is the server's, never the request's.** The photo route stores the file and `setPhoto` saves `photoPath(...)`; `savePage` keeps the stored value whatever the body says and only lets `null` clear it. The store is private: the photo is served by `GET /api/booking/photo/<teacherId>`, only for a page that is on (the teacher always sees their own).
- **An offer or page change never leaves a page on with nothing to book.** Removing or switching off the last enabled offer turns the page off (`offIfNothingToBook`); `savePage` with `enabled` runs `canEnable` first.
- **Who may use Pay here is checked in `saveOffer`**, with `canTakePayment(teacher, env)`; `cleanOffer` accepts `pay: "here"` for anyone.
- **An AI change keeps the old hours for one undo.** `saveAvailability` by `{ ai }` stores the old config in `prevAvailability` with the line; a save by the teacher clears both; `undoAiChange` puts the old config back exactly.
