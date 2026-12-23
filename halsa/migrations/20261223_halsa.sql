-- Hälsa: private food, sleep and training log for the owner. See halsa/README.md.
-- PENDING: install through Lovable as a new tracked migration after 0002.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.
-- Creates new objects only. No existing table, function or row is read or changed.

-- One row per signed-in phone ('app') and one for the Apple Health sender ('apple').
-- Only the SHA-256 of a key is stored.
create table public.halsa_keys (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  scope text not null check (scope in ('app','apple')),
  label text not null default '' check (length(label) <= 80),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
-- The owner's own password as a salted hash, and the wrong tries against it.
create table public.halsa_login (
  only_row boolean primary key default true check (only_row),
  password text not null check (length(password) <= 300),
  tries integer not null default 0,
  since timestamptz not null default now()
);
create table public.halsa_profile (
  only_row boolean primary key default true check (only_row),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) < 4000),
  updated_at timestamptz not null default now()
);
create table public.halsa_entries (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  at timestamptz not null,
  kind text not null check (kind in ('food','drink','workout','weight','sleep','mood')),
  source text not null default 'manual' check (source in ('manual','ai','apple')),
  -- Stable name of an Apple Health record, so a repeated import never doubles it.
  ref text unique check (length(ref) <= 160),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) < 16000),
  thumb text check (length(thumb) <= 40000),
  -- A removed row stays, or the next import would bring it back.
  removed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index halsa_entries_day on public.halsa_entries (day) where removed_at is null;
create table public.halsa_days (
  day date primary key,
  steps integer check (steps between 0 and 200000),
  active_kcal numeric check (active_kcal between 0 and 20000),
  exercise_min numeric check (exercise_min between 0 and 1440),
  resting_hr numeric check (resting_hr between 20 and 250),
  km numeric check (km between 0 and 500),
  updated_at timestamptz not null default now()
);
create table public.halsa_ai (day date primary key, calls integer not null);

alter table public.halsa_keys enable row level security;
alter table public.halsa_login enable row level security;
alter table public.halsa_profile enable row level security;
alter table public.halsa_entries enable row level security;
alter table public.halsa_days enable row level security;
alter table public.halsa_ai enable row level security;
-- No policies: only the edge function's service role reaches the health data.
revoke all on public.halsa_keys, public.halsa_login, public.halsa_profile, public.halsa_entries, public.halsa_days, public.halsa_ai
  from public, anon, authenticated;
grant select, insert, update, delete on public.halsa_keys, public.halsa_login, public.halsa_profile, public.halsa_entries, public.halsa_days, public.halsa_ai
  to service_role;

create function public.halsa_auth(p_hash text) returns text
language sql volatile security invoker set search_path = '' as $$
  update public.halsa_keys set used_at = now() where hash = p_hash returning scope;
$$;

create function public.halsa_add_key(p_hash text, p_scope text, p_label text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_scope = 'apple' then delete from public.halsa_keys where scope = 'apple';
  else update public.halsa_login set tries = 0; end if;
  insert into public.halsa_keys(hash, scope, label) values (p_hash, p_scope, left(coalesce(p_label, ''), 80));
end; $$;

create function public.halsa_set_password(p_hash text) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.halsa_login(password) values (p_hash)
  on conflict (only_row) do update set password = excluded.password, tries = 0, since = now();
$$;

-- Counts the try before the password is checked, so a thousand guesses at once get no further than
-- p_limit. Returns the stored hash, '' when the quarter of an hour is used up, or null when no
-- password has been chosen.
create function public.halsa_try_password(p_limit integer) returns text
language sql volatile security invoker set search_path = '' as $$
  update public.halsa_login set
    tries = case when since < now() - interval '15 minutes' then 1 else tries + 1 end,
    since = case when since < now() - interval '15 minutes' then now() else since end
  returning case when tries <= p_limit then password else '' end;
$$;

-- p_which: 'this' phone, all 'others', or the 'apple' sender.
create function public.halsa_drop_keys(p_hash text, p_which text) returns void
language sql volatile security invoker set search_path = '' as $$
  delete from public.halsa_keys where
    (p_which = 'this' and hash = p_hash) or
    (p_which = 'others' and scope = 'app' and hash <> p_hash) or
    (p_which = 'apple' and scope = 'apple');
$$;

create function public.halsa_load(p_day date, p_from date, p_to date) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'hasPassword', exists (select 1 from public.halsa_login),
    'profile', (select body from public.halsa_profile),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'day', e.day, 'at', e.at, 'kind', e.kind, 'source', e.source, 'body', e.body,
        'thumb', case when e.day = p_day then e.thumb end) order by e.at, e.id)
      from public.halsa_entries e
      where e.removed_at is null and (e.day between p_from and p_to or e.day = p_day)), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(to_jsonb(d) - 'updated_at' order by d.day)
      from public.halsa_days d where d.day between p_from and p_to or d.day = p_day), '[]'::jsonb),
    -- The first and latest weight outside the range still decide the plan.
    'weights', coalesce((
      select jsonb_agg(jsonb_build_object('day', w.day, 'kg', w.kg) order by w.day) from (
        select distinct on (e.day) e.day, (e.body->>'kg')::numeric as kg
        from public.halsa_entries e where e.kind = 'weight' and e.removed_at is null
        order by e.day, e.at desc) w), '[]'::jsonb),
    'apple', (select jsonb_build_object('connected', count(*) > 0, 'last', max(used_at))
      from public.halsa_keys where scope = 'apple'));
