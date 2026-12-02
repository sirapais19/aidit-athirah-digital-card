-- ============================================================================
-- Cross-device RSVP lookup
-- Run this after rsvp_wish_link.sql.
--
-- The public key cannot read rsvp_entries (see rsvp_entries_access.sql), so a
-- guest who RSVPs on a second device cannot see that their record already
-- exists. This security-definer function returns a tiny summary for an exact
-- name match so the app can offer "kemaskini rekod ini" instead of creating a
-- duplicate row.
--
-- It never returns contact details and only matches the normalised name.
-- ============================================================================

create or replace function public.lookup_rsvp_by_name(p_name text)
returns table (
  id uuid,
  name text,
  attendance text,
  pax integer,
  wishes text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with wanted as (
    select lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'))) as name_key
  )
  select
    r.id,
    r.name,
    r.attendance,
    r.pax,
    r.wishes,
    r.created_at
  from public.rsvp_entries r, wanted w
  where length(w.name_key) >= 3
    and lower(btrim(regexp_replace(coalesce(r.name, ''), '\s+', ' ', 'g'))) = w.name_key
  order by r.created_at desc
  limit 5;
$$;

revoke all on function public.lookup_rsvp_by_name(text) from public;
grant execute on function public.lookup_rsvp_by_name(text) to anon, authenticated;

notify pgrst, 'reload schema';
