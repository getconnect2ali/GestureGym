-- Gesture Gym + Gym Tracker: usernames, profiles, friends, cheers and leaderboard.
-- Run once in Supabase > SQL Editor > New query > Run. Safe to run again (it updates the functions).
-- Needs supabase_gym.sql to have been run first.
--
-- Security model: every account has a private 32-character key that only lives on the player's devices.
-- Tables are locked (RLS on, no policies). The website can only call the functions below, which check the key.
-- The key is never returned to anyone else; other players only ever see username, name, avatar and the
-- stats the owner allows (public / friends only / private).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.gg_profiles (
  id          uuid primary key default gen_random_uuid(),
  acct_key    text not null unique,
  username    text not null,
  name        text not null default '',
  avatar      text not null default '',
  bio         text not null default '',
  visibility  text not null default 'public' check (visibility in ('public', 'friends', 'private')),
  player_id   text,
  stats       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create unique index if not exists gg_profiles_username_key on public.gg_profiles (lower(username));

create table if not exists public.gg_friends (
  a           uuid not null references public.gg_profiles(id) on delete cascade,
  b           uuid not null references public.gg_profiles(id) on delete cascade,
  requester   uuid not null,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz,
  primary key (a, b),
  check (a < b)
);
create index if not exists gg_friends_b on public.gg_friends (b);

create table if not exists public.gg_cheers (
  from_id    uuid not null references public.gg_profiles(id) on delete cascade,
  to_id      uuid not null references public.gg_profiles(id) on delete cascade,
  day        date not null,
  kind       text not null default 'fire',
  created_at timestamptz not null default now(),
  primary key (from_id, to_id, day)
);
create index if not exists gg_cheers_to on public.gg_cheers (to_id, day);

alter table public.gg_profiles enable row level security;
alter table public.gg_friends  enable row level security;
alter table public.gg_cheers   enable row level security;
revoke all on public.gg_profiles, public.gg_friends, public.gg_cheers from anon, authenticated;

-- ---------------------------------------------------------------- helpers (not callable from the site)
create or replace function public.gg_today() returns date language sql stable as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

create or replace function public.gg_week() returns text language sql stable as $$
  select to_char(now() at time zone 'Asia/Kolkata', 'IYYY-"W"IW');
$$;

create or replace function public.gg_me(p_key text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then raise exception 'bad key'; end if;
  select id into v from gg_profiles where acct_key = p_key;
  if v is null then raise exception 'no account'; end if;
  update gg_profiles set last_seen = now() where id = v and last_seen < now() - interval '5 minutes';
  return v;
end $$;

create or replace function public.gg_rel(p_viewer uuid, p_target uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when p_viewer is null then 'none'
    when p_viewer = p_target then 'self'
    else coalesce((
      select case when f.status = 'accepted' then 'friend'
                  when f.requester = p_viewer then 'outgoing' else 'incoming' end
      from gg_friends f
      where f.a = least(p_viewer, p_target) and f.b = greatest(p_viewer, p_target)), 'none')
  end;
$$;

-- live value of a stat (streaks expire, weekly numbers reset)
create or replace function public.gg_stat(s jsonb, metric text) returns numeric
language sql stable as $$
  select case
    when metric = 'streak' then
      case when coalesce(nullif(s->>'last_day', ''), '1970-01-01')::date >= gg_today() - 1 then coalesce((s->>'streak')::numeric, 0) else 0 end
    when metric in ('week_workouts', 'week_sets', 'week_volume') then
      case when s->>'week' = gg_week() then coalesce((s->>metric)::numeric, 0) else 0 end
    else coalesce((s->>metric)::numeric, 0)
  end;
$$;

-- what a viewer may see of a profile
create or replace function public.gg_view(p_viewer uuid, p gg_profiles) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'username', p.username, 'name', p.name, 'avatar', p.avatar, 'bio', p.bio,
    'visibility', p.visibility, 'rel', gg_rel(p_viewer, p.id),
    'level', coalesce((p.stats->>'level')::int, 1),
    'since', to_char(p.created_at, 'YYYY-MM-DD'),
    'active', p.last_seen > now() - interval '10 minutes',
    'stats', case
      when gg_rel(p_viewer, p.id) in ('self', 'friend') or p.visibility = 'public' then
        p.stats || jsonb_build_object('streak', gg_stat(p.stats, 'streak'),
          'week_workouts', gg_stat(p.stats, 'week_workouts'), 'week_sets', gg_stat(p.stats, 'week_sets'),
          'week_volume', gg_stat(p.stats, 'week_volume'))
      else null end,
    'cheers_today', (select count(*) from gg_cheers c where c.to_id = p.id and c.day = gg_today()),
    'cheered', (select exists(select 1 from gg_cheers c where c.from_id = p_viewer and c.to_id = p.id and c.day = gg_today()))
  );
$$;

-- ---------------------------------------------------------------- username
create or replace function public.gg_username_ok(p_username text) returns text
language plpgsql stable security definer set search_path = public as $$
declare u text := lower(trim(p_username));
begin
  if u !~ '^[a-z0-9_.]{3,20}$' then return 'invalid'; end if;
  if u ~ '^[._]|[._]$' or u ~ '\.\.' then return 'invalid'; end if;
  if u in ('admin', 'support', 'gesturegym', 'gymtracker', 'claude', 'anthropic', 'null', 'undefined', 'me', 'you') then return 'taken'; end if;
  if exists(select 1 from gg_profiles where lower(username) = u) then return 'taken'; end if;
  return 'ok';
end $$;

-- create the account, or change its username / name
create or replace function public.gg_claim(p_key text, p_username text, p_name text, p_player text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(p_username)); me gg_profiles; st text;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then raise exception 'bad key'; end if;
  select * into me from gg_profiles where acct_key = p_key;
  if me.id is not null and lower(me.username) = u then
    update gg_profiles set name = left(coalesce(nullif(trim(p_name), ''), name), 30), player_id = coalesce(p_player, player_id), updated_at = now()
      where id = me.id returning * into me;
    return gg_view(me.id, me);
  end if;
  st := gg_username_ok(u);
  if st <> 'ok' then raise exception 'username %', st; end if;
  if me.id is null then
    insert into gg_profiles (acct_key, username, name, player_id)
      values (p_key, u, left(coalesce(nullif(trim(p_name), ''), u), 30), left(p_player, 64)) returning * into me;
  else
    update gg_profiles set username = u, name = left(coalesce(nullif(trim(p_name), ''), name), 30), updated_at = now()
      where id = me.id returning * into me;
  end if;
  return gg_view(me.id, me);
exception when unique_violation then raise exception 'username taken';
end $$;

create or replace function public.gg_update(p_key text, p_name text, p_avatar text, p_bio text, p_visibility text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); p gg_profiles;
begin
  update gg_profiles set
    name = left(coalesce(nullif(trim(p_name), ''), name), 30),
    avatar = left(coalesce(p_avatar, avatar), 16),
    bio = left(coalesce(p_bio, bio), 120),
    visibility = case when p_visibility in ('public', 'friends', 'private') then p_visibility else visibility end,
    updated_at = now()
  where id = v returning * into p;
  return gg_view(v, p);
end $$;

create or replace function public.gg_push_stats(p_key text, p_stats jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key);
begin
  if pg_column_size(p_stats) > 20000 then raise exception 'stats too large'; end if;
  update gg_profiles set stats = p_stats, last_seen = now() where id = v;
end $$;

-- ---------------------------------------------------------------- read
create or replace function public.gg_whoami(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p gg_profiles;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then return null; end if;
  select * into p from gg_profiles where acct_key = p_key;
  if p.id is null then return null; end if;
  update gg_profiles set last_seen = now() where id = p.id;
  return gg_view(p.id, p) || jsonb_build_object(
    'incoming', (select count(*) from gg_friends f where (f.a = p.id or f.b = p.id) and f.status = 'pending' and f.requester <> p.id),
    'friends', (select count(*) from gg_friends f where (f.a = p.id or f.b = p.id) and f.status = 'accepted'),
    'cheers', coalesce((select jsonb_agg(jsonb_build_object('username', q.username, 'avatar', q.avatar, 'kind', c.kind, 'day', c.day) order by c.created_at desc)
       from gg_cheers c join gg_profiles q on q.id = c.from_id where c.to_id = p.id and c.day >= gg_today() - 6), '[]'::jsonb));
end $$;

create or replace function public.gg_profile(p_key text, p_username text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid; p gg_profiles;
begin
  if p_key ~ '^[0-9a-f]{32}$' then select id into v from gg_profiles where acct_key = p_key; end if;
  select * into p from gg_profiles where lower(username) = lower(trim(p_username));
  if p.id is null then return null; end if;
  return gg_view(v, p);
end $$;

create or replace function public.gg_search(p_key text, p_q text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); q text := lower(regexp_replace(coalesce(p_q, ''), '[^a-zA-Z0-9_.]', '', 'g'));
begin
  if length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(r.j) from (
    select gg_view(v, p) - 'stats' || jsonb_build_object('level', coalesce((p.stats->>'level')::int, 1)) as j
    from gg_profiles p
    where p.id <> v and (lower(p.username) like q || '%' or (p.visibility <> 'private' and lower(p.name) like '%' || q || '%'))
    order by lower(p.username) = q desc, length(p.username), p.username
    limit 20) r), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- friends
create or replace function public.gg_friend_request(p_key text, p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); t uuid; f gg_friends;
begin
  select id into t from gg_profiles where lower(username) = lower(trim(p_username));
  if t is null then raise exception 'no such user'; end if;
  if t = v then raise exception 'that is you'; end if;
  select * into f from gg_friends where a = least(v, t) and b = greatest(v, t);
  if f.a is null then
    if (select count(*) from gg_friends where (a = v or b = v) and status = 'pending' and requester = v) >= 50 then raise exception 'too many requests'; end if;
    insert into gg_friends (a, b, requester) values (least(v, t), greatest(v, t), v);
    return 'outgoing';
  elsif f.status = 'accepted' then return 'friend';
  elsif f.requester = v then return 'outgoing';
  else
    update gg_friends set status = 'accepted', accepted_at = now() where a = f.a and b = f.b;
    return 'friend';
  end if;
end $$;

create or replace function public.gg_friend_respond(p_key text, p_username text, p_accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); t uuid;
begin
  select id into t from gg_profiles where lower(username) = lower(trim(p_username));
  if t is null then raise exception 'no such user'; end if;
  if p_accept then
    update gg_friends set status = 'accepted', accepted_at = now()
      where a = least(v, t) and b = greatest(v, t) and status = 'pending' and requester = t;
    return gg_rel(v, t);
  end if;
  delete from gg_friends where a = least(v, t) and b = greatest(v, t);
  return 'none';
end $$;

create or replace function public.gg_friend_remove(p_key text, p_username text) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); t uuid;
begin
  select id into t from gg_profiles where lower(username) = lower(trim(p_username));
  delete from gg_friends where a = least(v, t) and b = greatest(v, t);
  return 'none';
end $$;

create or replace function public.gg_friends(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key);
begin
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(gg_view(v, p) order by p.last_seen desc) from gg_friends f
      join gg_profiles p on p.id = case when f.a = v then f.b else f.a end
      where (f.a = v or f.b = v) and f.status = 'accepted'), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(gg_view(v, p) - 'stats') from gg_friends f
      join gg_profiles p on p.id = f.requester
      where (f.a = v or f.b = v) and f.status = 'pending' and f.requester <> v), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(gg_view(v, p) - 'stats') from gg_friends f
      join gg_profiles p on p.id = case when f.a = v then f.b else f.a end
      where (f.a = v or f.b = v) and f.status = 'pending' and f.requester = v), '[]'::jsonb));
