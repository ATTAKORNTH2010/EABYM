-- Only the API's own connection reads and changes sign-ups. Customers get no rights here, so the
-- role eabym_customer from 0002_customer_access.sql sees nothing.
ALTER TABLE sign_ups ENABLE ROW LEVEL SECURITY;
