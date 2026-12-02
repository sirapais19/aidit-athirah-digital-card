-- ============================================================================
-- Make the guest wish mandatory for RSVP rows
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- The app already validates this in the check-in form, but this trigger is the
-- final guard: even a direct API insert/update through the public key cannot
-- save an RSVP without at least 3 characters of wish.
--
-- Existing rows are not checked when this script runs. The trigger applies to
-- new inserts and to updates that touch the `wishes` column.
-- ============================================================================

create or replace function public.require_rsvp_wish()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.wishes is null or length(btrim(new.wishes)) < 3 then
    raise exception 'Ucapan wajib diisi untuk RSVP (sekurang-kurangnya 3 aksara).'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

drop trigger if exists rsvp_entries_require_wish on public.rsvp_entries;

create trigger rsvp_entries_require_wish
before insert or update of wishes on public.rsvp_entries
for each row
execute function public.require_rsvp_wish();

notify pgrst, 'reload schema';
