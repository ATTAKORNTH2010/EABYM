CREATE TYPE "public"."signal_outcome" AS ENUM('ready', 'filtered', 'blocked');--> statement-breakpoint
CREATE TABLE "plan_signals" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"trading_account_id" uuid NOT NULL,
	"config_snapshot_id" uuid NOT NULL,
	"plan_name" text NOT NULL,
	"symbol" text NOT NULL,
	"timeframe" text NOT NULL,
	"bar_closed_at" timestamp with time zone NOT NULL,
	"side" "order_side" NOT NULL,
	"outcome" "signal_outcome" NOT NULL,
	"reason" text,
	"readings" json NOT NULL,
	"lot" numeric(10, 3),
	"entry_price" numeric(18, 6),
	"stop_loss" numeric(18, 6),
	"take_profit" numeric(18, 6),
	"loss" numeric(18, 2),
	"gain" numeric(18, 2),
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_signals_bar_unique" UNIQUE("trading_account_id","bar_closed_at","symbol","timeframe"),
	CONSTRAINT "plan_signals_reason" CHECK (("plan_signals"."outcome" = 'ready') = ("plan_signals"."reason" is null)),
	CONSTRAINT "plan_signals_order_is_whole" CHECK (num_nulls("plan_signals"."lot", "plan_signals"."entry_price", "plan_signals"."stop_loss", "plan_signals"."take_profit", "plan_signals"."loss", "plan_signals"."gain") = case when "plan_signals"."outcome" = 'ready' then 0 else 6 end)
);
--> statement-breakpoint
ALTER TABLE "ea_settings" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ea_settings" ADD COLUMN "check_note" text;--> statement-breakpoint
ALTER TABLE "plan_signals" ADD CONSTRAINT "plan_signals_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_signals" ADD CONSTRAINT "plan_signals_config_snapshot_id_ea_config_snapshots_id_fk" FOREIGN KEY ("config_snapshot_id") REFERENCES "public"."ea_config_snapshots"("id") ON DELETE no action ON UPDATE no action;