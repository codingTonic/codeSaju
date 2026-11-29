CREATE TABLE "rate_counters" (
	"scope" text NOT NULL,
	"key" text NOT NULL,
	"day" date NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_counters_scope_key_day_pk" PRIMARY KEY("scope","key","day"),
	CONSTRAINT "rate_counters_scope_check" CHECK ("rate_counters"."scope" in ('ip', 'global'))
);
--> statement-breakpoint
CREATE TABLE "readings" (
	"id" text PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"name" text NOT NULL,
	"birth" jsonb NOT NULL,
	"concern" jsonb,
	"reference_date" date NOT NULL,
	"video" jsonb DEFAULT '{"status":"idle","stage":null,"props":null,"script":null,"error":null}'::jsonb NOT NULL,
	"book_basic" jsonb DEFAULT '{"status":"idle","chapters":[],"error":null,"result":null}'::jsonb NOT NULL,
	"book_deep" jsonb DEFAULT '{"status":"idle","chapters":[],"error":null,"result":null}'::jsonb NOT NULL,
	"budget_spent" integer DEFAULT 0 NOT NULL,
	"render_path" text,
	CONSTRAINT "readings_budget_spent_check" CHECK ("readings"."budget_spent" >= 0)
);
--> statement-breakpoint
CREATE INDEX "readings_expires_at_idx" ON "readings" USING btree ("expires_at");