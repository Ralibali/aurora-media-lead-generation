-- Takflödet. The database owner provisions memberships. Browser clients can only
-- run the two member RPCs. The inbound form adapter runs exclusively on a server.
begin;
create schema roof_private;
revoke all on schema roof_private from public, anon, authenticated, service_role;

create table roof_private.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '[^[:space:]]' and length(name) <= 120)
);
create table roof_private.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references roof_private.companies(id)
);
create index roof_members_company_idx on roof_private.members(company_id);

create table roof_private.cases (
  company_id uuid not null references roof_private.companies(id),
  id uuid not null,
  reference text check (reference ~ '[^[:space:]]' and length(reference) <= 200),
  title text not null check (title ~ '[^[:space:]]' and length(title) <= 120),
  customer text not null check (length(customer) <= 120),
  phone text not null check (length(phone) <= 40),
  email text not null check (length(email) <= 254),
  owner text not null check (owner ~ '[^[:space:]]' and length(owner) <= 80),
  due date not null,
  stage text not null check (stage in ('new','visit','sent','followed')),
  notes text not null check (length(notes) <= 3000),
  reply text not null default '' check (length(reply) <= 1500),
  blocked boolean not null default false check (not blocked or stage = 'followed'),
  version integer not null default 1 check (version > 0),
  updated_at timestamptz not null default now(),
  primary key (company_id, id),
  unique (company_id, reference)
);
alter table roof_private.companies enable row level security;
alter table roof_private.members enable row level security;
alter table roof_private.cases enable row level security;
revoke all on all tables in schema roof_private from public, anon, authenticated, service_role;

create function public.roof_board() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  company roof_private.companies;
begin
  select c.* into company from roof_private.members m
  join roof_private.companies c on c.id = m.company_id
  where m.user_id = auth.uid();
  if not found then raise exception 'no_membership'; end if;

  return jsonb_build_object('company_id', company.id, 'company', company.name, 'cases', (
    select coalesce(jsonb_agg(to_jsonb(r) - 'company_id' - 'reference'
      order by r.due, r.updated_at desc, r.id), '[]'::jsonb)
    from roof_private.cases r where r.company_id = company.id
  ));
end $$;

-- The caller supplies the authorized company. No scope or metadata is copied
-- from the browser's JSON. Only the server intake may supply a reference.
create function roof_private.write_case(
  p_company uuid, p_case jsonb, p_expected integer, p_reference text
) returns jsonb language plpgsql set search_path = '' as $$
declare
  input roof_private.cases;
  saved roof_private.cases;
begin
  if jsonb_typeof(p_case) is distinct from 'object' or p_expected is null or p_expected < 0 then
    raise exception 'invalid_case';
  end if;
  if exists (
    select 1 from jsonb_each(p_case) f
    where f.key in ('title','customer','phone','email','owner','due','stage','notes','id','reply')
      and jsonb_typeof(f.value) <> 'string'
  ) or (p_case ? 'blocked' and jsonb_typeof(p_case->'blocked') <> 'boolean')
    or coalesce(p_case->>'due','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_case';
  end if;

  input.id := (p_case->>'id')::uuid;
  input.title := btrim(p_case->>'title');
  input.customer := btrim(coalesce(p_case->>'customer',''));
  input.phone := btrim(coalesce(p_case->>'phone',''));
  input.email := btrim(coalesce(p_case->>'email',''));
  input.owner := btrim(p_case->>'owner');
  input.due := (p_case->>'due')::date;
  input.stage := p_case->>'stage';
  input.notes := coalesce(p_case->>'notes','');

  input.reply := coalesce(p_case->>'reply','');
  input.blocked := coalesce((p_case->>'blocked')::boolean,false);
  if p_expected = 0 then
    insert into roof_private.cases(company_id,id,reference,title,customer,phone,email,owner,due,stage,notes,reply,blocked)
    values(p_company,input.id,p_reference,input.title,input.customer,input.phone,input.email,
           input.owner,input.due,input.stage,input.notes,input.reply,input.blocked)
    on conflict do nothing returning * into saved;

    -- Re-deliveries use the original case even after staff have edited it.
    if not found and p_reference is not null then
      select * into saved from roof_private.cases
      where company_id = p_company and reference = p_reference;
    end if;
  else
    -- An older client cannot clear a stop by omitting the new fields.
    -- A blocked case can receive corrections, but never be reopened.
    update roof_private.cases set
      blocked = blocked or input.blocked,
      reply = case when blocked or not (p_case ? 'reply') then reply else input.reply end,
      title = input.title, customer = input.customer,
      phone = input.phone, email = input.email, owner = input.owner, due = input.due,
      stage = input.stage, notes = input.notes, version = version + 1, updated_at = clock_timestamp()
    where company_id = p_company and id = input.id and version = p_expected
    returning * into saved;
  end if;
  if saved.id is null then raise exception 'version_conflict'; end if;
  return to_jsonb(saved) - 'company_id' - 'reference';
exception
  when check_violation or not_null_violation or invalid_text_representation
    or datetime_field_overflow or invalid_datetime_format then
    raise exception 'invalid_case';
end $$;

create function public.roof_save(p_company uuid, p_case jsonb, p_expected integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  company uuid;
begin
  -- A draft belongs to the board that was open at the start of editing.
  select company_id into company from roof_private.members
  where user_id = auth.uid() and company_id = p_company for share;
  if not found then raise exception 'no_membership'; end if;
  return roof_private.write_case(company,p_case,p_expected,null);
end $$;

create function public.roof_intake(p_company uuid, p_reference text, p_case jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_company is null or p_reference is null or jsonb_typeof(p_case) is distinct from 'object' then
    raise exception 'invalid_case';
  end if;
  return roof_private.write_case(
    p_company,
    jsonb_build_object('owner','Kontor','due',(now() at time zone 'Europe/Stockholm')::date)
      || p_case || jsonb_build_object('stage','new','id',gen_random_uuid(),'reply','','blocked',false),
    0, btrim(p_reference)
  );
end $$;

revoke all on all functions in schema roof_private from public, anon, authenticated, service_role;
revoke all on function public.roof_board(), public.roof_save(uuid,jsonb,integer),
  public.roof_intake(uuid,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.roof_board(), public.roof_save(uuid,jsonb,integer) to authenticated;
grant execute on function public.roof_intake(uuid,text,jsonb) to service_role;
commit;
