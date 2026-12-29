CREATE TABLE "gigs" (
	"id" serial PRIMARY KEY,
	"title" text NOT NULL,
	"date" date NOT NULL,
	"call_time" text DEFAULT '' NOT NULL,
	"start_time" text DEFAULT '' NOT NULL,
	"end_time" text DEFAULT '' NOT NULL,
	"venue" text DEFAULT '' NOT NULL,
	"map_url" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'confirmed' NOT NULL,
	"contact_name" text DEFAULT '' NOT NULL,
	"contact_phone" text DEFAULT '' NOT NULL,
	"dress_code" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"fee" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "gigs_date_idx" ON "gigs" ("date");