ALTER TYPE "public"."session_filter" ADD VALUE 'asian';--> statement-breakpoint
ALTER TYPE "public"."session_filter" ADD VALUE 'london';--> statement-breakpoint
ALTER TYPE "public"."session_filter" ADD VALUE 'new_york';--> statement-breakpoint
-- From now on a plan starts while its market is open, and stops when it closes. Whoever started one
-- before starts it again.
UPDATE "ea_settings" SET "status" = 'stopped', "started_at" = NULL WHERE "status" <> 'stopped';