$$;

create function public.halsa_save(p_entries jsonb) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.halsa_entries as e (id, day, at, kind, source, body, thumb)
  select r.id, r.day, r.at, r.kind, r.source, r.body, r.thumb
  from jsonb_to_recordset(p_entries) as r(id uuid, day date, at timestamptz, kind text, source text, body jsonb, thumb text)
  on conflict (id) do update set
    day = excluded.day, at = excluded.at, kind = excluded.kind, source = excluded.source, body = excluded.body,
    thumb = coalesce(excluded.thumb, e.thumb), removed_at = null, updated_at = now();
$$;

create function public.halsa_remove(p_id uuid, p_removed boolean) returns void
language sql volatile security invoker set search_path = '' as $$
  update public.halsa_entries set removed_at = case when p_removed then now() end, updated_at = now() where id = p_id;
$$;

create function public.halsa_set_profile(p_body jsonb) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.halsa_profile(body) values (p_body)
  on conflict (only_row) do update set body = excluded.body, updated_at = now();
$$;

-- Steps typed in by hand, for days without a watch.
create function public.halsa_set_steps(p_day date, p_steps integer) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.halsa_days(day, steps) values (p_day, p_steps)
  on conflict (day) do update set steps = excluded.steps, updated_at = now();
$$;

-- Apple Health sends the same day many times while it grows. Daily sums keep the highest value,
-- and a night keeps its longest version. Rows the owner has edited or removed stay as they are.
create function public.halsa_import(p_days jsonb, p_entries jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare n_days integer; n_entries integer;
begin
  insert into public.halsa_days as d (day, steps, active_kcal, exercise_min, resting_hr, km)
  select r.day, r.steps, r.active_kcal, r.exercise_min, r.resting_hr, r.km
  from jsonb_to_recordset(p_days) as r(day date, steps integer, active_kcal numeric, exercise_min numeric, resting_hr numeric, km numeric)
  on conflict (day) do update set
    steps = greatest(d.steps, excluded.steps),
    active_kcal = greatest(d.active_kcal, excluded.active_kcal),
    exercise_min = greatest(d.exercise_min, excluded.exercise_min),
    km = greatest(d.km, excluded.km),
    resting_hr = coalesce(excluded.resting_hr, d.resting_hr),
    updated_at = now();
  get diagnostics n_days = row_count;
  insert into public.halsa_entries as e (ref, day, at, kind, source, body)
  select r.ref, r.day, r.at, r.kind, 'apple', r.body
  from jsonb_to_recordset(p_entries) as r(ref text, day date, at timestamptz, kind text, body jsonb)
  on conflict (ref) do update set day = excluded.day, at = excluded.at, body = excluded.body, updated_at = now()
    where e.source = 'apple' and e.removed_at is null
      and (e.kind <> 'sleep' or (excluded.body->>'minutes')::numeric >= (e.body->>'minutes')::numeric);
  get diagnostics n_entries = row_count;
  return jsonb_build_object('days', n_days, 'entries', n_entries);
end; $$;

-- A daily ceiling, so a fault can never run up an AI bill.
create function public.halsa_claim_ai(p_day date, p_limit integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.halsa_ai as a (day, calls) values (p_day, 1)
  on conflict (day) do update set calls = a.calls + 1 where a.calls < p_limit;
  return found;
end; $$;

create function public.halsa_export() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select body from public.halsa_profile),
    'entries', coalesce((select jsonb_agg(to_jsonb(e) - 'thumb' order by e.at) from public.halsa_entries e where e.removed_at is null), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from public.halsa_days d), '[]'::jsonb));
$$;

revoke all on function
  public.halsa_auth(text), public.halsa_add_key(text, text, text), public.halsa_drop_keys(text, text),
  public.halsa_set_password(text), public.halsa_try_password(integer),
  public.halsa_load(date, date, date), public.halsa_save(jsonb), public.halsa_remove(uuid, boolean),
  public.halsa_set_profile(jsonb), public.halsa_set_steps(date, integer), public.halsa_import(jsonb, jsonb),
  public.halsa_claim_ai(date, integer), public.halsa_export()
  from public, anon, authenticated;
grant execute on function
  public.halsa_auth(text), public.halsa_add_key(text, text, text), public.halsa_drop_keys(text, text),
  public.halsa_set_password(text), public.halsa_try_password(integer),
  public.halsa_load(date, date, date), public.halsa_save(jsonb), public.halsa_remove(uuid, boolean),
  public.halsa_set_profile(jsonb), public.halsa_set_steps(date, integer), public.halsa_import(jsonb, jsonb),
  public.halsa_claim_ai(date, integer), public.halsa_export()
  to service_role;
