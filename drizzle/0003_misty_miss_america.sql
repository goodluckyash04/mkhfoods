CREATE TABLE "price_change_batches" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text NOT NULL,
	"scope_summary" text NOT NULL,
	"undone_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "price_history" ADD COLUMN "batch_id" text;--> statement-breakpoint
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_batch_id_price_change_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."price_change_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "price_history_batch_idx" ON "price_history" USING btree ("batch_id");