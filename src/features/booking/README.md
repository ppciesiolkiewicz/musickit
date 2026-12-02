# Booking

A student books a lesson with their teacher. The teacher sets when they teach (weekly hours, extra dates, days off, a
notice period, how far ahead lessons can be booked and a gap between lessons) in their own time zone, and the student
picks a free start from the slots worked out from that and the lessons already booked. Spec:
`docs/superpowers/specs/2026-12-02-booking-design.md`.

## Parts

- `model/availability.ts`: the teacher's config, pure. `Availability`, `WEEKDAYS`, `LIMITS`, `defaultAvailability`, `cleanAvailability` (null on any bad field; sorts and merges touching ranges), and the zone maths: `zonedToUtc` (null when that local time does not exist, the hour skipped when clocks go forward), `localDate`, `weekdayOf`.
- `model/slots.ts`: free slots, pure. `slotsFor` (ascending UTC starts for a lesson length, given the lessons already booked and `now`; honours `notice`, `horizon`, `step` and `gap`) and `hoursOn` (weekly plus extra hours for a date, none in an off span).
- Tests: `model/*.test.ts`.
