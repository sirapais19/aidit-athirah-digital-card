-- ============================================================================
-- Invitation opens for Aidit & Athirah
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- Each row = one guest pressed "Buka jemputan" on the cover.
-- The app can only INSERT. Nobody can read guest data with the public anon key;
-- you read the summary in the SQL Editor (or with the service role).
-- ============================================================================

create table if not exists public.invitation_opens (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  guest_name text,
  source text,
  referrer text,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists invitation_opens_created_at_idx
  on public.invitation_opens (created_at desc);

create index if not exists invitation_opens_visitor_idx
  on public.invitation_opens (visitor_id, created_at desc);

alter table public.invitation_opens enable row level security;

-- Guests may record an open, but cannot read, edit or delete rows.
drop policy if exists "Guests can record an invitation open" on public.invitation_opens;
create policy "Guests can record an invitation open"
  on public.invitation_opens
  for insert
  to anon, authenticated
  with check (
    char_length(visitor_id) between 8 and 100
    and (guest_name is null or char_length(guest_name) <= 120)
    and (source is null or char_length(source) <= 120)
    and (referrer is null or char_length(referrer) <= 500)
    and (user_agent is null or char_length(user_agent) <= 500)
  );

grant insert on public.invitation_opens to anon, authenticated;

-- ============================================================================
-- Summary view
-- Run this to see the numbers:
--   select * from public.invitation_stats;
-- ============================================================================

drop view if exists public.invitation_stats;

create view public.invitation_stats as
select
  count(*)::bigint as total_opens,
  count(distinct visitor_id)::bigint as unique_visitors,
  (count(distinct guest_name) filter (where guest_name is not null and guest_name <> ''))::bigint as named_guests,
  (count(*) filter (where created_at >= date_trunc('day', now())))::bigint as opens_today,
  (count(distinct visitor_id) filter (where created_at >= date_trunc('day', now())))::bigint as visitors_today,
  (count(*) filter (where created_at >= now() - interval '7 days'))::bigint as opens_last_7_days,
  min(created_at) as first_open,
  max(created_at) as last_open
from public.invitation_opens;

-- Keep the numbers private. Only the SQL Editor / service role can read this view.
revoke all on public.invitation_stats from anon, authenticated;
grant select on public.invitation_stats to service_role;

notify pgrst, 'reload schema';

-- ============================================================================
-- Useful queries (paste in SQL Editor)
-- ============================================================================
-- Daily breakdown:
-- select date_trunc('day', created_at)::date as day,
--        count(*) as opens,
--        count(distinct visitor_id) as unique_visitors
-- from public.invitation_opens
-- group by 1
-- order by 1 desc;
--
-- Opens per guest name:
-- select coalesce(guest_name, 'Tanpa nama') as guest,
--        count(*) as opens,
--        max(created_at) as last_open
-- from public.invitation_opens
-- group by 1
-- order by 2 desc;
--
-- Latest opens:
-- select guest_name, source, created_at
-- from public.invitation_opens
-- order by created_at desc
-- limit 50;
