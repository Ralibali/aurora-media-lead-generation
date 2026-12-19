-- Approved server imports only. No call ingestion, customer notifications or bookings.
begin;
create table roof_private.voice_routes (
  pilot_id uuid primary key references public.voice_pilots(id),
  company_id uuid not null references roof_private.companies(id),
  enabled boolean not null default true,
  valid_from timestamptz not null default now()
);
alter table roof_private.voice_routes enable row level security;
revoke all on roof_private.voice_routes from public, anon, authenticated, service_role;

-- A reassignment starts a new window. Do not copy previous conversations
-- into a new company when a pilot route is moved in place.
create function roof_private.reset_voice_window() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.company_id <> new.company_id or old.pilot_id <> new.pilot_id then
    new.valid_from := clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function roof_private.reset_voice_window() from public, anon, authenticated, service_role;
create trigger refresh_voice_window before update on roof_private.voice_routes
  for each row execute function roof_private.reset_voice_window();

-- Reserve a disjoint namespace for voice even if a different form endpoint
-- supplies a matching reference. Existing form references must never be repurposed.
lock table roof_private.cases in share row exclusive mode;
do $$
begin
  if exists (select from roof_private.cases where reference like 'voice-call:%') then
    raise exception 'roof_voice_prefix_in_use';
  end if;
end $$;
create unique index roof_voice_call_once on roof_private.cases(reference)
  where reference like 'voice-call:%';

-- Share the existing implementation (validation, default stage and date, retries)
-- without granting any direct access to private functions or tables.
alter function public.roof_intake(uuid,text,jsonb) set schema roof_private;
revoke all on function roof_private.roof_intake(uuid,text,jsonb)
  from public, anon, authenticated, service_role;
create function public.roof_intake(p_company uuid, p_reference text, p_case jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if btrim(p_reference) like 'voice-call:%' then raise exception 'reserved_reference'; end if;
  return roof_private.roof_intake(p_company, p_reference, p_case);
end $$;

-- The server verifies the reviewer and their permission to approve a callback.
-- The exact text reviewed must still match. No browser-supplied tenant, title,
-- scheduling, owner, stage, phone number or free-form metadata is copied.
create function public.roof_import_voice(
  p_pilot uuid, p_call uuid, p_reviewed_summary text, p_callback_approved boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  kind text;
  reviewed text;
  result jsonb;
begin
  if p_callback_approved is not true or p_reviewed_summary is null or
     p_reviewed_summary !~ '[^[:space:]]' then raise exception 'voice_review_required'; end if;

  select r.company_id, c.outcome, c.summary into target, kind, reviewed
    from roof_private.voice_routes r
    join public.voice_pilots p on p.id = r.pilot_id
    join public.voice_pilot_calls c on c.pilot_id = p.id
    where r.enabled and p.id = p_pilot and c.id = p_call
      and p.vertical = 'service' and p.status in ('approved','live')
      and p.approved_at <= c.occurred_at and r.valid_from <= c.occurred_at
      and c.occurred_at <= now() and c.occurred_at > now() - make_interval(days => p.retention_days)
      and c.outcome in ('lead_captured','booking_request','handoff')
      and c.summary = p_reviewed_summary
    for share of r, p, c;
  if not found then raise exception 'voice_not_eligible'; end if;

  result := roof_private.roof_intake(target, 'voice-call:' || p_call::text, jsonb_build_object(
    'title', case kind
      when 'booking_request' then 'Aurora Voice · Tidsönskemål (ej bokat)'
      when 'handoff' then 'Aurora Voice · Manuell bedömning'
      else 'Aurora Voice · Offertförfrågan'
    end,
    'notes', reviewed
  ));
  return (result->>'id')::uuid;
end $$;

revoke all on function public.roof_import_voice(uuid,uuid,text,boolean),
  public.roof_intake(uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.roof_import_voice(uuid,uuid,text,boolean),
  public.roof_intake(uuid,text,jsonb) to service_role;
commit;
