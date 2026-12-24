-- Hälsa: room for every measurement the phone sends, such as heart rate variability and breathing.
-- PENDING: install through Lovable as a new tracked migration after 0004.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.
-- Adds one column and replaces one function. No row is changed or removed.

-- One number for each measurement, under its key in supabase/functions/halsa/measures.ts.
alter table public.halsa_days add column more jsonb not null default '{}'::jsonb
  constraint halsa_days_more_check check (jsonb_typeof(more) = 'object' and pg_column_size(more) < 16000);

-- As before, with the new column: later deliveries add to and replace what is known about the day.
create or replace function public.halsa_import(p_days jsonb, p_entries jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare n_days integer; n_entries integer;
begin
  insert into public.halsa_days as d (day, steps, active_kcal, exercise_min, resting_hr, km, more)
  select r.day, r.steps, r.active_kcal, r.exercise_min, r.resting_hr, r.km, coalesce(r.more, '{}'::jsonb)
  from jsonb_to_recordset(p_days) as r(day date, steps integer, active_kcal numeric, exercise_min numeric, resting_hr numeric, km numeric, more jsonb)
  on conflict (day) do update set
    steps = greatest(d.steps, excluded.steps),
    active_kcal = greatest(d.active_kcal, excluded.active_kcal),
    exercise_min = greatest(d.exercise_min, excluded.exercise_min),
    km = greatest(d.km, excluded.km),
    resting_hr = coalesce(excluded.resting_hr, d.resting_hr),
    more = d.more || excluded.more,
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
