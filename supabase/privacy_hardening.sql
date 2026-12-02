-- ============================================================================
-- Privacy hardening for guest tables
-- Run after gift_registry.sql / gift_wishlist.sql / journey_interactions.sql.
--
-- The public anon key is shipped inside the frontend bundle, so every guest
-- technically has it. These tables only need INSERT from guests:
--   * the couple reads data through the report views (security-definer views)
--   * guests check gift status through get_gift_status() (security definer)
--
-- Revoking SELECT/UPDATE/DELETE keeps names, amounts and visitor ids private
-- and blocks anyone from editing or deleting rows with the public key.
-- ============================================================================

-- Token Kasih / donations -----------------------------------------------------
alter table public.donation_confirmations enable row level security;

revoke all on public.donation_confirmations from anon, authenticated;
grant insert on public.donation_confirmations to anon, authenticated;

drop policy if exists "Guests can record a donation" on public.donation_confirmations;
create policy "Guests can record a donation"
  on public.donation_confirmations
  for insert
  to anon, authenticated
  with check (
    length(btrim(coalesce(name, ''))) between 1 and 120
    and coalesce(amount::text, '') ~ '^[0-9]+([.][0-9]+)?$'
  );

-- Gift reservations -----------------------------------------------------------
alter table public.gift_reservations enable row level security;

revoke all on public.gift_reservations from anon, authenticated;
grant insert on public.gift_reservations to anon, authenticated;

drop policy if exists "Guests can reserve a gift" on public.gift_reservations;
create policy "Guests can reserve a gift"
  on public.gift_reservations
  for insert
  to anon, authenticated
  with check (
    length(btrim(coalesce(guest_name, ''))) between 1 and 120
    and amount > 0
  );

-- Gift catalogue: guests may read it, but only the couple edits it -----------
revoke insert, update, delete on public.gift_items from anon, authenticated;

-- Wishes and journey comments: public read is intentional; edits/deletes
-- belong to the couple in the dashboard.
revoke update, delete on public.wishes from anon, authenticated;
revoke update, delete on public.journey_comments from anon, authenticated;

-- Invitation opens are insert-only analytics.
revoke select, update, delete on public.invitation_opens from anon, authenticated;

notify pgrst, 'reload schema';
