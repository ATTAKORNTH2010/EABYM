ALTER TYPE "public"."close_reason" ADD VALUE 'Stop Out';--> statement-breakpoint
ALTER TYPE "public"."trading_platform" ADD VALUE 'API';--> statement-breakpoint
ALTER TABLE "closed_trades" DROP CONSTRAINT "closed_trades_ticket_unique";--> statement-breakpoint
ALTER TABLE "closed_trades" ALTER COLUMN "opened_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "open_positions" ALTER COLUMN "profit" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "trading_accounts" ALTER COLUMN "currency" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "trading_accounts" ALTER COLUMN "currency" SET DEFAULT 'USD';--> statement-breakpoint
ALTER TABLE "broker_connections" ADD COLUMN "api_key_id" text;--> statement-breakpoint
ALTER TABLE "broker_connections" ADD COLUMN "access_point" text;--> statement-breakpoint
ALTER TABLE "broker_connections" ADD COLUMN "problem" text;--> statement-breakpoint
ALTER TABLE "closed_trades" ADD COLUMN "deal_id" text;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD COLUMN "account_type" text;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD COLUMN "leverage" text;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD COLUMN "equity" numeric(18, 2);--> statement-breakpoint
ALTER TABLE "closed_trades" ADD CONSTRAINT "closed_trades_deal_unique" UNIQUE("trading_account_id","deal_id");--> statement-breakpoint
ALTER TABLE "broker_connections" ADD CONSTRAINT "broker_connections_api_key_is_whole" CHECK ("broker_connections"."api_key_id" is null or "broker_connections"."password_ciphertext" is not null);--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD CONSTRAINT "trading_accounts_currency_code" CHECK ("trading_accounts"."currency" ~ '^[A-Z]{3}$');--> statement-breakpoint
DROP TYPE "public"."account_currency";