-- ============================================================================
-- Part A verification — read-only. Safe to run any time.
-- Supabase Dashboard > SQL Editor > paste this whole file > Run.
--
-- Setiap baris mesti "ADA". Kalau ada "TIADA / BELUM", run fail SQL yang
-- dinyatakan dalam kolum "fail".
-- ============================================================================

with checks as (
  -- ---- Tables -------------------------------------------------------------
  select 'Table' as bahagian, 'rsvp_entries' as item,
         'supabase/wishes.sql' as fail
  where to_regclass('public.rsvp_entries') is null

  union all select 'Table', 'wishes', 'supabase/wishes.sql'
  where to_regclass('public.wishes') is null

  union all select 'Table', 'gift_items', 'supabase/gift_registry.sql'
  where to_regclass('public.gift_items') is null

  union all select 'Table', 'gift_reservations', 'supabase/gift_registry.sql'
  where to_regclass('public.gift_reservations') is null

  union all select 'Table', 'journey_likes', 'supabase/journey_interactions.sql'
  where to_regclass('public.journey_likes') is null

  union all select 'Table', 'journey_comments', 'supabase/journey_interactions.sql'
  where to_regclass('public.journey_comments') is null

  union all select 'Table', 'invitation_opens', 'supabase/invitation_opens.sql'
  where to_regclass('public.invitation_opens') is null

  union all select 'Table', 'donations', 'supabase/gift_wishlist.sql'
  where to_regclass('public.donations') is null

  -- ---- Views (7 report views + 2 stats) -----------------------------------
  union all select 'View', 'rsvp_report', 'supabase/reports.sql'
  where to_regclass('public.rsvp_report') is null

  union all select 'View', 'rsvp_summary', 'supabase/reports.sql'
  where to_regclass('public.rsvp_summary') is null

  union all select 'View', 'wish_report', 'supabase/reports.sql'
  where to_regclass('public.wish_report') is null

  union all select 'View', 'gift_report', 'supabase/reports.sql'
  where to_regclass('public.gift_report') is null

  union all select 'View', 'donation_report', 'supabase/reports.sql'
  where to_regclass('public.donation_report') is null

  union all select 'View', 'donation_summary', 'supabase/reports.sql'
  where to_regclass('public.donation_summary') is null

  union all select 'View', 'journey_comment_report', 'supabase/reports.sql'
  where to_regclass('public.journey_comment_report') is null

  union all select 'View', 'journey_stats', 'supabase/journey_interactions.sql'
  where to_regclass('public.journey_stats') is null

  union all select 'View', 'invitation_stats', 'supabase/invitation_opens.sql'
  where to_regclass('public.invitation_stats') is null

  -- ---- Functions ----------------------------------------------------------
  union all select 'Function', 'update_rsvp_entry', 'supabase/update_rsvp_entry.sql'
  where not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'update_rsvp_entry'
  )

  union all select 'Function', 'toggle_journey_like', 'supabase/journey_interactions.sql'
  where not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'toggle_journey_like'
  )

  union all select 'Function', 'journey_comment_rate_limit', 'supabase/journey_interactions.sql'
  where not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'journey_comment_rate_limit'
  )

  union all select 'Function', 'get_gift_status', 'supabase/gift_tracking.sql'
  where not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'get_gift_status'
  )

  -- ---- Policies -----------------------------------------------------------
  union all select 'Policy', 'rsvp_entries insert', 'supabase/rsvp_entries_access.sql'
  where not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rsvp_entries' and cmd = 'INSERT'
  )

  -- ---- Columns ------------------------------------------------------------
  union all select 'Column', 'gift_reservations.tracking_code', 'supabase/gift_tracking.sql'
  where not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'gift_reservations'
      and column_name = 'tracking_code'
  )

  -- ---- Trigger ------------------------------------------------------------
  union all select 'Trigger', 'journey_comments.journey_comment_rate_limit',
         'supabase/journey_interactions.sql (re-run)'
  where not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relname = 'journey_comments'
      and t.tgname = 'journey_comment_rate_limit'
  )
)
select bahagian, item, 'TIADA — run ' || fail as status
from checks

union all

-- Kalau semua ada, baris ini yang keluar.
select '✅', 'SEMUA LENGKAP', 'Part A Supabase siap' as status
where not exists (select 1 from checks)

union all

select '—', 'JUMLAH MASALAH', count(*)::text || ' item perlu dibaiki'
from checks
having count(*) > 0

order by bahagian, item;
