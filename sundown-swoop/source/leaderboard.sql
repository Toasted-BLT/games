-- The online leaderboard for Sundown Swoop: everything the database needs, for the record or for setting it up again.
-- The list of blocked words is kept only in the database (private.blocked_words).

-- Nothing in the "private" schema can be reached from the internet. The game may only call the three sundown_ functions.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.players (
  id bigint generated always as identity primary key,
  key_hash bytea not null unique,           -- a scrambled copy of the secret kept in the player's browser
  name text not null,
  hidden boolean not null default false,    -- set to true to take someone off every board
  created_at timestamptz not null default now()
);
create unique index players_name on private.players (lower(name));
create index players_created on private.players (created_at);
create table private.blocked_words (word text primary key, whole boolean not null default false);
create table private.sundown_routes (id text primary key, finish int not null, day numeric not null, bonus numeric not null);
insert into private.sundown_routes values
  ('barley', 39854, 62, 2*6 + 222/20.0), ('violet', 47471, 66, 3*6 + 261/20.0), ('copper', 56715, 80, 3*6 + 305/20.0),
  ('whistle', 50142, 63, 3*6 + 260/20.0), ('puddle', 49956, 64, 3*6 + 243/20.0), ('thunder', 54158, 66, 3*6 + 183/20.0),
  ('wobble', 140434, 104, 4*6 + 541/20.0);
create table private.sundown_flights (
  player_id bigint not null references private.players on delete cascade,
  route text not null references private.sundown_routes,
  bird text not null check (bird in ('pip','biscuit','mabel','mango','gus','florence','nugget')),
  seconds numeric(6,3) not null,
  track int[] not null,
  flown_at timestamptz not null default now(),
  primary key (player_id, route),
  constraint nugget_owns_wobble check ((bird = 'nugget') = (route = 'wobble'))
);
create index sundown_flights_board on private.sundown_flights (route, seconds, flown_at);
alter table private.players enable row level security;
alter table private.blocked_words enable row level security;
alter table private.sundown_routes enable row level security;
alter table private.sundown_flights enable row level security;

create function private.name_problem(p_name text) returns text language plpgsql stable set search_path = '' as $$
declare plain text;
begin
  if p_name is null or p_name !~ '^[[:alnum:]][[:alnum:] ''_-]{1,11}$' then return 'Use 2 to 12 letters or numbers.'; end if;
  plain := translate(lower(p_name), '013457@$', 'oieastas');
  if exists (select 1 from private.blocked_words w where case when w.whole
      then plain ~ ('(^|[^a-z])' || w.word || '([^a-z]|$)')
      else position(w.word in regexp_replace(plain, '[^a-z]', '', 'g')) > 0 end)
    then return 'Please choose a different name.'; end if;
  return null;
end $$;

-- True when the recorded flight could really have been flown and matches the time claimed
create function private.sundown_flight_ok(p_route text, p_seconds numeric, p_track int[]) returns boolean language plpgsql stable set search_path = '' as $$
declare r private.sundown_routes; n int := coalesce(array_length(p_track, 1), 0); i int; dx int; dt int;
  far int := case when p_route = 'wobble' then 340 else 215 end; -- the furthest a bird can go across, and up or down, in a tenth of a second: Nugget is much faster
  high int := case when p_route = 'wobble' then 340 else 260 end;
begin
  select * into r from private.sundown_routes where id = p_route;
  if not found or p_seconds is null or p_seconds <= 0 or p_seconds >= r.day or n % 4 <> 0 or n < 600 or n > 8000 or array_ndims(p_track) <> 1 or array_position(p_track, null) is not null then return false; end if;
  if p_track[1] > 10 or p_track[1] < 0 or p_track[4] <> 0 or p_track[n-3] < r.finish or abs(p_track[n] - p_seconds * 100) > 2 then return false; end if;
  if (n/4 - 1) * 0.1 - p_seconds > r.bonus + 0.3 then return false; end if;
  for i in 2 .. n/4 loop
    dx := p_track[i*4-3] - p_track[i*4-7]; dt := p_track[i*4] - p_track[i*4-4];
    if dx < 0 or dx > far or abs(p_track[i*4-2]::bigint - p_track[i*4-6]) > high or p_track[i*4-1] not in (0,1) or p_track[i*4] < 0 or dt > 12 or dt < -640 then return false; end if;
  end loop;
  return true;
