-- The packages and brokers offered on screen. Every environment needs these rows.
INSERT INTO package_tiers (code, name, sort_order) VALUES
  ('starter', 'Starter', 1),
  ('pro_trader', 'Pro Trader', 2),
  ('vip_institutional', 'VIP Institutional', 3);
--> statement-breakpoint
INSERT INTO brokers (name, short_code, platform) VALUES
  ('Exness', 'EX', 'MT5'),
  ('XM', 'XM', 'MT4'),
  ('Murrand', 'MR', 'MT5');
