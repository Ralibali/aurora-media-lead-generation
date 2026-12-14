-- PENDING: apply through Lovable as a new tracked migration after installed 0001.
-- Never replay the original Supabase migrations against the existing database.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.
-- This changes no catalog, seller information, order or applied history.
create or replace function public.am_queue_notice() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.body->>'paidAt' is not null and old.body->>'paidAt' is null then
    insert into public.am_mail(channel,id,kind,stamp)
    values(new.channel,new.id,'paid',(new.body->>'paidAt')::bigint) on conflict do nothing;
  end if;
  if new.body->>'sentAt' is not null and old.body->>'sentAt' is null then
    insert into public.am_mail(channel,id,kind,stamp)
    values(new.channel,new.id,'sent',(new.body->>'sentAt')::bigint) on conflict do nothing;
  end if;
  if new.body#>>'{request,at}' is not null and
    (new.body#>>'{request,at}') is distinct from (old.body#>>'{request,at}') then
    insert into public.am_mail(channel,id,kind,stamp)
    values(new.channel,new.id,'withdrawal',(new.body#>>'{request,at}')::bigint) on conflict do nothing;
  end if;
  return new;
end; $$;
revoke all on function public.am_queue_notice() from public,anon,authenticated;
grant execute on function public.am_queue_notice() to service_role;
drop trigger if exists am_queue_notice on public.am_orders;
create trigger am_queue_notice after update of body on public.am_orders
for each row execute function public.am_queue_notice();

-- The handler fails closed until the atomic all-channel queue is installed.
create or replace function public.am_notice_channels() returns jsonb
language sql stable security invoker set search_path='' as $$
  select '["hons","odling","agility"]'::jsonb;
$$;
revoke all on function public.am_notice_channels() from public,anon,authenticated;
grant execute on function public.am_notice_channels() to service_role;
