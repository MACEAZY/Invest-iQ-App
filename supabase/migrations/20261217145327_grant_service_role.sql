-- grant_service_role
-- This project doesn't give service_role default privileges on new tables.
-- Server code (edge functions, future payment webhooks) runs as service_role.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
