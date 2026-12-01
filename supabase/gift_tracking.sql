-- ============================================================================
-- Gift reservation tracking
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- The app generates a random tracking code on the guest's device and stores it
-- in localStorage. Guests can check their own reservation status with it.
-- ============================================================================

alter table public.gift_reservations
  add column if not exists tracking_code text;

create unique index if not exists gift_reservations_tracking_code_idx
  on public.gift_reservations (tracking_code)
  where tracking_code is not null;

create or replace function public.get_gift_status(p_code text)
returns table (
  gift_title text,
  amount numeric,
  status text,
  gift_method text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    g.title as gift_title,
    r.amount,
    r.status,
    r.gift_method,
    r.created_at
  from public.gift_reservations as r
  join public.gift_items as g on g.id = r.gift_item_id
  where r.tracking_code = p_code
  limit 1;
$$;

revoke all on function public.get_gift_status(text) from public;
grant execute on function public.get_gift_status(text) to anon, authenticated;

notify pgrst, 'reload schema';
