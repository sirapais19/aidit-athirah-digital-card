-- ============================================================================
-- Reports for Aidit & Athirah
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- These views are for the couple only. The public anon key cannot read them.
-- Open Table Editor (or SQL Editor), pick the view, and use Export CSV.
-- ============================================================================

drop view if exists public.rsvp_report;
create view public.rsvp_report as
select
  id,
  name,
  attendance,
  pax,
  wishes,
  created_at
from public.rsvp_entries;

drop view if exists public.rsvp_summary;
create view public.rsvp_summary as
select
  count(*)::bigint as total_rsvp,
  (count(*) filter (where attendance = 'Attending'))::bigint as attending,
  (count(*) filter (where attendance = 'Maybe'))::bigint as maybe,
  (count(*) filter (where attendance = 'Unable to attend'))::bigint as not_attending,
  (coalesce(sum(pax) filter (where attendance = 'Attending'), 0))::bigint as total_guests
from public.rsvp_entries;

drop view if exists public.wish_report;
create view public.wish_report as
select
  id,
  name,
  message,
  is_visible,
  created_at
from public.wishes;

drop view if exists public.gift_report;
create view public.gift_report as
select
  r.id,
  r.gift_item_id,
  g.title as gift_title,
  r.guest_name,
  r.amount,
  r.message,
  r.payment_method,
  r.gift_method,
  r.status,
  r.created_at
from public.gift_reservations as r
left join public.gift_items as g on g.id = r.gift_item_id;

drop view if exists public.donation_report;
create view public.donation_report as
select
  id,
  name,
  amount,
  message,
  created_at
from public.donation_confirmations;

drop view if exists public.donation_summary;
create view public.donation_summary as
select
  count(*)::bigint as total_count,
  coalesce(sum(amount::numeric), 0) as total_amount
from public.donation_confirmations;

drop view if exists public.journey_comment_report;
create view public.journey_comment_report as
select
  id,
  journey_key,
  name,
  message,
  is_visible,
  created_at
from public.journey_comments;

-- Keep guest data private: only the SQL Editor / service role can read these.
revoke all on public.rsvp_report, public.rsvp_summary, public.wish_report,
  public.gift_report, public.donation_report, public.donation_summary,
  public.journey_comment_report
  from anon, authenticated;

grant select on public.rsvp_report, public.rsvp_summary, public.wish_report,
  public.gift_report, public.donation_report, public.donation_summary,
  public.journey_comment_report
  to service_role;

notify pgrst, 'reload schema';

-- ============================================================================
-- Useful views to open in Table Editor (then Export CSV):
--   public.rsvp_report
--   public.rsvp_summary
--   public.wish_report
--   public.gift_report
--   public.donation_report
--   public.donation_summary
--   public.journey_comment_report
-- ============================================================================
