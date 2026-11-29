CREATE TYPE "public"."option_pricing_mode" AS ENUM('per_unit', 'flat');--> statement-breakpoint
CREATE TABLE "product_options" (
	"id" text PRIMARY KEY NOT NULL,
	"product_id" text NOT NULL,
	"label" text NOT NULL,
	"extra_price" numeric(10, 2) DEFAULT '0' NOT NULL,
	"pricing_mode" "option_pricing_mode" DEFAULT 'per_unit' NOT NULL,
	"is_available" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "product_options_extra_price_check" CHECK ("product_options"."extra_price" >= 0 AND "product_options"."extra_price" <= 99999.99)
);
--> statement-breakpoint
ALTER TABLE "product_options" ADD CONSTRAINT "product_options_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_options_product_idx" ON "product_options" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_options_product_label_unique" ON "product_options" USING btree ("product_id",lower("label"));