-- Aurora: one catalog revision per channel. Payment reservations, fulfillment,
-- stock adjustments and audit records must all commit or all roll back.
create table public.am_channels (
 channel text primary key check (channel in ('hons','odling','agility')),
 revision integer not null default 0,
 catalog jsonb not null default '{"settings":{"opened":false},"products":[]}'::jsonb
);
insert into public.am_channels(channel) values ('hons'),('odling'),('agility');
create table public.am_orders (
 channel text references public.am_channels not null,
 id uuid not null,
 number bigint generated always as identity unique,
 created_at timestamptz not null default now(),
 body jsonb not null,
 primary key(channel,id),
 check(body->>'id'=id::text and body->>'channel'=channel)
);
create unique index am_session_id on public.am_orders ((body->>'session')) where body->>'session' is not null;
create unique index am_intent_id on public.am_orders ((body->>'payment')) where body->>'payment' is not null;
create index am_order_created on public.am_orders (channel,created_at desc);
create index am_order_status on public.am_orders (channel,(body->>'status'));
create table public.am_log (
 channel text references public.am_channels not null,
 revision integer not null,
 event text not null,
 actor text not null,
 entity text not null,
 at timestamptz not null default now(),
 primary key(channel,revision)
);
alter table public.am_channels enable row level security;
alter table public.am_orders enable row level security;
alter table public.am_log enable row level security;
revoke all on public.am_channels,public.am_orders,public.am_log from public,anon,authenticated;
grant select,insert,update on public.am_channels,public.am_orders,public.am_log to service_role;
grant usage,select on sequence public.am_orders_number_seq to service_role;

-- Called solely by the server. No user-provided SQL, field names or predicates.
create or replace function public.am_commit(
  p_channel text,p_revision integer,p_catalog jsonb,p_order jsonb,
  p_event text,p_actor text,p_entity text
) returns integer language plpgsql security invoker set search_path = '' as $$
declare next_rev integer;
begin
  update public.am_channels set revision=revision+1, catalog=coalesce(p_catalog,catalog)
    where channel=p_channel and revision=p_revision returning revision into next_rev;
  if not found then return -1; end if;
  if p_order is not null then
    if p_event='reserve' then
      insert into public.am_orders(channel,id,body) values(p_channel,(p_order->>'id')::uuid,p_order);
    else
      update public.am_orders set body=p_order where channel=p_channel and id=(p_order->>'id')::uuid;
      if not found then raise exception 'order not found'; end if;
    end if;
  end if;
  insert into public.am_log(channel,revision,event,actor,entity)
    values(p_channel,next_rev,p_event,p_actor,p_entity);
  return next_rev;
end; $$;
revoke all on function public.am_commit(text,integer,jsonb,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.am_commit(text,integer,jsonb,jsonb,text,text,text) to service_role;

create or replace function public.am_totals(p_channel text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('orders',count(*),
    'gross',coalesce(sum((body->>'total')::bigint),0),
    'refunds',coalesce(sum((body->>'refunded')::bigint),0),
    'extras',count(*) filter(where body->'items' @> '[{"extra":true}]'),
    'open',count(*) filter(where body->>'status' in ('paid','making','packing','return','review')),
    'cost',coalesce(sum((body->>'cost')::bigint),0))
  from public.am_orders where channel=p_channel and body->>'paidAt' is not null
$$;
revoke all on function public.am_totals(text) from public,anon,authenticated;
grant execute on function public.am_totals(text) to service_role;

-- Product photography only. Writes go through admin auth in the butik function.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('am-products','am-products',false,2097152,array['image/png','image/webp','image/jpeg']);
