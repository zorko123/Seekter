-- Scheduled plan changes: downgrades and yearly→yearly upgrades at next billing date (no mid-cycle charge/credit).
-- Table: change-plan (insert), cron apply-scheduled-downgrades (apply at effective_at).

create table if not exists public.scheduled_downgrades (
  id uuid primary key default gen_random_uuid(),
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  current_product_id text not null,
  target_product_id text not null,
  target_plan_id text not null,
  target_interval text not null,
  change_type text not null default 'downgrade' check (change_type in ('downgrade', 'upgrade')),
  effective_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'applied', 'cancelled', 'failed')),
  created_at timestamptz default now(),
  applied_at timestamptz
);

create index if not exists idx_scheduled_downgrades_pending_effective
  on public.scheduled_downgrades (effective_at)
  where status = 'pending';

create index if not exists idx_scheduled_downgrades_subscription
  on public.scheduled_downgrades (subscription_id);

comment on table public.scheduled_downgrades is 'Downgrades and yearly→yearly upgrades scheduled for next billing date; cron applies via Dodo changePlan full_immediately at effective_at.';

-- Add change_type if table already existed without it
alter table public.scheduled_downgrades
  add column if not exists change_type text not null default 'downgrade';

-- Pending upgrade (for UI: "Will upgrade to X on [date]")
alter table public.user_profiles
  add column if not exists pending_upgrade_to text;

alter table public.user_profiles
  add column if not exists pending_upgrade_interval text;

-- Optional: run the apply job via Supabase pg_cron (if you prefer over Vercel Cron).
-- 1. Enable pg_cron and pg_net in Supabase dashboard (Database → Extensions).
-- 2. Schedule a request to your deployed Next.js API every hour:
--    select net.http_get(
--      url := 'https://your-app.vercel.app/api/cron/apply-scheduled-downgrades',
--      headers := '{"Authorization": "Bearer YOUR_CRON_SECRET"}'::jsonb
--    );
-- Or use Vercel Cron (see vercel.json): path /api/cron/apply-scheduled-downgrades, schedule "0 * * * *" (hourly).
