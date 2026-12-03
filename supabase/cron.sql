-- Egostix Outbound Engine: Supabase pg_cron + pg_net Follow-Up Scheduler
-- Run this in Supabase SQL Editor AFTER deploying your Next.js app.
-- Replace YOUR_APP_URL and YOUR_CRON_SECRET with your production values.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Unschedule existing job if re-running
select cron.unschedule('egostix-auto-followups')
where exists (
  select 1 from cron.job where jobname = 'egostix-auto-followups'
);

-- Trigger /api/followups/process every 15 minutes
select cron.schedule(
  'egostix-auto-followups',
  '*/15 * * * *',
  $$
  select
    net.http_post(
      url := 'https://YOUR_APP_URL/api/followups/process',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_CRON_SECRET'
      ),
      body := jsonb_build_object('source', 'cron')
    ) as request_id;
  $$
);
