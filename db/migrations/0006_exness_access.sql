-- A customer sees why their account could not be read. The new api_key_id and access_point stay
-- hidden, as 0002_customer_access.sql gives broker_connections out column by column.
GRANT SELECT (problem) ON broker_connections TO eabym_customer;
