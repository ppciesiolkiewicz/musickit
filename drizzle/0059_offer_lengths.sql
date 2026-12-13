ALTER TABLE "booking_offers" ADD COLUMN "lengths" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
UPDATE "booking_offers" SET "lengths" = jsonb_build_array(jsonb_build_object('minutes', "minutes", 'priceCents', "price_cents"));