end $$;

create or replace function public.gg_cheer(p_key text, p_username text, p_kind text default 'fire') returns boolean
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); t uuid;
begin
  select id into t from gg_profiles where lower(username) = lower(trim(p_username));
  if t is null or t = v then return false; end if;
  if gg_rel(v, t) <> 'friend' then raise exception 'friends only'; end if;
  insert into gg_cheers (from_id, to_id, day, kind) values (v, t, gg_today(), left(coalesce(p_kind, 'fire'), 12))
    on conflict (from_id, to_id, day) do update set kind = excluded.kind, created_at = now();
  return true;
end $$;

-- ---------------------------------------------------------------- leaderboard (top 10 + my rank)
create or replace function public.gg_leaderboard(p_key text, p_metric text, p_scope text default 'global') returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid; m text := p_metric;
begin
  if m not in ('streak', 'week_workouts', 'week_sets', 'week_volume', 'xp', 'best_streak', 'total_sets') then m := 'xp'; end if;
  if p_key ~ '^[0-9a-f]{32}$' then select id into v from gg_profiles where acct_key = p_key; end if;
  return (
    with lb as (
      select p.id, p.username, p.name, p.avatar, p.stats, gg_stat(p.stats, m) as val from gg_profiles p
      where (p_scope = 'friends' and (p.id = v or gg_rel(v, p.id) = 'friend'))
         or (p_scope <> 'friends' and (p.visibility = 'public' or p.id = v or gg_rel(v, p.id) = 'friend'))),
    mine as (select val from lb where id = v)
    select jsonb_build_object(
      'metric', m, 'scope', p_scope,
      'top', coalesce((select jsonb_agg(x.j order by x.rk) from (
          select jsonb_build_object('rank', rank() over (order by l.val desc), 'username', l.username, 'name', l.name,
                   'avatar', l.avatar, 'level', coalesce((l.stats->>'level')::int, 1), 'value', l.val, 'me', l.id = v,
                   'rel', gg_rel(v, l.id)) as j,
                 row_number() over (order by l.val desc, l.username) as rk
          from lb l where l.val > 0
          order by l.val desc, l.username limit 10) x), '[]'::jsonb),
      'me', case when v is null then null else jsonb_build_object(
          'rank', case when (select val from mine) > 0 then (select count(*) + 1 from lb where val > (select val from mine)) end,
          'value', coalesce((select val from mine), 0)) end,
      'players', (select count(*) from lb where val > 0)));
