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
- `model/words.ts`: every string a person or an agent reads here. So far the prompt, the reasons `parseChange` gives and the lines `describeChange` writes.
- Tests: `model/*.test.ts`.
