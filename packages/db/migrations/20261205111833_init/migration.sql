CREATE TABLE "events" (
	"id" serial PRIMARY KEY,
	"dedup_key" text NOT NULL UNIQUE,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"source_language" text NOT NULL,
	"summary_en" text NOT NULL,
	"source" text NOT NULL,
	"link" text NOT NULL,
	"category" text[] NOT NULL,
	"venue" text,
	"start_date" date,
	"end_date" date,
	"start_time" time,
	"end_time" time,
	"last_run_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"embedding" vector(1536)
);
--> statement-breakpoint
CREATE TABLE "runs" (
	"run_id" text PRIMARY KEY,
	"date_from" date NOT NULL,
	"date_to" date NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "events_start_date_idx" ON "events" ("start_date");--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_last_run_id_runs_run_id_fkey" FOREIGN KEY ("last_run_id") REFERENCES "runs"("run_id");