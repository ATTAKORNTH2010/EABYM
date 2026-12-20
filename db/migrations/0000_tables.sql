CREATE TYPE "public"."account_currency" AS ENUM('USD', 'USC');--> statement-breakpoint
CREATE TYPE "public"."account_mode" AS ENUM('real', 'demo');--> statement-breakpoint
CREATE TYPE "public"."bot_status" AS ENUM('running', 'paused', 'stopped');--> statement-breakpoint
CREATE TYPE "public"."broker_account_type" AS ENUM('Raw Spread', 'Standard', 'Pro', 'Zero');--> statement-breakpoint
CREATE TYPE "public"."close_reason" AS ENUM('TP', 'SL', 'Trailing', 'Manual', 'Signal');--> statement-breakpoint
CREATE TYPE "public"."connection_status" AS ENUM('connected', 'reconnecting', 'disconnected');--> statement-breakpoint
CREATE TYPE "public"."customer_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."ea_command_status" AS ENUM('pending', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "public"."ea_command_type" AS ENUM('start', 'pause', 'stop', 'stop_and_close_all', 'close_position', 'sync_config', 'test_connection');--> statement-breakpoint
CREATE TYPE "public"."flat_by_rule" AS ENUM('none', 'pre_daily_break', 'pre_rollover', 'friday_close');--> statement-breakpoint
CREATE TYPE "public"."log_level" AS ENUM('info', 'signal', 'exec', 'warn');--> statement-breakpoint
CREATE TYPE "public"."lot_mode" AS ENUM('auto_risk', 'fixed');--> statement-breakpoint
CREATE TYPE "public"."notification_category" AS ENUM('trade', 'risk', 'system', 'master');--> statement-breakpoint
CREATE TYPE "public"."notification_severity" AS ENUM('info', 'success', 'warning', 'danger');--> statement-breakpoint
CREATE TYPE "public"."order_side" AS ENUM('BUY', 'SELL');--> statement-breakpoint
CREATE TYPE "public"."risk_level" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."session_filter" AS ENUM('all', 'london_ny', 'asian_london');--> statement-breakpoint
CREATE TYPE "public"."trading_platform" AS ENUM('MT5', 'MT4', 'cTrader');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'customer');--> statement-breakpoint
CREATE TABLE "broker_connections" (
	"trading_account_id" uuid PRIMARY KEY NOT NULL,
	"password_ciphertext" "bytea",
	"password_iv" "bytea",
	"password_tag" "bytea",
	"password_key_version" smallint,
	"password_saved_at" timestamp with time zone,
	"status" "connection_status" DEFAULT 'disconnected' NOT NULL,
	"latency_ms" integer,
	"vps_region" text,
	"last_heartbeat_at" timestamp with time zone,
	CONSTRAINT "broker_connections_password_is_encrypted" CHECK (num_nulls("broker_connections"."password_ciphertext", "broker_connections"."password_iv", "broker_connections"."password_tag", "broker_connections"."password_key_version", "broker_connections"."password_saved_at") in (0, 5) and coalesce(octet_length("broker_connections"."password_iv") = 12 and octet_length("broker_connections"."password_tag") = 16, true))
);
--> statement-breakpoint
CREATE TABLE "brokers" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"owner_customer_id" uuid,
	"name" text NOT NULL,
	"short_code" text NOT NULL,
	"platform" "trading_platform" NOT NULL,
	"server" text,
	"account_type" "broker_account_type",
	"leverage" integer,
	"commission_per_lot" numeric(18, 2),
	"avg_spread_pips" numeric(7, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brokers_leverage_positive" CHECK ("brokers"."leverage" > 0)
);
--> statement-breakpoint
CREATE TABLE "closed_trades" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"trading_account_id" uuid NOT NULL,
	"ticket" text NOT NULL,
	"symbol" text NOT NULL,
	"side" "order_side" NOT NULL,
	"lot" numeric(10, 3) NOT NULL,
	"open_price" numeric(18, 6),
	"stop_loss" numeric(18, 6),
	"take_profit" numeric(18, 6),
	"swap" numeric(18, 2) DEFAULT 0 NOT NULL,
	"commission" numeric(18, 2) DEFAULT 0 NOT NULL,
	"profit" numeric(18, 2) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"plan_name" text,
	"config_hash" text,
	"close_price" numeric(18, 6),
	"closed_at" timestamp with time zone NOT NULL,
	"close_reason" "close_reason" NOT NULL,
	"net_profit" numeric(18, 2) GENERATED ALWAYS AS (profit + swap + commission) STORED NOT NULL,
	CONSTRAINT "closed_trades_ticket_unique" UNIQUE("trading_account_id","ticket","closed_at")
);
--> statement-breakpoint
CREATE TABLE "customer_plan_grants" (
	"customer_id" uuid NOT NULL,
	"master_plan_id" uuid NOT NULL,
	"granted_by" uuid,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customer_plan_grants_customer_id_master_plan_id_pk" PRIMARY KEY("customer_id","master_plan_id")
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"package_tier_code" text NOT NULL,
	"status" "customer_status" DEFAULT 'active' NOT NULL,
	"subscription_expires_on" date NOT NULL,
	"joined_on" date DEFAULT (now() at time zone 'Asia/Bangkok')::date NOT NULL,
	"phone" text,
	"timezone" text DEFAULT 'Asia/Bangkok' NOT NULL,
	"line_handle" text,
	"telegram_handle" text,
	"kyc_verified" boolean DEFAULT false NOT NULL,
	"registered_by" uuid,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "ea_commands" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"trading_account_id" uuid NOT NULL,
	"type" "ea_command_type" NOT NULL,
	"position_ticket" text,
	"config_snapshot_id" uuid,
	"status" "ea_command_status" DEFAULT 'pending' NOT NULL,
	"error" text,
	"requested_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "ea_commands_close_has_ticket" CHECK (("ea_commands"."type" = 'close_position') = ("ea_commands"."position_ticket" is not null)),
	CONSTRAINT "ea_commands_sync_has_config" CHECK (("ea_commands"."type" = 'sync_config') = ("ea_commands"."config_snapshot_id" is not null)),
	CONSTRAINT "ea_commands_finished" CHECK (("ea_commands"."status" = 'pending') = ("ea_commands"."finished_at" is null))
);
--> statement-breakpoint
CREATE TABLE "ea_config_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"trading_account_id" uuid NOT NULL,
	"plan_version_id" uuid NOT NULL,
	"personal_plan_name" text,
	"indicators" json NOT NULL,
	"lot_mode" "lot_mode" NOT NULL,
	"fixed_lot" numeric(7, 2) NOT NULL,
	"risk_percent_per_trade" numeric(7, 2) NOT NULL,
	"max_daily_loss_percent" numeric(7, 2) NOT NULL,
	"max_drawdown_stop_percent" numeric(7, 2) NOT NULL,
	"max_open_orders" smallint NOT NULL,
	"max_trades_per_day" smallint NOT NULL,
	"min_reward_risk" numeric(7, 2) NOT NULL,
	"max_spread_x" numeric(7, 2) NOT NULL,
	"session_filter" "session_filter" NOT NULL,
	"news_filter_minutes" smallint NOT NULL,
	"flat_by" "flat_by_rule" NOT NULL,
	"config_hash" text NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ea_config_snapshots_fixed_lot_limit" CHECK ("ea_config_snapshots"."fixed_lot" between 0.01 and 1),
	CONSTRAINT "ea_config_snapshots_risk_percent_limit" CHECK ("ea_config_snapshots"."risk_percent_per_trade" between 0.5 and 5),
	CONSTRAINT "ea_config_snapshots_daily_loss_limit" CHECK ("ea_config_snapshots"."max_daily_loss_percent" between 1 and 12),
	CONSTRAINT "ea_config_snapshots_drawdown_stop_limit" CHECK ("ea_config_snapshots"."max_drawdown_stop_percent" between 1 and 100),
	CONSTRAINT "ea_config_snapshots_open_orders_limit" CHECK ("ea_config_snapshots"."max_open_orders" between 1 and 10),
	CONSTRAINT "ea_config_snapshots_trades_per_day_limit" CHECK ("ea_config_snapshots"."max_trades_per_day" between 1 and 20),
	CONSTRAINT "ea_config_snapshots_reward_risk_limit" CHECK ("ea_config_snapshots"."min_reward_risk" between 1 and 5),
	CONSTRAINT "ea_config_snapshots_spread_limit" CHECK ("ea_config_snapshots"."max_spread_x" between 1.5 and 4),
	CONSTRAINT "ea_config_snapshots_news_filter_choice" CHECK ("ea_config_snapshots"."news_filter_minutes" in (0, 15, 30, 60))
);
--> statement-breakpoint
CREATE TABLE "ea_settings" (
	"trading_account_id" uuid PRIMARY KEY NOT NULL,
	"master_plan_id" uuid NOT NULL,
	"personal_plan_id" uuid,
	"indicators" json NOT NULL,
	"lot_mode" "lot_mode" NOT NULL,
	"fixed_lot" numeric(7, 2) NOT NULL,
	"risk_percent_per_trade" numeric(7, 2) NOT NULL,
	"max_daily_loss_percent" numeric(7, 2) NOT NULL,
	"max_drawdown_stop_percent" numeric(7, 2) NOT NULL,
	"max_open_orders" smallint NOT NULL,
	"max_trades_per_day" smallint NOT NULL,
	"min_reward_risk" numeric(7, 2) NOT NULL,
	"max_spread_x" numeric(7, 2) NOT NULL,
	"session_filter" "session_filter" NOT NULL,
	"news_filter_minutes" smallint NOT NULL,
	"flat_by" "flat_by_rule" NOT NULL,
	"has_unsynced_changes" boolean DEFAULT false NOT NULL,
	"synced_config_id" uuid,
	"status" "bot_status" DEFAULT 'stopped' NOT NULL,
	"started_at" timestamp with time zone,
	CONSTRAINT "ea_settings_uptime" CHECK (("ea_settings"."status" = 'stopped') = ("ea_settings"."started_at" is null)),
	CONSTRAINT "ea_settings_fixed_lot_limit" CHECK ("ea_settings"."fixed_lot" between 0.01 and 1),
	CONSTRAINT "ea_settings_risk_percent_limit" CHECK ("ea_settings"."risk_percent_per_trade" between 0.5 and 5),
	CONSTRAINT "ea_settings_daily_loss_limit" CHECK ("ea_settings"."max_daily_loss_percent" between 1 and 12),
	CONSTRAINT "ea_settings_drawdown_stop_limit" CHECK ("ea_settings"."max_drawdown_stop_percent" between 1 and 100),
	CONSTRAINT "ea_settings_open_orders_limit" CHECK ("ea_settings"."max_open_orders" between 1 and 10),
	CONSTRAINT "ea_settings_trades_per_day_limit" CHECK ("ea_settings"."max_trades_per_day" between 1 and 20),
	CONSTRAINT "ea_settings_reward_risk_limit" CHECK ("ea_settings"."min_reward_risk" between 1 and 5),
	CONSTRAINT "ea_settings_spread_limit" CHECK ("ea_settings"."max_spread_x" between 1.5 and 4),
	CONSTRAINT "ea_settings_news_filter_choice" CHECK ("ea_settings"."news_filter_minutes" in (0, 15, 30, 60))
);
--> statement-breakpoint
CREATE TABLE "engine_logs" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "engine_logs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"trading_account_id" uuid NOT NULL,
	"level" "log_level" NOT NULL,
	"message" text NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "master_plan_versions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"master_plan_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"name" text NOT NULL,
	"version_label" text NOT NULL,
	"subtitle" text NOT NULL,
	"description" text NOT NULL,
	"master_name" text NOT NULL,
	"master_badge" text NOT NULL,
	"style" text NOT NULL,
	"symbols" text[] NOT NULL,
	"timeframe" text NOT NULL,
	"risk_level" "risk_level" NOT NULL,
	"min_capital_usd" numeric(18, 2) NOT NULL,
	"monthly_return_range" text NOT NULL,
	"win_rate" numeric(7, 2),
	"max_drawdown" numeric(7, 2),
	"profit_factor" numeric(7, 2),
	"default_lot" numeric(7, 2) NOT NULL,
	"default_risk_percent" numeric(7, 2) NOT NULL,
	"default_max_orders" smallint NOT NULL,
	"indicators" json NOT NULL,
	"cockpit" json NOT NULL,
	"config_hash" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "master_plan_versions_revision_unique" UNIQUE("master_plan_id","revision"),
	CONSTRAINT "master_plan_versions_has_symbol" CHECK (cardinality("master_plan_versions"."symbols") > 0),
	CONSTRAINT "master_plan_versions_has_indicator" CHECK (json_array_length("master_plan_versions"."indicators") > 0),
	CONSTRAINT "master_plan_versions_min_capital" CHECK ("master_plan_versions"."min_capital_usd" >= 0),
	CONSTRAINT "master_plan_versions_lot_limit" CHECK ("master_plan_versions"."default_lot" between 0.01 and 1),
	CONSTRAINT "master_plan_versions_risk_limit" CHECK ("master_plan_versions"."default_risk_percent" between 0.5 and 5),
	CONSTRAINT "master_plan_versions_orders_limit" CHECK ("master_plan_versions"."default_max_orders" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "master_plans" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notification_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"web_push" boolean DEFAULT true NOT NULL,
	"line" boolean DEFAULT true NOT NULL,
	"telegram" boolean DEFAULT true NOT NULL,
	"email" boolean DEFAULT false NOT NULL,
	"order_opened" boolean DEFAULT true NOT NULL,
	"order_closed" boolean DEFAULT true NOT NULL,
	"drawdown_warning" boolean DEFAULT true NOT NULL,
	"margin_low_alert" boolean DEFAULT true NOT NULL,
	"connection_lost" boolean DEFAULT true NOT NULL,
	"master_plan_update" boolean DEFAULT true NOT NULL,
	"daily_summary" boolean DEFAULT true NOT NULL,
	"drawdown_percent" smallint DEFAULT 5 NOT NULL,
	"margin_level_percent" smallint DEFAULT 300 NOT NULL,
	"daily_summary_time" time(0) DEFAULT '22:00' NOT NULL,
	"quiet_hours_enabled" boolean DEFAULT true NOT NULL,
	"quiet_hours_start" time(0) DEFAULT '23:30' NOT NULL,
	"quiet_hours_end" time(0) DEFAULT '07:00' NOT NULL,
	"quiet_hours_allow_critical" boolean DEFAULT true NOT NULL,
	CONSTRAINT "notification_settings_drawdown_limit" CHECK ("notification_settings"."drawdown_percent" between 2 and 15),
	CONSTRAINT "notification_settings_margin_limit" CHECK ("notification_settings"."margin_level_percent" between 100 and 800)
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"recipient_id" uuid NOT NULL,
	"category" "notification_category" NOT NULL,
	"severity" "notification_severity" NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"symbol" text,
	"amount" numeric(18, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "open_positions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"trading_account_id" uuid NOT NULL,
	"ticket" text NOT NULL,
	"symbol" text NOT NULL,
	"side" "order_side" NOT NULL,
	"lot" numeric(10, 3) NOT NULL,
	"open_price" numeric(18, 6),
	"stop_loss" numeric(18, 6),
	"take_profit" numeric(18, 6),
	"swap" numeric(18, 2) DEFAULT 0 NOT NULL,
	"commission" numeric(18, 2) DEFAULT 0 NOT NULL,
	"profit" numeric(18, 2) NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"plan_name" text,
	"config_hash" text,
	"current_price" numeric(18, 6),
	CONSTRAINT "open_positions_ticket_unique" UNIQUE("trading_account_id","ticket")
);
--> statement-breakpoint
CREATE TABLE "package_tier_plans" (
	"package_tier_code" text NOT NULL,
	"master_plan_id" uuid NOT NULL,
	CONSTRAINT "package_tier_plans_package_tier_code_master_plan_id_pk" PRIMARY KEY("package_tier_code","master_plan_id")
);
--> statement-breakpoint
CREATE TABLE "package_tiers" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort_order" smallint NOT NULL,
	CONSTRAINT "package_tiers_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "personal_plans" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"customer_id" uuid NOT NULL,
	"base_version_id" uuid NOT NULL,
	"name" text NOT NULL,
	"note" text,
	"indicators" json NOT NULL,
	"lot_mode" "lot_mode" NOT NULL,
	"fixed_lot" numeric(7, 2) NOT NULL,
	"risk_percent_per_trade" numeric(7, 2) NOT NULL,
	"max_daily_loss_percent" numeric(7, 2) NOT NULL,
	"max_drawdown_stop_percent" numeric(7, 2) NOT NULL,
	"max_open_orders" smallint NOT NULL,
	"max_trades_per_day" smallint NOT NULL,
	"min_reward_risk" numeric(7, 2) NOT NULL,
	"max_spread_x" numeric(7, 2) NOT NULL,
	"session_filter" "session_filter" NOT NULL,
	"news_filter_minutes" smallint NOT NULL,
	"flat_by" "flat_by_rule" NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "personal_plans_fixed_lot_limit" CHECK ("personal_plans"."fixed_lot" between 0.01 and 1),
	CONSTRAINT "personal_plans_risk_percent_limit" CHECK ("personal_plans"."risk_percent_per_trade" between 0.5 and 5),
	CONSTRAINT "personal_plans_daily_loss_limit" CHECK ("personal_plans"."max_daily_loss_percent" between 1 and 12),
	CONSTRAINT "personal_plans_drawdown_stop_limit" CHECK ("personal_plans"."max_drawdown_stop_percent" between 1 and 100),
	CONSTRAINT "personal_plans_open_orders_limit" CHECK ("personal_plans"."max_open_orders" between 1 and 10),
	CONSTRAINT "personal_plans_trades_per_day_limit" CHECK ("personal_plans"."max_trades_per_day" between 1 and 20),
	CONSTRAINT "personal_plans_reward_risk_limit" CHECK ("personal_plans"."min_reward_risk" between 1 and 5),
	CONSTRAINT "personal_plans_spread_limit" CHECK ("personal_plans"."max_spread_x" between 1.5 and 4),
	CONSTRAINT "personal_plans_news_filter_choice" CHECK ("personal_plans"."news_filter_minutes" in (0, 15, 30, 60))
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token_hash" "bytea" PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "sessions_token_is_hashed" CHECK (octet_length("sessions"."token_hash") = 32)
);
--> statement-breakpoint
CREATE TABLE "trading_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"customer_id" uuid NOT NULL,
	"broker_id" uuid NOT NULL,
	"server" text,
	"account_number" text NOT NULL,
	"label" text NOT NULL,
	"mode" "account_mode" NOT NULL,
	"currency" "account_currency" DEFAULT 'USD' NOT NULL,
	"balance" numeric(18, 2) DEFAULT 0 NOT NULL,
	"credit" numeric(18, 2) DEFAULT 0 NOT NULL,
	"margin_used" numeric(18, 2) DEFAULT 0 NOT NULL,
	"daily_start_equity" numeric(18, 2) DEFAULT 0 NOT NULL,
	"total_deposits" numeric(18, 2) DEFAULT 0 NOT NULL,
	"total_withdrawals" numeric(18, 2) DEFAULT 0 NOT NULL,
	"synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trading_accounts_number_unique" UNIQUE("broker_id","account_number","mode")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"member_code" text NOT NULL,
	"role" "user_role" NOT NULL,
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"must_change_password" boolean DEFAULT true NOT NULL,
	"failed_login_count" smallint DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_member_code_unique" UNIQUE("member_code"),
	CONSTRAINT "users_member_code_upper" CHECK ("users"."member_code" = upper("users"."member_code")),
	CONSTRAINT "users_password_is_hashed" CHECK ("users"."password_hash" like '$scrypt$%')
);
--> statement-breakpoint
ALTER TABLE "broker_connections" ADD CONSTRAINT "broker_connections_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brokers" ADD CONSTRAINT "brokers_owner_customer_id_customers_user_id_fk" FOREIGN KEY ("owner_customer_id") REFERENCES "public"."customers"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closed_trades" ADD CONSTRAINT "closed_trades_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_plan_grants" ADD CONSTRAINT "customer_plan_grants_customer_id_customers_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_plan_grants" ADD CONSTRAINT "customer_plan_grants_master_plan_id_master_plans_id_fk" FOREIGN KEY ("master_plan_id") REFERENCES "public"."master_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_plan_grants" ADD CONSTRAINT "customer_plan_grants_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_package_tier_code_package_tiers_code_fk" FOREIGN KEY ("package_tier_code") REFERENCES "public"."package_tiers"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_registered_by_users_id_fk" FOREIGN KEY ("registered_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_commands" ADD CONSTRAINT "ea_commands_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_commands" ADD CONSTRAINT "ea_commands_config_snapshot_id_ea_config_snapshots_id_fk" FOREIGN KEY ("config_snapshot_id") REFERENCES "public"."ea_config_snapshots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_commands" ADD CONSTRAINT "ea_commands_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_config_snapshots" ADD CONSTRAINT "ea_config_snapshots_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_config_snapshots" ADD CONSTRAINT "ea_config_snapshots_plan_version_id_master_plan_versions_id_fk" FOREIGN KEY ("plan_version_id") REFERENCES "public"."master_plan_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_config_snapshots" ADD CONSTRAINT "ea_config_snapshots_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_settings" ADD CONSTRAINT "ea_settings_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_settings" ADD CONSTRAINT "ea_settings_master_plan_id_master_plans_id_fk" FOREIGN KEY ("master_plan_id") REFERENCES "public"."master_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_settings" ADD CONSTRAINT "ea_settings_personal_plan_id_personal_plans_id_fk" FOREIGN KEY ("personal_plan_id") REFERENCES "public"."personal_plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ea_settings" ADD CONSTRAINT "ea_settings_synced_config_id_ea_config_snapshots_id_fk" FOREIGN KEY ("synced_config_id") REFERENCES "public"."ea_config_snapshots"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engine_logs" ADD CONSTRAINT "engine_logs_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "master_plan_versions" ADD CONSTRAINT "master_plan_versions_master_plan_id_master_plans_id_fk" FOREIGN KEY ("master_plan_id") REFERENCES "public"."master_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "master_plan_versions" ADD CONSTRAINT "master_plan_versions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD CONSTRAINT "notification_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_users_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "open_positions" ADD CONSTRAINT "open_positions_trading_account_id_trading_accounts_id_fk" FOREIGN KEY ("trading_account_id") REFERENCES "public"."trading_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package_tier_plans" ADD CONSTRAINT "package_tier_plans_package_tier_code_package_tiers_code_fk" FOREIGN KEY ("package_tier_code") REFERENCES "public"."package_tiers"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "package_tier_plans" ADD CONSTRAINT "package_tier_plans_master_plan_id_master_plans_id_fk" FOREIGN KEY ("master_plan_id") REFERENCES "public"."master_plans"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_plans" ADD CONSTRAINT "personal_plans_customer_id_customers_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "personal_plans" ADD CONSTRAINT "personal_plans_base_version_id_master_plan_versions_id_fk" FOREIGN KEY ("base_version_id") REFERENCES "public"."master_plan_versions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD CONSTRAINT "trading_accounts_customer_id_customers_user_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trading_accounts" ADD CONSTRAINT "trading_accounts_broker_id_brokers_id_fk" FOREIGN KEY ("broker_id") REFERENCES "public"."brokers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brokers_owner_idx" ON "brokers" USING btree ("owner_customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "brokers_shared_unique" ON "brokers" USING btree ("name","platform") WHERE "brokers"."owner_customer_id" is null;--> statement-breakpoint
CREATE INDEX "closed_trades_closed_idx" ON "closed_trades" USING btree ("trading_account_id","closed_at");--> statement-breakpoint
CREATE INDEX "customer_plan_grants_plan_idx" ON "customer_plan_grants" USING btree ("master_plan_id");--> statement-breakpoint
CREATE INDEX "customers_package_tier_idx" ON "customers" USING btree ("package_tier_code");--> statement-breakpoint
CREATE INDEX "ea_commands_pending_idx" ON "ea_commands" USING btree ("trading_account_id","created_at") WHERE "ea_commands"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "ea_config_snapshots_account_idx" ON "ea_config_snapshots" USING btree ("trading_account_id","created_at");--> statement-breakpoint
CREATE INDEX "ea_settings_plan_idx" ON "ea_settings" USING btree ("master_plan_id");--> statement-breakpoint
CREATE INDEX "engine_logs_account_idx" ON "engine_logs" USING btree ("trading_account_id","logged_at");--> statement-breakpoint
CREATE INDEX "notifications_recipient_idx" ON "notifications" USING btree ("recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "personal_plans_customer_idx" ON "personal_plans" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "trading_accounts_customer_idx" ON "trading_accounts" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree (lower("email"));