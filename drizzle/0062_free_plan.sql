-- Free: a player's own plan at $0 that anyone may choose, sorted before every other plan (Student is 0). An account whose
-- code plan has ended (plan_ends_at) reads as on it.
INSERT INTO "plans" ("id", "name", "role", "month_cents", "year_cents", "trial_days", "students", "extra_students", "autoplans_per_month", "batch", "enabled", "sort") VALUES
	('free', 'Free', 'student', 0, 0, 0, 0, 0, 0, false, true, -1)
ON CONFLICT ("id") DO NOTHING;
