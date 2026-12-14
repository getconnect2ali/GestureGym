-- Gym Tracker cloud backup for Gesture Gym.
-- Run once: Supabase > SQL Editor > New query > paste > Run.
-- Each person's data is stored under a private random key that only their device knows.
-- The table is locked; the page can only read/write a row through the two functions below.

create table if not exists public.gym_data (
  gym_key    text primary key,
  player_id  text,                       -- Gesture Gym player id (for linking, not secret)
  name       text,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.gym_data enable row level security;   -- no policies = no direct access
revoke all on public.gym_data from anon, authenticated;

create or replace function public.gym_load(p_key text)
returns jsonb
language sql
security definer
set search_path = public
as $$
  select data from public.gym_data where gym_key = p_key and length(p_key) = 32;
$$;

create or replace function public.gym_save(p_key text, p_player text, p_name text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_key is null or p_key !~ '^[0-9a-f]{32}$' then raise exception 'bad key'; end if;
  if pg_column_size(p_data) > 500000 then raise exception 'data too large'; end if;
  insert into public.gym_data (gym_key, player_id, name, data, updated_at)
  values (p_key, left(p_player, 64), left(p_name, 40), p_data, now())
  on conflict (gym_key) do update
    set player_id = excluded.player_id, name = excluded.name, data = excluded.data, updated_at = now();
end;
$$;

revoke all on function public.gym_load(text) from public;
revoke all on function public.gym_save(text, text, text, jsonb) from public;
grant execute on function public.gym_load(text) to anon, authenticated;
grant execute on function public.gym_save(text, text, text, jsonb) to anon, authenticated;
