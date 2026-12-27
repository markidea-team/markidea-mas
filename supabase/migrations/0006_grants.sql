-- Table privileges for the API roles.
-- RLS policies decide *which rows*; these grants decide whether the role may
-- touch the table at all. Without them every query from a signed-in user fails
-- with "permission denied for table ..." and the app cannot load a profile.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant all privileges on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all privileges on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
