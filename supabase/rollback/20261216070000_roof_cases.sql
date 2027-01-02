-- Roll back only a pristine installation. Preserve provisioned pilots.
begin;
lock table roof_private.companies, roof_private.members, roof_private.cases in access exclusive mode;
do $$
begin
  if exists (select from roof_private.companies) then
    raise exception 'roof_pilot_provisioned_restore_application_only';
  end if;
end $$;
drop function public.roof_board(), public.roof_save(uuid,jsonb,integer), public.roof_intake(uuid,text,jsonb);
drop function roof_private.write_case(uuid,jsonb,integer,text);
drop table roof_private.cases, roof_private.members, roof_private.companies;
drop schema roof_private;
commit;
