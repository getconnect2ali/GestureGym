-- Gym Tracker 1v1: duels (who trains more in N days) and streak pacts (train every day together) with ANY player.
-- Run once in Supabase > SQL Editor > New query > Run, after supabase_gym.sql and supabase_social.sql. Safe to run again.

create table if not exists public.gg_duels (
  id          uuid primary key default gen_random_uuid(),
  a           uuid not null references public.gg_profiles(id) on delete cascade,   -- who challenged
  b           uuid not null references public.gg_profiles(id) on delete cascade,   -- who was challenged
  kind        text not null check (kind in ('duel', 'streak')),
  metric      text not null default 'workouts' check (metric in ('workouts', 'sets', 'volume', 'minutes')),
  days        int  not null default 7 check (days between 1 and 365),
  start_day   date,
  status      text not null default 'pending' check (status in ('pending', 'active', 'declined', 'ended')),
  created_at  timestamptz not null default now(),
  check (a <> b)
);
create index if not exists gg_duels_a on public.gg_duels (a, status);
create index if not exists gg_duels_b on public.gg_duels (b, status);
alter table public.gg_duels enable row level security;
revoke all on public.gg_duels from anon, authenticated;

-- what each side sees of the other inside a duel: name, avatar, level and only the daily numbers since it started
create or replace function public.gg_duel_side(p gg_profiles, p_from date) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('username', p.username, 'name', p.name, 'avatar', p.avatar,
    'level', coalesce((p.stats->>'level')::int, 1), 'active', p.last_seen > now() - interval '10 minutes',
    'daily', coalesce((select jsonb_object_agg(k, v) from jsonb_each(coalesce(p.stats->'daily', '{}'::jsonb)) e(k, v)
                       where p_from is not null and k ~ '^\d{4}-\d{2}-\d{2}$' and k::date >= p_from), '{}'::jsonb));
$$;

create or replace function public.gg_duel_create(p_key text, p_username text, p_kind text, p_metric text, p_days int) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); t uuid; nid uuid;
begin
  select id into t from gg_profiles where lower(username) = lower(trim(p_username));
  if t is null then raise exception 'no such user'; end if;
  if t = v then raise exception 'that is you'; end if;
  if p_kind not in ('duel', 'streak') then raise exception 'bad kind'; end if;
  if (select count(*) from gg_duels where a = v and status = 'pending') >= 10 then raise exception 'too many pending challenges'; end if;
  if exists(select 1 from gg_duels where status in ('pending', 'active') and kind = p_kind
            and ((a = v and b = t) or (a = t and b = v))) then raise exception 'already challenged'; end if;
  insert into gg_duels (a, b, kind, metric, days)
    values (v, t, p_kind, case when p_metric in ('workouts', 'sets', 'volume', 'minutes') then p_metric else 'workouts' end,
            case when p_kind = 'streak' then 365 else greatest(1, least(coalesce(p_days, 7), 60)) end)
    returning id into nid;
  return nid;
end $$;

create or replace function public.gg_duel_respond(p_key text, p_id uuid, p_accept boolean) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key); d gg_duels;
begin
  select * into d from gg_duels where id = p_id;
  if d.id is null or d.b <> v or d.status <> 'pending' then raise exception 'not found'; end if;
  update gg_duels set status = case when p_accept then 'active' else 'declined' end,
                      start_day = case when p_accept then gg_today() else null end
    where id = p_id;
  return case when p_accept then 'active' else 'declined' end;
end $$;

-- either player can end/cancel (a streak pact has no end date, so this is how it stops)
create or replace function public.gg_duel_end(p_key text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key);
begin
  update gg_duels set status = 'ended' where id = p_id and (a = v or b = v) and status in ('pending', 'active');
  return 'ended';
end $$;

create or replace function public.gg_duels(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v uuid := gg_me(p_key);
begin
  return coalesce((select jsonb_agg(x.j order by x.ord, x.created_at desc) from (
    select d.created_at,
      case when d.status = 'pending' and d.b = v then 0 when d.status = 'active' then 1 when d.status = 'pending' then 2 else 3 end as ord,
      jsonb_build_object('id', d.id, 'kind', d.kind, 'metric', d.metric, 'days', d.days, 'start', d.start_day, 'status', d.status,
        'mine', d.a = v, 'today', gg_today(),
        'me', gg_duel_side(pm, d.start_day), 'them', gg_duel_side(po, d.start_day)) as j
    from gg_duels d
    join gg_profiles pm on pm.id = v
    join gg_profiles po on po.id = case when d.a = v then d.b else d.a end
    where (d.a = v or d.b = v)
      and (d.status in ('pending', 'active') or (d.status = 'ended' and d.created_at > now() - interval '30 days')
           or (d.kind = 'duel' and d.status = 'active'))
    limit 50) x), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array['gg_duel_side(gg_profiles,date)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['gg_duel_create(text,text,text,text,integer)', 'gg_duel_respond(text,uuid,boolean)', 'gg_duel_end(text,uuid)', 'gg_duels(text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
