-- Written by the API when a bar has closed, read by the customer. The new checked_at and check_note
-- of ea_settings are readable too, as 0002_customer_access.sql gives that table out as a whole.
ALTER TABLE plan_signals ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
GRANT SELECT ON plan_signals TO eabym_customer;
--> statement-breakpoint
CREATE POLICY own_account ON plan_signals TO eabym_customer
  USING (trading_account_id IN (SELECT id FROM trading_accounts));
