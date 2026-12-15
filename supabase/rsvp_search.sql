-- ============================================================================
-- Partial-name RSVP search for "Cari rekod saya"
-- Run this after rsvp_lookup.sql.
--
-- A guest who forgets the exact name they used (for example "Aidit" when the
-- RSVP was "Aiditttttt") can still find their record. Matching is a
-- case-insensitive "contains" check on the normalised name. Like the exact
-- lookup, it returns only a small summary (no contact details), at most 5 rows.
--
-- The query must be at least 3 characters so a single letter cannot list
-- guests. LIKE wildcards in the query are escaped so they match literally.
-- ============================================================================

create or replace function public.search_rsvp_by_name(p_query text)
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
    select lower(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g'))) as query_key
  ),
  escaped as (
    select replace(replace(replace(query_key, '\', '\\'), '%', '\%'), '_', '\_') as pattern_key,
           query_key
    from wanted
  )
  select
    r.id,
    r.name,
    r.attendance,
    r.pax,
    r.wishes,
    r.created_at
  from public.rsvp_entries r, escaped e
  where length(e.query_key) >= 3
    and lower(btrim(regexp_replace(coalesce(r.name, ''), '\s+', ' ', 'g')))
        like '%' || e.pattern_key || '%'
  order by
    (lower(btrim(regexp_replace(coalesce(r.name, ''), '\s+', ' ', 'g'))) = e.query_key) desc,
    r.created_at desc
  limit 5;
$$;

revoke all on function public.search_rsvp_by_name(text) from public;
grant execute on function public.search_rsvp_by_name(text) to anon, authenticated;

notify pgrst, 'reload schema';
