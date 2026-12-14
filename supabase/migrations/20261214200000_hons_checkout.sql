-- Internal delivery receipts. No copies of email addresses or order content.
create table public.am_mail (
 channel text not null, id uuid not null, kind text not null check (kind in ('paid','sent','withdrawal')),
 stamp bigint not null, sent_at timestamptz, created_at timestamptz not null default now(),
 primary key(channel,id,kind,stamp), foreign key(channel,id) references public.am_orders(channel,id)
);
create index am_mail_unsent on public.am_mail(channel,created_at) where sent_at is null;
create table public.am_limits (
 bucket text not null, slot bigint not null, used integer not null,
 primary key(bucket,slot)
);
alter table public.am_mail enable row level security;
alter table public.am_limits enable row level security;
revoke all on public.am_mail,public.am_limits from public,anon,authenticated;
grant select,insert,update on public.am_mail to service_role;
grant select,insert,update,delete on public.am_limits to service_role;

create function public.am_queue_notice() returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if new.channel <> 'hons' then return new; end if;
  if new.body->>'paidAt' is not null and old.body->>'paidAt' is null then
    insert into public.am_mail(channel,id,kind,stamp) values(new.channel,new.id,'paid',(new.body->>'paidAt')::bigint) on conflict do nothing;
  end if;
  if new.body->>'sentAt' is not null and old.body->>'sentAt' is null then
    insert into public.am_mail(channel,id,kind,stamp) values(new.channel,new.id,'sent',(new.body->>'sentAt')::bigint) on conflict do nothing;
  end if;
  if new.body#>>'{request,at}' is not null and (new.body#>>'{request,at}') is distinct from (old.body#>>'{request,at}') then
    insert into public.am_mail(channel,id,kind,stamp) values(new.channel,new.id,'withdrawal',(new.body#>>'{request,at}')::bigint) on conflict do nothing;
  end if;
  return new;
end; $$;
revoke all on function public.am_queue_notice() from public,anon,authenticated;
grant execute on function public.am_queue_notice() to service_role;
create trigger am_queue_notice after update of body on public.am_orders for each row execute function public.am_queue_notice();

create index am_limits_slot on public.am_limits(slot);
do $job$
begin
  if exists(select 1 from pg_extension where extname='pg_cron') then
    perform cron.schedule('am-clear-limits','23 * * * *',$cmd$delete from public.am_limits where slot<floor(extract(epoch from now())/600)-72$cmd$);
  end if;
end; $job$;

create function public.am_limit(p_bucket text,p_limit integer) returns boolean language plpgsql security invoker set search_path='' as $$
declare current_slot bigint:=floor(extract(epoch from now())/600); n integer;
begin
  delete from public.am_limits where slot<current_slot-72;
  insert into public.am_limits as l(bucket,slot,used) values(p_bucket,current_slot,1)
  on conflict (bucket,slot) do update set used=l.used+1 returning used into n;
  return n<=p_limit;
end; $$;
revoke all on function public.am_limit(text,integer) from public,anon,authenticated;
grant execute on function public.am_limit(text,integer) to service_role;
-- Do not remove any accounting evidence. Flag closed cases for review only.
create index am_order_review on public.am_orders(channel,created_at) where body->>'status' in ('done','refunded');

-- Deployment defaults come from the former Hönsgården shop, verified by the operator.
-- This does not open the shop or seed merchandise.
update public.am_channels set catalog=jsonb_set(catalog,'{settings}',E'{"opened":false,"shipping":5900,"free":49900,"seller":"aurora media AB","reg":"559272-0220","address":"Stjärnorp Skolan 1, 585 78 Vreta Kloster","returns":"Stjärnorp Skolan 1, 585 78 Vreta Kloster","phone":"","email":"info@auroramedia.se","delivery":"PostNord inom Sverige · 1–5 arbetsdagar","privacy":"https://honsgarden.se/butik/integritet","reviewed":false,"dataReviewed":false,"terms":"Beställning och betalning\\nVi säljer till privatpersoner i Sverige. Alla priser är i svenska kronor inklusive moms. Du ser frakten och hela beloppet i varukorgen. Kontrollera antal och eventuella egna texter innan du går vidare. Du kan ändra eller ta bort varor där. Kortbetalningen görs hos Stripe och beställningen blir bindande när du bekräftar betalningen. Vi skickar orderbekräftelse och köpvillkor till den e-postadress du anger i kassan. Spara mejlet.\\n\\nLeverans\\nVi skickar lagervaror med PostNord inom Sverige. Beräknad leveranstid är 1–5 arbetsdagar. Frakten kostar 59 kr och ingår från 499 kr i varuvärde. Kontakta oss vid försening, uteblivet paket eller transportskada. Vi ansvarar för varan tills du har tagit emot den.\\n\\nOm du ångrar dig\\nDu kan ångra hela köpet eller en del av det utan att ange skäl. Meddela oss inom 14 dagar från dagen efter att du tagit emot varan. Om en beställning levereras i flera paket räknas fristen från den sista varan. Du kan även meddela oss innan leverans. Använd Ångra köp i butiken, mejla, ring eller skriv till oss. Du kan också använda formuläret nedan. Du behöver inte vänta på ett godkännande för att meddela att du ångrar dig. Vid ånger i butiken får du ett mottagningsbevis.\\n\\nSkicka tillbaka varorna till returadressen ovan senast 14 dagar efter ditt meddelande. Du betalar direktkostnaden för returfrakten vid ånger. Packa varan väl och spara inlämningskvittot. Du får undersöka varan för att avgöra vad det är, vilka egenskaper den har och hur den fungerar. Vid mer hantering än så kan avdrag för faktisk värdeminskning bli aktuellt.\\n\\nVi återbetalar utan onödigt dröjsmål och senast 14 dagar efter ditt meddelande, med samma betalningssätt utan avgift. Vid ånger av hela köpet ingår kostnaden för standardleverans. Vi får vänta med återbetalningen tills vi fått tillbaka varan eller du visat att du skickat den, beroende på vad som inträffar först.\\n\\nFel på varan\\nDu har tre års reklamationsrätt enligt konsumentköplagen. Kontakta oss inom skälig tid efter att du märkt felet. Två månader räknas alltid som skälig tid. Berätta vad som blev fel och vilken vara det gäller. Vi hjälper dig med kostnadsfri retur vid berättigad reklamation och med avhjälpande eller omleverans. Prisavdrag eller hävning kan bli aktuellt enligt lag.\\n\\nTvist\\nKontakta oss först. Om vi inte kommer överens kan du vända dig till Allmänna reklamationsnämnden, www.arn.se, Box 174, 101 23 Stockholm, eller till allmän domstol. Tvingande konsumentskydd gäller alltid.\\n\\nÅngerblankett\\nTill säljaren på adressen eller e-postadressen ovan\\nJag/vi meddelar härmed att jag/vi frånträder avtalet om köp av följande varor ____________________\\nBeställdes den __________ och togs emot den __________\\nNamn ____________________  Adress ____________________\\nDatum __________  Underskrift vid pappersbrev ____________________","notice":"När du handlar i Hönsgården är aurora media AB, 559272-0220, Stjärnorp Skolan 1, 585 78 Vreta Kloster, personuppgiftsansvarig för butikens behandling. Frågor och rättigheter hanteras via info@auroramedia.se.\\n\\nNär du beställer\\nVi behöver namn, e-post, leveransadress, vad du beställt och betalningens referens för att kunna ingå och fullgöra köpet, leverera, skicka orderbesked och hantera returer. Utan de uppgifter som behövs kan vi inte genomföra köpet. Skriv inte in privata uppgifter i eventuell märktext. Du behöver inget medlemskonto. Vi använder inte orderuppgifterna för reklam eller automatiska beslut om dig.\\n\\nBetalning och leverans\\nStripe hanterar kortuppgifterna på sin betalsida. Vi sparar inte ditt kortnummer. Stripe kan också behandla data för egna ändamål enligt sin integritetspolicy på stripe.com/privacy. PostNord får nödvändiga leveransuppgifter. Vi använder Lovable och Supabase för drift och orderlagring, Vercel för webbplatsen och Resend för ordermejl. Vi lämnar vid behov bokföringsuppgifter till redovisningsleverantör och myndigheter för att uppfylla lagkrav.\\n\\nLagring och skydd\\nVarukorgen sparas i din flik för att du ska kunna slutföra köpet. Favoriter finns bara i sidans minne. Vi använder en kortlivad kod baserad på nätverksadressen för att begränsa missbruk av kassan. Vårt berättigade intresse är att hålla butiken tillgänglig och skydda kunders order. Koderna rensas inom ett dygn. Vi tar bort egna texter ur utgångna reservationer. Vi behöver orderuppgifter för avtal, reklamation och för att tillvarata vårt berättigade intresse att hantera rättsliga anspråk. Vi går igenom avslutade order för gallring efter tre år och två månader. Pågående ärenden kan behöva sparas tills de avslutas. Bokföringsunderlag bevaras enligt lag i sju år efter det kalenderår då räkenskapsåret avslutades.\\n\\nOm en leverantör behandlar uppgifter utanför EU/EES måste det finnas stöd för överföringen. Du kan kontakta oss för uppgifter om mottagare, skyddsåtgärder och kopior av tillämpliga garantier.\\n\\nDina rättigheter\\nDu kan begära tillgång, rättelse, radering, begränsning och i tillämpliga fall få ut dina uppgifter för flytt. Du kan invända mot behandling som bygger på berättigat intresse. Vi kan behöva kontrollera din identitet och ibland måste vi behålla uppgifter enligt lag. Du kan klaga hos Integritetsskyddsmyndigheten på www.imy.se.","hero":"Från hönshus till frukostbord"}'::jsonb)
where channel='hons' and revision=0 and catalog='{"settings":{"opened":false},"products":[]}'::jsonb;
