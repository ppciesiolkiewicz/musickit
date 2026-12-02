# Booking: rules

- **No client file imports `server/`.** A shape both sides need goes in `model/types.ts`.
- **Slots are computed, never stored.** `slotsFor` works them out from the availability config and the booked lessons each time; only a booked lesson is saved.
- **Times are kept in UTC; the teacher's rules are in their zone.** Convert only with `zonedToUtc` and `localDate`, so a weekly hour stays at the same local time across a clock change.
- **All strings a person reads live in `model/words.ts`.**
