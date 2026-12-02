ALTER TYPE "public"."auth_token_kind" ADD VALUE 'booking';--> statement-breakpoint
ALTER TYPE "public"."auth_token_kind" ADD VALUE 'availability';--> statement-breakpoint
CREATE TABLE "booking_offers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"teacher_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"minutes" integer NOT NULL,
	"lessons" integer NOT NULL,
	"price_cents" integer NOT NULL,
	"pay" text NOT NULL,
	"once" boolean NOT NULL,
	"enabled" boolean NOT NULL,
	"sort" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "booking_offers_kind" CHECK ("booking_offers"."kind" in ('lesson', 'package')),
	CONSTRAINT "booking_offers_pay" CHECK ("booking_offers"."pay" in ('here', 'teacher'))
);
--> statement-breakpoint
ALTER TABLE "booking_offers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "booking_pages" (
	"teacher_id" uuid PRIMARY KEY NOT NULL,
	"handle" text NOT NULL,
	"enabled" boolean NOT NULL,
	"audience" text NOT NULL,
	"photo_url" text,
	"bio" text NOT NULL,
	"styles" text[] NOT NULL,
	"levels" text[] NOT NULL,
	"tags" text[] NOT NULL,
	"availability" jsonb NOT NULL,
	"prev_availability" jsonb,
	"ai_change" text,
	"ai_changed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "booking_pages_handle_unique" UNIQUE("handle"),
	CONSTRAINT "booking_pages_audience" CHECK ("booking_pages"."audience" in ('anyone', 'students'))
);
--> statement-breakpoint
ALTER TABLE "booking_pages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "booking_purchases" (
	"id" uuid PRIMARY KEY NOT NULL,
	"teacher_id" uuid,
	"student_id" uuid,
	"teacher_name" text NOT NULL,
	"teacher_email" text NOT NULL,
	"student_name" text NOT NULL,
	"student_email" text NOT NULL,
	"offer_id" uuid,
	"name" text NOT NULL,
	"minutes" integer NOT NULL,
	"lessons" integer NOT NULL,
	"price_cents" integer NOT NULL,
	"pay" text NOT NULL,
	"state" text NOT NULL,
	"hold_until" timestamp with time zone,
	"stripe_session_id" text,
	"stripe_payment_id" text,
	"paid_cents" integer,
	"currency" text,
	"receipt_url" text,
	"paid_at" timestamp with time zone,
	"refund_owed_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "booking_purchases_stripe_session_id_unique" UNIQUE("stripe_session_id"),
	CONSTRAINT "booking_purchases_pay" CHECK ("booking_purchases"."pay" in ('here', 'teacher')),
	CONSTRAINT "booking_purchases_state" CHECK ("booking_purchases"."state" in ('held', 'active', 'closed'))
);
--> statement-breakpoint
ALTER TABLE "booking_purchases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bookings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"teacher_id" uuid,
	"student_id" uuid,
	"teacher_name" text NOT NULL,
	"teacher_email" text NOT NULL,
	"student_name" text NOT NULL,
	"student_email" text NOT NULL,
	"offer_id" uuid,
	"purchase_id" uuid,
	"name" text NOT NULL,
	"minutes" integer NOT NULL,
	"price_cents" integer NOT NULL,
	"pay" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"state" text NOT NULL,
	"hold_until" timestamp with time zone,
	"note" text NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" text,
	"cancel_line" text,
	"stripe_session_id" text,
	"stripe_payment_id" text,
	"paid_cents" integer,
	"currency" text,
	"receipt_url" text,
	"paid_at" timestamp with time zone,
	"refund_owed_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bookings_stripe_session_id_unique" UNIQUE("stripe_session_id"),
	CONSTRAINT "bookings_pay" CHECK ("bookings"."pay" in ('here', 'teacher')),
	CONSTRAINT "bookings_state" CHECK ("bookings"."state" in ('held', 'booked', 'cancelled')),
	CONSTRAINT "bookings_cancelled_by" CHECK ("bookings"."cancelled_by" is null or "bookings"."cancelled_by" in ('teacher', 'student', 'system'))
);
--> statement-breakpoint
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "booking_offers" ADD CONSTRAINT "booking_offers_teacher_id_users_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_pages" ADD CONSTRAINT "booking_pages_teacher_id_users_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_purchases" ADD CONSTRAINT "booking_purchases_teacher_id_users_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_purchases" ADD CONSTRAINT "booking_purchases_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_teacher_id_users_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_purchase_id_booking_purchases_id_fk" FOREIGN KEY ("purchase_id") REFERENCES "public"."booking_purchases"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "booking_offers_teacher" ON "booking_offers" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "booking_purchases_teacher" ON "booking_purchases" USING btree ("teacher_id");--> statement-breakpoint
CREATE INDEX "booking_purchases_student" ON "booking_purchases" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "bookings_teacher_starts" ON "bookings" USING btree ("teacher_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_student_starts" ON "bookings" USING btree ("student_id","starts_at");--> statement-breakpoint
CREATE INDEX "bookings_purchase" ON "bookings" USING btree ("purchase_id");