end $$;

-- ---------------------------------------------------------------- permissions
do $$
declare f text;
begin
  foreach f in array array[
    'gg_today()', 'gg_week()', 'gg_me(text)', 'gg_rel(uuid,uuid)', 'gg_stat(jsonb,text)', 'gg_view(uuid,gg_profiles)',
    'gg_username_ok(text)', 'gg_claim(text,text,text,text)', 'gg_update(text,text,text,text,text)', 'gg_push_stats(text,jsonb)',
    'gg_whoami(text)', 'gg_profile(text,text)', 'gg_search(text,text)', 'gg_friend_request(text,text)',
    'gg_friend_respond(text,text,boolean)', 'gg_friend_remove(text,text)', 'gg_friends(text)', 'gg_cheer(text,text,text)',
    'gg_leaderboard(text,text,text)']
  loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    'gg_username_ok(text)', 'gg_claim(text,text,text,text)', 'gg_update(text,text,text,text,text)', 'gg_push_stats(text,jsonb)',
    'gg_whoami(text)', 'gg_profile(text,text)', 'gg_search(text,text)', 'gg_friend_request(text,text)',
    'gg_friend_respond(text,text,boolean)', 'gg_friend_remove(text,text)', 'gg_friends(text)', 'gg_cheer(text,text,text)',
    'gg_leaderboard(text,text,text)']
  loop
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
