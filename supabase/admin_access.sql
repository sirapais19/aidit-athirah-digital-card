-- ============================================================================
-- Admin access to report views
-- Run this once in Supabase Dashboard > SQL Editor, after reports.sql and
-- invitation_opens.sql.
--
-- Create the couple's login accounts in Supabase:
--   Authentication -> Users -> Add user
-- Then disable public sign-ups:
--   Authentication -> Providers -> Email -> Disable sign-ups
-- ============================================================================

grant select on public.rsvp_report, public.rsvp_summary, public.wish_report,
  public.gift_report, public.donation_report, public.donation_summary,
  public.journey_comment_report
  to authenticated;

grant select on public.invitation_stats to authenticated;
grant select on public.journey_stats to authenticated;

-- The public anon key still cannot read any of these views.
