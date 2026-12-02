ALTER TABLE "teacher_invites" DROP CONSTRAINT "teacher_invites_permissions_known";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_permissions_known";--> statement-breakpoint
ALTER TABLE "teacher_invites" ADD CONSTRAINT "teacher_invites_permissions_known" CHECK ("teacher_invites"."permissions" <@ array['dev','content','admin','notes']::text[]);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_permissions_known" CHECK ("users"."permissions" <@ array['dev','content','admin','notes']::text[]);