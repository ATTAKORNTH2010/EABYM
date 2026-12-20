-- Plan versions and synced configs are history. Personal plans and trades refer to them, and
-- their HASH has to keep describing the same values, so a change is saved as a new row.
CREATE FUNCTION reject_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% rows never change, add a new row instead', TG_TABLE_NAME;
END $$;
--> statement-breakpoint
CREATE TRIGGER master_plan_versions_frozen BEFORE UPDATE ON master_plan_versions
  FOR EACH ROW EXECUTE FUNCTION reject_update();
--> statement-breakpoint
CREATE TRIGGER ea_config_snapshots_frozen BEFORE UPDATE ON ea_config_snapshots
  FOR EACH ROW EXECUTE FUNCTION reject_update();
