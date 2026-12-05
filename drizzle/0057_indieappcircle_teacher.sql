-- The old IndieAppCircle row (id 'indieappcircle') becomes IndieAppCircle-Teacher: a teacher plan with 15 students, as
-- 0049 first wrote it. Teachers who joined while it was a teacher plan keep it.
UPDATE "plans" SET "name" = 'IndieAppCircle-Teacher', "role" = 'teacher', "students" = 15, "extra_students" = 2 WHERE "id" = 'indieappcircle';--> statement-breakpoint
-- The new IndieAppCircle: a player's own (student) plan, free and never offered. The INDIEAPPCIRCLE join code gives it now.
INSERT INTO "plans" ("id", "name", "role", "month_cents", "year_cents", "trial_days", "students", "extra_students", "autoplans_per_month", "batch", "enabled", "sort") VALUES
	('indieappcircle-student', 'IndieAppCircle', 'student', 0, 0, 0, 0, 0, 8, false, false, 95)
ON CONFLICT ("id") DO NOTHING;--> statement-breakpoint
-- Everyone on the old row who isn't a teacher moves to the new one, keeping when it ends (plan_ends_at), with the
-- invite they joined by.
UPDATE "users" SET "plan_id" = 'indieappcircle-student' WHERE "plan_id" = 'indieappcircle' AND "role" <> 'teacher';--> statement-breakpoint
UPDATE "teacher_invites" SET "plan_id" = 'indieappcircle-student'
	WHERE "plan_id" = 'indieappcircle' AND "claimed_by" IN (SELECT "id" FROM "users" WHERE "plan_id" = 'indieappcircle-student');
