-- Only for an isolated database, after channel-database-check.sql and the pending mode-totals migration.
set role service_role;
do $test$
declare
  test_id text:='3f0c2a52-6a43-4c56-9a4f-2f7f4c1f7a10';
  live_id text:='b7d4e0b1-2c55-4f8e-8f3c-6e2d1c0a9b21';
  rev integer; before jsonb;
begin
  before:=public.am_totals('agility');
  -- Orders saved without a payment mode never count as test or live sales.
  if public.am_mode_totals('agility','test')->>'orders'<>'0' or public.am_mode_totals('agility','live')->>'orders'<>'0' then
    raise exception 'order without payment mode counted';
  end if;
  select revision into rev from public.am_channels where channel='agility';
  rev:=public.am_commit('agility',rev,null,jsonb_build_object('channel','agility','id',test_id,'status','reserved','total',10000,'checkoutMode','test'),'reserve','test',test_id);
  rev:=public.am_commit('agility',rev,null,jsonb_build_object('channel','agility','id',test_id,'status','paid','total',10000,'refunded',0,'cost',4000,'checkoutMode','test','paidAt',1000),'paid','test',test_id);
  rev:=public.am_commit('agility',rev,null,jsonb_build_object('channel','agility','id',live_id,'status','reserved','total',30000,'checkoutMode','live'),'reserve','test',live_id);
  rev:=public.am_commit('agility',rev,null,jsonb_build_object('channel','agility','id',live_id,'status','paid','total',30000,'refunded',5000,'cost',9000,'checkoutMode','live','paidAt',2000),'paid','test',live_id);
  if public.am_mode_totals('agility','test')<>'{"orders":1,"gross":10000,"refunds":0,"extras":0,"open":1,"cost":4000}'::jsonb then
    raise exception 'test totals';
  end if;
  if public.am_mode_totals('agility','live')<>'{"orders":1,"gross":30000,"refunds":5000,"extras":0,"open":1,"cost":9000}'::jsonb then
    raise exception 'live totals';
  end if;
  if public.am_mode_totals('hons','live')->>'orders'<>'0' then raise exception 'channel isolation'; end if;
  if (public.am_totals('agility')->>'orders')::int<>(before->>'orders')::int+2 then raise exception 'existing totals changed'; end if;
  if has_function_privilege('anon','public.am_mode_totals(text,text)','EXECUTE')
    or has_function_privilege('authenticated','public.am_mode_totals(text,text)','EXECUTE') then
    raise exception 'public totals access';
  end if;
end; $test$;
reset role;
