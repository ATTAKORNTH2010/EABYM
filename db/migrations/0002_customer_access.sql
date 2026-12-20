-- What a customer may read and change.
--
-- A customer's queries run as the role eabym_customer, for one customer at a time: see asCustomer()
-- in db/connect.ts. The policies hide every other customer's rows, whatever the query asks for, and
-- the grants list everything the role can do. A new table gives it nothing until a migration does.
--
-- Sign-in, the Admin's screens and the EA use the owner's connection, which skips the policies.
-- Their checks belong in the API.

DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'eabym_customer') THEN
    CREATE ROLE eabym_customer NOLOGIN;
  END IF;
END $$;
--> statement-breakpoint
GRANT eabym_customer TO CURRENT_USER WITH INHERIT FALSE, SET TRUE;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO eabym_customer;
--> statement-breakpoint
CREATE FUNCTION current_customer_id() RETURNS uuid LANGUAGE sql STABLE
  RETURN nullif(current_setting('app.customer_id', true), '')::uuid;
--> statement-breakpoint

ALTER TABLE users ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE package_tiers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE package_tier_plans ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE master_plans ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE master_plan_versions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE customer_plan_grants ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE personal_plans ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE brokers ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE trading_accounts ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE broker_connections ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE ea_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE ea_config_snapshots ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE ea_commands ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE engine_logs ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE open_positions ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE closed_trades ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE notification_settings ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

-- Profile. Without the password hash, the sign-in lockout and the Admin's notes.
GRANT
  SELECT (id, member_code, role, email, full_name, display_name, must_change_password),
  UPDATE (email, full_name, display_name)
  ON users TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON users TO eabym_customer USING (id = current_customer_id());--> statement-breakpoint

GRANT
  SELECT (user_id, package_tier_code, status, subscription_expires_on, joined_on, phone, timezone,
    line_handle, telegram_handle, kyc_verified),
  UPDATE (phone)
  ON customers TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON customers TO eabym_customer USING (user_id = current_customer_id());--> statement-breakpoint

GRANT SELECT ON package_tiers TO eabym_customer;--> statement-breakpoint
CREATE POLICY everyone ON package_tiers TO eabym_customer USING (true);--> statement-breakpoint

-- Plans: only those the Admin granted
GRANT SELECT ON customer_plan_grants, master_plans, master_plan_versions TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON customer_plan_grants TO eabym_customer
  USING (customer_id = current_customer_id());--> statement-breakpoint
CREATE POLICY granted ON master_plans TO eabym_customer
  USING (id IN (SELECT master_plan_id FROM customer_plan_grants));--> statement-breakpoint
CREATE POLICY granted ON master_plan_versions TO eabym_customer
  USING (master_plan_id IN (SELECT master_plan_id FROM customer_plan_grants));--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON personal_plans TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON personal_plans TO eabym_customer
  USING (customer_id = current_customer_id())
  WITH CHECK (
    customer_id = current_customer_id()
    AND base_version_id IN (SELECT id FROM master_plan_versions)
  );--> statement-breakpoint

-- Brokers: the shared ones, and those the customer added
GRANT SELECT, INSERT ON brokers TO eabym_customer;--> statement-breakpoint
CREATE POLICY shared_or_own ON brokers TO eabym_customer
  USING (owner_customer_id IS NULL OR owner_customer_id = current_customer_id())
  WITH CHECK (owner_customer_id = current_customer_id());--> statement-breakpoint

-- Trading accounts. Balances only change through the EA.
GRANT SELECT, UPDATE (broker_id, server) ON trading_accounts TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON trading_accounts TO eabym_customer
  USING (customer_id = current_customer_id())
  WITH CHECK (customer_id = current_customer_id() AND broker_id IN (SELECT id FROM brokers));--> statement-breakpoint

-- The MT4/MT5 password can be set but not read back, not even encrypted
GRANT
  SELECT (trading_account_id, password_saved_at, status, latency_ms, vps_region, last_heartbeat_at),
  UPDATE (password_ciphertext, password_iv, password_tag, password_key_version, password_saved_at)
  ON broker_connections TO eabym_customer;--> statement-breakpoint
CREATE POLICY own_account ON broker_connections TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts));--> statement-breakpoint

-- EA: choose a granted plan, tune it, sync it, send commands. Its state only changes through the EA.
GRANT
  SELECT,
  UPDATE (master_plan_id, personal_plan_id, indicators, lot_mode, fixed_lot, risk_percent_per_trade,
    max_daily_loss_percent, max_drawdown_stop_percent, max_open_orders, max_trades_per_day,
    min_reward_risk, max_spread_x, session_filter, news_filter_minutes, flat_by,
    has_unsynced_changes)
  ON ea_settings TO eabym_customer;--> statement-breakpoint
CREATE POLICY own_account ON ea_settings TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts))
  WITH CHECK (
    trading_account_id IN (SELECT id FROM trading_accounts)
    AND master_plan_id IN (SELECT master_plan_id FROM customer_plan_grants)
    AND (personal_plan_id IS NULL OR personal_plan_id IN (SELECT id FROM personal_plans))
  );--> statement-breakpoint

GRANT SELECT, INSERT ON ea_config_snapshots TO eabym_customer;--> statement-breakpoint
CREATE POLICY own_account ON ea_config_snapshots TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts))
  WITH CHECK (
    trading_account_id IN (SELECT id FROM trading_accounts)
    AND plan_version_id IN (SELECT id FROM master_plan_versions)
    AND created_by = current_customer_id()
  );--> statement-breakpoint

GRANT SELECT, INSERT ON ea_commands TO eabym_customer;--> statement-breakpoint
CREATE POLICY own_account ON ea_commands TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts))
  WITH CHECK (
    trading_account_id IN (SELECT id FROM trading_accounts)
    AND (config_snapshot_id IS NULL OR config_snapshot_id IN (SELECT id FROM ea_config_snapshots))
    AND requested_by = current_customer_id()
    AND status = 'pending'
  );--> statement-breakpoint

-- Written by the EA, read by the customer
GRANT SELECT ON engine_logs, open_positions, closed_trades TO eabym_customer;--> statement-breakpoint
CREATE POLICY own_account ON engine_logs TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts));--> statement-breakpoint
CREATE POLICY own_account ON open_positions TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts));--> statement-breakpoint
CREATE POLICY own_account ON closed_trades TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts));--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE (read_at) ON notifications TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON notifications TO eabym_customer USING (recipient_id = current_customer_id());--> statement-breakpoint
GRANT SELECT, UPDATE ON notification_settings TO eabym_customer;--> statement-breakpoint
CREATE POLICY own ON notification_settings TO eabym_customer USING (user_id = current_customer_id());
