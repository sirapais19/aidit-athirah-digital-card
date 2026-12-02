-- ============================================================================
-- Link each RSVP to its wish row and make create/update transactional
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- After this:
--   create_rsvp_entry()      inserts the wish + RSVP in one transaction.
--   update_rsvp_entry_v2()   updates the RSVP and its linked wish together.
-- Legacy rows with wish_id = null are linked automatically on their next edit.
-- ============================================================================

alter table public.rsvp_entries
  add column if not exists wish_id uuid;

alter table public.wishes
  add column if not exists source text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'rsvp_entries_wish_id_fkey'
  ) then
    alter table public.rsvp_entries
      add constraint rsvp_entries_wish_id_fkey
      foreign key (wish_id) references public.wishes(id) on delete set null;
  end if;
end $$;

create index if not exists rsvp_entries_wish_id_idx
  on public.rsvp_entries (wish_id);

-- ----------------------------------------------------------------------------
-- Create: wish + RSVP in one transaction
-- ----------------------------------------------------------------------------
create or replace function public.create_rsvp_entry(
  p_id uuid,
  p_wish_id uuid,
  p_name text,
  p_attendance text,
  p_pax integer,
  p_wishes text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := left(btrim(coalesce(p_name, '')), 120);
  clean_wish text := nullif(left(btrim(coalesce(p_wishes, '')), 1000), '');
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

  insert into public.wishes (id, name, message, source)
  values (p_wish_id, clean_name, clean_wish, 'rsvp')
  on conflict (id) do update
    set name = excluded.name,
        message = excluded.message,
        source = excluded.source;

  insert into public.rsvp_entries (id, wish_id, name, attendance, pax, wishes)
  values (
    p_id,
    p_wish_id,
    clean_name,
    p_attendance,
    least(20, greatest(0, coalesce(p_pax, 0))),
    clean_wish
  )
  on conflict (id) do update
    set wish_id = excluded.wish_id,
        name = excluded.name,
        attendance = excluded.attendance,
        pax = excluded.pax,
        wishes = excluded.wishes;
end;
$$;

revoke all on function public.create_rsvp_entry(uuid, uuid, text, text, integer, text) from public;
grant execute on function public.create_rsvp_entry(uuid, uuid, text, text, integer, text)
  to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Update: RSVP + linked wish in one transaction
-- ----------------------------------------------------------------------------
create or replace function public.update_rsvp_entry_v2(
  p_id uuid,
  p_name text,
  p_attendance text,
  p_pax integer,
  p_wishes text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_name text := left(btrim(coalesce(p_name, '')), 120);
  clean_wish text := nullif(left(btrim(coalesce(p_wishes, '')), 1000), '');
  linked_wish_id uuid;
  updated_rows integer;
begin
  if clean_name = '' then
    raise exception 'Name is required';
  end if;

  if p_attendance not in ('Attending', 'Maybe', 'Unable to attend') then
    raise exception 'Invalid attendance value';
  end if;

  if clean_wish is null or length(clean_wish) < 3 then
    raise exception 'Ucapan wajib diisi untuk RSVP (sekurang-kurangnya 3 aksara).';
  end if;

  update public.rsvp_entries
     set name = clean_name,
         attendance = p_attendance,
         pax = least(20, greatest(0, coalesce(p_pax, 0))),
         wishes = clean_wish
   where id = p_id
   returning wish_id into linked_wish_id;

  get diagnostics updated_rows = row_count;

  if updated_rows > 0 and linked_wish_id is not null then
    update public.wishes
       set name = clean_name,
           message = clean_wish,
           source = 'rsvp'
     where id = linked_wish_id;

    if not found then
      insert into public.wishes (name, message, source)
      values (clean_name, clean_wish, 'rsvp')
      returning id into linked_wish_id;

      update public.rsvp_entries
         set wish_id = linked_wish_id
       where id = p_id;
    end if;

    return true;
  end if;

  if updated_rows > 0 then
    insert into public.wishes (name, message, source)
    values (clean_name, clean_wish, 'rsvp')
    returning id into linked_wish_id;

    update public.rsvp_entries
       set wish_id = linked_wish_id
     where id = p_id;

    return true;
  end if;

  -- The row is gone (for example deleted in the dashboard). Recreate it.
  insert into public.wishes (name, message, source)
  values (clean_name, clean_wish, 'rsvp')
  returning id into linked_wish_id;

  insert into public.rsvp_entries (id, wish_id, name, attendance, pax, wishes)
  values (
    p_id,
    linked_wish_id,
    clean_name,
    p_attendance,
    least(20, greatest(0, coalesce(p_pax, 0))),
    clean_wish
  )
  on conflict (id) do update
    set wish_id = excluded.wish_id,
        name = excluded.name,
        attendance = excluded.attendance,
        pax = excluded.pax,
        wishes = excluded.wishes;

  return true;
end;
$$;

revoke all on function public.update_rsvp_entry_v2(uuid, text, text, integer, text) from public;
grant execute on function public.update_rsvp_entry_v2(uuid, text, text, integer, text)
  to anon, authenticated;

notify pgrst, 'reload schema';
