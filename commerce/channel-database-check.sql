-- Only for an isolated database, after database-check.sql and the pending migration.
set role service_role;
do $test$
declare c text; test_order_id text:='8596786a-b068-4cef-a5bf-3b4eb27191b7';
  o jsonb; rev integer; saved_catalog jsonb; before_rev integer;
begin
  if public.am_notice_channels() <> '["hons","odling","agility"]'::jsonb then raise exception 'capability'; end if;
  if has_function_privilege('anon','public.am_notice_channels()','EXECUTE')
    or has_function_privilege('authenticated','public.am_notice_channels()','EXECUTE')
    or has_table_privilege('authenticated','public.am_mail','SELECT')
    or has_table_privilege('anon','public.am_mail','INSERT') then raise exception 'public queue access'; end if;
  foreach c in array array['hons','odling','agility'] loop
    select revision,catalog into rev,saved_catalog from public.am_channels where channel=c;
    if saved_catalog#>>'{settings,opened}'<>'false' then raise exception 'catalog opened'; end if;
    o:=jsonb_build_object('channel',c,'id',test_order_id,'status','reserved','total',25800);
    rev:=public.am_commit(c,rev,null,o,'reserve','test',test_order_id);
    before_rev:=rev;
    begin
      perform public.am_commit(c,rev,null,o||'{"paidAt":"invalid"}'::jsonb,'paid','test',test_order_id);
      raise exception 'bad timestamp accepted';
    exception when invalid_text_representation then null;
    end;
    if (select revision from public.am_channels where channel=c)<>before_rev
      or exists(select 1 from public.am_mail where channel=c and am_mail.id=test_order_id::uuid)
      or (select body from public.am_orders where channel=c and am_orders.id=test_order_id::uuid)<>o then
      raise exception 'queue failure did not roll back order and revision';
    end if;
    o:=o||'{"paidAt":100,"status":"paid"}'::jsonb;
    rev:=public.am_commit(c,rev,null,o,'paid','test',test_order_id);
    rev:=public.am_commit(c,rev,null,o,'paid','test',test_order_id);
    o:=o||'{"sentAt":200,"status":"sent"}'::jsonb;
    rev:=public.am_commit(c,rev,null,o,'sent','test',test_order_id);
    rev:=public.am_commit(c,rev,null,o,'sent','test',test_order_id);
    o:=o||'{"request":{"at":300},"status":"return"}'::jsonb;
    rev:=public.am_commit(c,rev,null,o,'return','test',test_order_id);
    rev:=public.am_commit(c,rev,null,o,'return','test',test_order_id);
    o:=o||'{"request":{"at":301}}'::jsonb;
    rev:=public.am_commit(c,rev,null,o,'return','test',test_order_id);
    if public.am_commit(c,rev-1,'{}',o||'{"request":{"at":302}}'::jsonb,'return','test',test_order_id)<>-1 then raise exception 'stale revision accepted'; end if;
    if (select count(*) from public.am_mail where channel=c and am_mail.id=test_order_id::uuid)<>4 then raise exception 'duplicate or missing channel notices'; end if;
    update public.am_mail set sent_at=now() where channel=c and am_mail.id=test_order_id::uuid and kind='paid';
    rev:=public.am_commit(c,rev,null,o,'duplicate','test',test_order_id);
    if (select count(*) from public.am_mail where channel=c and am_mail.id=test_order_id::uuid and sent_at is null)<>3 then raise exception 'resent sent notice'; end if;
    begin
      perform public.am_commit(c,rev,null,jsonb_set(o,'{channel}','"other"'),'cross-channel','test',test_order_id);
      raise exception 'channel mismatch accepted';
    exception when check_violation then null;
    end;
    if (select revision from public.am_channels where channel=c)<>rev
      or (select catalog from public.am_channels where channel=c)<>saved_catalog then raise exception 'catalog or revision changed'; end if;
  end loop;
  if (select count(*) from public.am_mail where am_mail.id=test_order_id::uuid)<>12 then raise exception 'channel isolation'; end if;
end; $test$;
reset role;
