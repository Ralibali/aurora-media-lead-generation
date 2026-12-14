do $images$
begin
  if not exists(select 1 from storage.buckets where id='am-products' and public=false and file_size_limit=2097152) then raise exception 'private bucket required'; end if;
end; $images$;
-- Run exclusively against the ephemeral PostgreSQL cluster in CI.
set role service_role;
do $test$
declare
  id text:='e806557f-a09d-41d1-ac5d-e7041a44524f';
  o jsonb:=jsonb_build_object('channel','hons','id',id,'status','reserved','total',25800);
  s jsonb;
begin
  if (select count(*) from public.am_channels where catalog#>>'{settings,opened}'='false')<>3 then raise exception 'open'; end if;
  select catalog->'settings' into strict s from public.am_channels where channel='hons';
  if s->>'shipping' is distinct from '5900' or s->>'free' is distinct from '49900' or coalesce(length(s->>'terms'),0)<2000 or coalesce(length(s->>'notice'),0)<1500 then raise exception 'defaults'; end if;
  if has_table_privilege('authenticated','public.am_mail','SELECT') or has_table_privilege('anon','public.am_orders','SELECT') or has_function_privilege('authenticated','public.am_commit(text,integer,jsonb,jsonb,text,text,text)','EXECUTE') then raise exception 'permissions'; end if;
  if not public.am_limit('test',1) then raise exception 'first'; end if;
  if public.am_limit('test',1) then raise exception 'limit'; end if;
  if public.am_commit('hons',0,null,o,'reserve','guest',id)<>1 then raise exception 'reserve'; end if;
  if public.am_commit('hons',0,'{}',o,'reserve','guest',id)<>-1 then raise exception 'revision'; end if;
  o:=o||'{"paidAt":1234,"status":"paid"}'::jsonb;
  perform public.am_commit('hons',1,null,o,'paid','stripe',id);
  perform public.am_commit('hons',2,null,o,'paid','stripe',id);
  o:=o||'{"sentAt":5678,"status":"sent"}'::jsonb;
  perform public.am_commit('hons',3,null,o,'sent','operator',id);
  o:=o||'{"request":{"at":6789},"status":"return"}'::jsonb;
  perform public.am_commit('hons',4,null,o,'return','guest',id);
  if (select count(distinct kind) from public.am_mail where sent_at is null)<>3 or (select count(*) from public.am_mail)<>3 then raise exception 'queue'; end if;
  if public.am_totals('hons')->>'gross' is distinct from '25800' or public.am_totals('odling')->>'gross' is distinct from '0' then raise exception 'totals'; end if;
  if (select count(*) from public.am_log)<>5 then raise exception 'log'; end if;
end; $test$;
reset role;