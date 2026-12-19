-- For a provisioned installation disable routes instead. Keep all existing cases.
begin;
lock table roof_private.voice_routes, roof_private.cases in access exclusive mode;
do $$
begin
  if exists (select from roof_private.voice_routes) or
     exists (select from roof_private.cases where reference like 'voice-call:%') then
    raise exception 'roof_voice_provisioned_disable_routes_instead';
  end if;
end $$;
drop function public.roof_import_voice(uuid,uuid,text,boolean), public.roof_intake(uuid,text,jsonb);
alter function roof_private.roof_intake(uuid,text,jsonb) set schema public;
grant execute on function public.roof_intake(uuid,text,jsonb) to service_role;
drop index roof_private.roof_voice_call_once;
drop table roof_private.voice_routes;
drop function roof_private.reset_voice_window();
commit;
