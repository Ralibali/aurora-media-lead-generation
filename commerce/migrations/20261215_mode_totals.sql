-- PENDING: apply through Lovable as a new tracked migration after installed 0002.
-- Never replay the original Supabase migrations against the existing database.
-- Lovable owns the migration transaction; do not add BEGIN/COMMIT here.
-- Adds one read-only function. It changes no table, catalog, order or applied history.
-- Sales figures count only orders paid in the given Stripe mode, so test purchases
-- never show up as revenue once the shop takes live payments.
create or replace function public.am_mode_totals(p_channel text,p_mode text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('orders',count(*),
    'gross',coalesce(sum((body->>'total')::bigint),0),
    'refunds',coalesce(sum((body->>'refunded')::bigint),0),
    'extras',count(*) filter(where body->'items' @> '[{"extra":true}]'),
    'open',count(*) filter(where body->>'status' in ('paid','making','packing','return','review')),
    'cost',coalesce(sum((body->>'cost')::bigint),0))
  from public.am_orders
  where channel=p_channel and body->>'paidAt' is not null and body->>'checkoutMode'=p_mode
$$;
revoke all on function public.am_mode_totals(text,text) from public,anon,authenticated;
grant execute on function public.am_mode_totals(text,text) to service_role;
