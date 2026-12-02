-- ============================================================================
-- Lightweight abuse protection for guests
-- Run this after rsvp_wish_link.sql.
--
-- Adds visitor_id to wishes/rsvp_entries, then rate-limits:
--   * one wish per visitor every 10 seconds
--   * one new RSVP per visitor every 60 seconds
-- The public key is still write-only; this is a speed bump, not a replacement
-- for monitoring the dashboard.
-- ============================================================================

alter table public.wishes
  add column if not exists visitor_id text;

alter table public.rsvp_entries
  add column if not exists visitor_id text;

create index if not exists wishes_visitor_rate_idx
  on public.wishes (visitor_id, created_at desc);

create index if not exists rsvp_entries_visitor_rate_idx
  on public.rsvp_entries (visitor_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Create RSVP with visitor id (7-argument version)
-- ----------------------------------------------------------------------------
create or replace function public.create_rsvp_entry(
  p_id uuid,
  p_wish_id uuid,
  p_name text,
  p_attendance text,
  p_pax integer,
  p_wishes text,
  p_visitor_id text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := left(btrim(coalesce(p_name, '')), 120);
  clean_wish text := nullif(left(btrim(coalesce(p_wishes, '')), 1000), '');
  clean_visitor text := nullif(left(btrim(coalesce(p_visitor_id, '')), 100), '');
begin
  if p_id is null or p_wish_id is null then
    raise exception 'RSVP id and wish id are required';
  end if;

  if clean_name = '' then
    raise exception 'Name is required';
  end if;

  if p_attendance not in ('Attending', 'Maybe', 'Unable to attend') then
    raise exception 'Invalid attendance value';
  end if;

  if clean_wish is null or length(clean_wish) < 3 then
    raise exception 'Ucapan wajib diisi untuk RSVP (sekurang-kurangnya 3 aksara).';
  end if;

  insert into public.wishes (id, name, message, source, visitor_id)
  values (p_wish_id, clean_name, clean_wish, 'rsvp', clean_visitor)
  on conflict (id) do update
    set name = excluded.name,
        message = excluded.message,
        source = excluded.source,
        visitor_id = coalesce(excluded.visitor_id, public.wishes.visitor_id);

  insert into public.rsvp_entries (id, wish_id, name, attendance, pax, wishes, visitor_id)
  values (
    p_id,
    p_wish_id,
    clean_name,
    p_attendance,
    least(20, greatest(0, coalesce(p_pax, 0))),
    clean_wish,
    clean_visitor
  )
  on conflict (id) do update
    set wish_id = excluded.wish_id,
        name = excluded.name,
        attendance = excluded.attendance,
        pax = excluded.pax,
        wishes = excluded.wishes,
        visitor_id = coalesce(excluded.visitor_id, public.rsvp_entries.visitor_id);
end;
$$;

revoke all on function public.create_rsvp_entry(uuid, uuid, text, text, integer, text, text) from public;
grant execute on function public.create_rsvp_entry(uuid, uuid, text, text, integer, text, text)
  to anon, authenticated;

-- The 6-argument version from rsvp_wish_link.sql becomes ambiguous once the
-- 7-argument version exists: PostgREST cannot choose between them when the
-- caller omits p_visitor_id (error PGRST203). Drop the old signature. The
-- 7-argument function has a default for p_visitor_id, so 6-argument calls
-- still resolve to it.
drop function if exists public.create_rsvp_entry(uuid, uuid, text, text, integer, text);

-- ----------------------------------------------------------------------------
-- Triggers
-- ----------------------------------------------------------------------------
create or replace function public.wish_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.visitor_id is not null and exists (
    select 1
    from public.wishes
    where visitor_id = new.visitor_id
      and created_at > now() - interval '10 seconds'
  ) then
    raise exception 'Sila tunggu sebentar sebelum menghantar ucapan lagi.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists wish_rate_limit on public.wishes;
create trigger wish_rate_limit
  before insert on public.wishes
  for each row execute function public.wish_rate_limit();

create or replace function public.rsvp_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.visitor_id is not null and exists (
    select 1
    from public.rsvp_entries
    where visitor_id = new.visitor_id
      and created_at > now() - interval '60 seconds'
  ) then
    raise exception 'Sila tunggu sebentar sebelum menghantar RSVP lagi.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists rsvp_rate_limit on public.rsvp_entries;
create trigger rsvp_rate_limit
  before insert on public.rsvp_entries
  for each row execute function public.rsvp_rate_limit();

notify pgrst, 'reload schema';