end $$;

create function private.hash_key(p_key text) returns bytea language sql immutable set search_path = '' as $$ select sha256(convert_to(p_key, 'UTF8')) $$;

create function public.sundown_board(p_route text, p_key text default null) returns jsonb language sql stable security definer set search_path = '' as $$
  with me as (select id from private.players where p_key is not null and key_hash = private.hash_key(p_key)),
  ranked as (
    select row_number() over (order by f.seconds, f.flown_at) as place, p.name, f.bird, f.seconds, f.track, p.id = (select id from me) as me
    from private.sundown_flights f join private.players p on p.id = f.player_id where f.route = p_route and not p.hidden)
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'bird', bird, 'time', seconds, 'me', coalesce(me, false)) order by place) from ranked where place <= 10), '[]'::jsonb),
    'mine', (select jsonb_build_object('name', name, 'bird', bird, 'time', seconds, 'place', place) from ranked where me and place > 10),
    'fastest', (select jsonb_build_object('name', name, 'bird', bird, 'time', seconds, 'track', to_jsonb(track)) from ranked where place = 1));
$$;

create function public.sundown_rename(p_key text, p_name text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g')); problem text := private.name_problem(v_name);
begin
  if problem is not null then return jsonb_build_object('error', problem); end if;
  update private.players set name = v_name where key_hash = private.hash_key(p_key) and not hidden;
  if not found then return jsonb_build_object('error', 'Finish a flight first.'); end if;
  return '{}'::jsonb;
exception when unique_violation then return jsonb_build_object('error', 'Someone already has that name. Try another.');
end $$;

create function public.sundown_send(p_key text, p_name text, p_route text, p_bird text, p_seconds numeric, p_track int[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(regexp_replace(p_name, '\s+', ' ', 'g')); problem text; me private.players;
begin
  if p_key is null or length(p_key) not between 32 and 64 then return jsonb_build_object('error', 'This flight can''t be added.'); end if;
  if p_bird is null or p_bird not in ('pip','biscuit','mabel','mango','gus','florence','nugget') or (p_bird = 'nugget') is distinct from (p_route = 'wobble') or not private.sundown_flight_ok(p_route, p_seconds, p_track) then return jsonb_build_object('error', 'This flight can''t be added.'); end if;
  select * into me from private.players where key_hash = private.hash_key(p_key);
  if me.hidden then return jsonb_build_object('error', 'This name was taken off the leaderboard.'); end if;
  if me.id is null or me.name <> v_name then
    problem := private.name_problem(v_name); if problem is not null then return jsonb_build_object('error', problem); end if;
    if me.id is null then
      if (select count(*) from private.players where created_at > now() - interval '1 hour') >= 200 then return jsonb_build_object('error', 'Too many new players just now. Try again later.'); end if;
      insert into private.players (key_hash, name) values (private.hash_key(p_key), v_name) returning * into me;
    else update private.players set name = v_name where id = me.id; end if;
  end if;
  insert into private.sundown_flights as f (player_id, route, bird, seconds, track) values (me.id, p_route, p_bird, p_seconds, p_track)
    on conflict (player_id, route) do update set bird = excluded.bird, seconds = excluded.seconds, track = excluded.track, flown_at = now() where excluded.seconds < f.seconds;
  return '{}'::jsonb;
exception when unique_violation then return jsonb_build_object('error', 'Someone already has that name. Try another.');
end $$;

revoke all on all tables in schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.sundown_board(text, text), public.sundown_rename(text, text), public.sundown_send(text, text, text, text, numeric, int[]) from public, authenticated;
grant execute on function public.sundown_board(text, text), public.sundown_rename(text, text), public.sundown_send(text, text, text, text, numeric, int[]) to anon;
