-- ============================================================================
-- Journey interactions: likes + comments
-- Run this once in Supabase Dashboard > SQL Editor.
--
-- Guests can like each journey moment once (per browser) and leave comments.
-- Comments are public; the couple can hide one with:
--   update public.journey_comments set is_visible = false where id = '<id>';
-- ============================================================================

create table if not exists public.journey_likes (
  id uuid primary key default gen_random_uuid(),
  journey_key text not null,
  visitor_id text not null,
  created_at timestamptz not null default now(),
  unique (journey_key, visitor_id)
);

create table if not exists public.journey_comments (
  id uuid primary key default gen_random_uuid(),
  journey_key text not null,
  visitor_id text not null,
  name text not null,
  message text not null,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists journey_likes_key_idx
  on public.journey_likes (journey_key);

create index if not exists journey_comments_key_idx
  on public.journey_comments (journey_key, created_at desc);

alter table public.journey_likes enable row level security;
alter table public.journey_comments enable row level security;

-- Likes are only toggled through the function below; no direct table access.
revoke all on public.journey_likes from anon, authenticated;

-- Comments are publicly readable when visible, and guests can add them.
drop policy if exists "Journey comments are viewable" on public.journey_comments;
create policy "Journey comments are viewable"
  on public.journey_comments
  for select
  to anon, authenticated
  using (is_visible = true);

drop policy if exists "Guests can add journey comments" on public.journey_comments;
create policy "Guests can add journey comments"
  on public.journey_comments
  for insert
  to anon, authenticated
  with check (
    char_length(journey_key) between 1 and 80
    and char_length(visitor_id) between 8 and 100
    and char_length(name) between 1 and 60
    and char_length(message) between 1 and 500
    and is_visible = true
  );

grant select, insert on public.journey_comments to anon, authenticated;

-- Aggregate counts: no visitor IDs exposed.
create or replace view public.journey_stats as
select
  keys.journey_key,
  coalesce(l.likes, 0)::bigint as likes,
  coalesce(c.comments, 0)::bigint as comments
from (
  select journey_key from public.journey_likes
  union
  select journey_key from public.journey_comments where is_visible = true
) as keys
left join (
  select journey_key, count(*) as likes
  from public.journey_likes
  group by journey_key
) as l on l.journey_key = keys.journey_key
left join (
  select journey_key, count(*) as comments
  from public.journey_comments
  where is_visible = true
  group by journey_key
) as c on c.journey_key = keys.journey_key;

revoke all on public.journey_stats from anon, authenticated;
grant select on public.journey_stats to anon, authenticated;

-- Toggle a like for one visitor. Returns the new state and count.
create or replace function public.toggle_journey_like(
  p_journey_key text,
  p_visitor_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  already_liked boolean;
  like_count bigint;
begin
  if char_length(coalesce(p_journey_key, '')) not between 1 and 80 then
    raise exception 'Invalid journey key';
  end if;

  if char_length(coalesce(p_visitor_id, '')) not between 8 and 100 then
    raise exception 'Invalid visitor id';
  end if;

  select exists (
    select 1
    from public.journey_likes
    where journey_key = p_journey_key
      and visitor_id = p_visitor_id
  ) into already_liked;

  if already_liked then
    delete from public.journey_likes
    where journey_key = p_journey_key
      and visitor_id = p_visitor_id;
  else
    insert into public.journey_likes (journey_key, visitor_id)
    values (p_journey_key, p_visitor_id)
    on conflict (journey_key, visitor_id) do nothing;
  end if;

  select count(*) into like_count
  from public.journey_likes
  where journey_key = p_journey_key;

  return jsonb_build_object(
    'liked', not already_liked,
    'likes', like_count
  );
end;
$$;

revoke all on function public.toggle_journey_like(text, text) from public;
grant execute on function public.toggle_journey_like(text, text) to anon, authenticated;

-- Simple server-side rate limit: one comment per visitor every 15 seconds.
create or replace function public.journey_comment_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.journey_comments
    where visitor_id = new.visitor_id
      and created_at > now() - interval '15 seconds'
  ) then
    raise exception 'Sila tunggu sebentar sebelum menghantar komen lagi.';
  end if;
  return new;
end;
$$;

drop trigger if exists journey_comment_rate_limit on public.journey_comments;
create trigger journey_comment_rate_limit
  before insert on public.journey_comments
  for each row execute function public.journey_comment_rate_limit();

notify pgrst, 'reload schema';
