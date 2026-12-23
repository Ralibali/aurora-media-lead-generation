-- Hälsa: repairs signing in, and adds a one-time link for choosing a password.
-- PENDING: install through Lovable as a new tracked migration after 0003.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.

-- Through the API the live database refuses an update or delete that lacks WHERE (safeupdate).
-- halsa_add_key and halsa_try_password had one each, so nobody could sign in.

-- 'link' is a one-time link. It can choose a password and nothing else, for three days.
alter table public.halsa_keys drop constraint halsa_keys_scope_check;
alter table public.halsa_keys add constraint halsa_keys_scope_check check (scope in ('app','apple','link'));

create or replace function public.halsa_auth(p_hash text) returns text
language sql volatile security invoker set search_path = '' as $$
  update public.halsa_keys set used_at = now()
  where hash = p_hash and (scope <> 'link' or created_at > now() - interval '3 days')
  returning scope;
$$;

create or replace function public.halsa_add_key(p_hash text, p_scope text, p_label text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_scope = 'apple' then delete from public.halsa_keys where scope = 'apple';
  elsif p_scope = 'app' then update public.halsa_login set tries = 0 where only_row; end if;
  insert into public.halsa_keys(hash, scope, label) values (p_hash, p_scope, left(coalesce(p_label, ''), 80));
end; $$;

-- A new password uses up the link.
create or replace function public.halsa_set_password(p_hash text) returns void
language sql volatile security invoker set search_path = '' as $$
  insert into public.halsa_login(password) values (p_hash)
  on conflict (only_row) do update set password = excluded.password, tries = 0, since = now();
  delete from public.halsa_keys where scope = 'link';
$$;

create or replace function public.halsa_try_password(p_limit integer) returns text
language sql volatile security invoker set search_path = '' as $$
  update public.halsa_login set
    tries = case when since < now() - interval '15 minutes' then 1 else tries + 1 end,
    since = case when since < now() - interval '15 minutes' then now() else since end
  where only_row
  returning case when tries <= p_limit then password else '' end;
$$;
