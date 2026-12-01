-- ============================================================================
-- Allow a guest to update their own RSVP row
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- The app generates the RSVP row id (random UUID) on the guest's device and
-- keeps it in localStorage. The public key cannot read the table, so the only
-- way to edit a row is to know its unguessable id.
-- ============================================================================

create or replace function public.update_rsvp_entry(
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
  updated_rows integer;
  clean_name text := left(btrim(coalesce(p_name, '')), 120);
begin
  if clean_name = '' then
    raise exception 'Name is required';
  end if;

  if p_attendance not in ('Attending', 'Maybe', 'Unable to attend') then
    raise exception 'Invalid attendance value';
  end if;

  update public.rsvp_entries
     set name = clean_name,
         attendance = p_attendance,
         pax = least(20, greatest(0, coalesce(p_pax, 0))),
         wishes = nullif(left(coalesce(p_wishes, ''), 1000), '')
   where id = p_id;

  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;

revoke all on function public.update_rsvp_entry(uuid, text, text, integer, text) from public;
grant execute on function public.update_rsvp_entry(uuid, text, text, integer, text) to anon, authenticated;

notify pgrst, 'reload schema';
