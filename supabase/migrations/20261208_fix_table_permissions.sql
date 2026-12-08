-- Migration: Fix table-level permissions for all public schema tables
-- Ensures authenticated and service_role have full access governed by RLS.

grant usage on schema public to authenticated, service_role;

grant all on table public.campaign_folders to authenticated, service_role;
grant all on table public.sequence_templates to authenticated, service_role;
grant all on table public.leads to authenticated, service_role;
grant all on table public.follow_up_jobs to authenticated, service_role;
grant all on table public.sent_messages to authenticated, service_role;

grant all on all sequences in schema public to authenticated, service_role;
