ALTER TABLE "readings" ADD COLUMN "story" jsonb DEFAULT '{"status":"idle","stage":null,"current":null,"next":null,"error":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "story_render_path" text;--> statement-breakpoint
ALTER TABLE "readings" ADD COLUMN "story_budget_spent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "readings" ADD CONSTRAINT "readings_story_budget_spent_check" CHECK ("readings"."story_budget_spent" >= 0);