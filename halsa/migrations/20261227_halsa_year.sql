-- Hälsa: keeps the year plan with the rest of the log, and lets a step from it be ticked on a day.
-- PENDING: install through Lovable as a new tracked migration after 0005.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.
-- Adds one table, two functions and one allowed kind, and replaces the export. No row is changed or removed.

create table public.halsa_year (
  year integer primary key check (year between 2026 and 2100),
  body jsonb not null check (jsonb_typeof(body) = 'object' and pg_column_size(body) < 100000),
  updated_at timestamptz not null default now()
);
alter table public.halsa_year enable row level security;
-- No policies: only the edge function's service role reaches the plan.
revoke all on public.halsa_year from public, anon, authenticated;
grant select, insert, update, delete on public.halsa_year to service_role;

-- A step that was done is a row in the log like any other, so undo and history work the same way.
alter table public.halsa_entries drop constraint halsa_entries_kind_check;
alter table public.halsa_entries add constraint halsa_entries_kind_check
  check (kind in ('food','drink','workout','weight','sleep','mood','task'));

-- The latest plan with two counts since it began, or since New Year if that is earlier. `trained` is days with a
-- session of a quarter of an hour or more. A day counts once, so a run both typed in and sent by the watch is never two.
-- `ticked` is how many times the steps of each goal were ticked.
create function public.halsa_get_year() returns jsonb
language sql stable security invoker set search_path = '' as $$
  with plan as (
    select y.body, least((y.body->>'since')::date, make_date(y.year, 1, 1)) as first, make_date(y.year, 12, 31) as last
    from public.halsa_year y order by y.year desc limit 1
  ), done as (
    select e.kind, e.day, e.body from public.halsa_entries e join plan p on e.day between p.first and p.last
    where e.removed_at is null and e.kind in ('workout','task')
  )
  select jsonb_build_object(
    'plan', p.body,
    'trained', (select count(distinct d.day) from done d where d.kind = 'workout' and (d.body->>'minutes')::numeric >= 15),
    'ticked', coalesce((select jsonb_object_agg(t.goal, t.times) from (
      select d.body->>'goal' as goal, count(*) as times from done d where d.kind = 'task' and d.body->>'goal' is not null group by 1) t), '{}'::jsonb))
  from plan p;
$$;

-- Without a body the plan for that year is removed. Steps already ticked stay in the log.
create function public.halsa_set_year(p_year integer, p_body jsonb) returns void
language plpgsql volatile security invoker set search_path = '' as $$
begin
  if p_body is null then
    delete from public.halsa_year where year = p_year;
  else
    insert into public.halsa_year(year, body) values (p_year, p_body)
    on conflict (year) do update set body = excluded.body, updated_at = now();
  end if;
end; $$;

create or replace function public.halsa_export() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'profile', (select body from public.halsa_profile),
    'entries', coalesce((select jsonb_agg(to_jsonb(e) - 'thumb' order by e.at) from public.halsa_entries e where e.removed_at is null), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day) from public.halsa_days d), '[]'::jsonb),
    'years', coalesce((select jsonb_agg(y.body order by y.year) from public.halsa_year y), '[]'::jsonb));
$$;

revoke all on function public.halsa_get_year(), public.halsa_set_year(integer, jsonb) from public, anon, authenticated;
grant execute on function public.halsa_get_year(), public.halsa_set_year(integer, jsonb) to service_role;
