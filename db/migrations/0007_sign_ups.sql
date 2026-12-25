CREATE TABLE "sign_ups" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"line_handle" text,
	"telegram_handle" text,
	"package_tier_code" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_ups_password_is_hashed" CHECK ("sign_ups"."password_hash" like '$scrypt$%')
);
--> statement-breakpoint
ALTER TABLE "sign_ups" ADD CONSTRAINT "sign_ups_package_tier_code_package_tiers_code_fk" FOREIGN KEY ("package_tier_code") REFERENCES "public"."package_tiers"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sign_ups_email_unique" ON "sign_ups" USING btree (lower("email"));