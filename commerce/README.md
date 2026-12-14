# Tre butiker i Aurora Media

Förberedda butikskanaler för honsgarden.se, odlingsdagboken.com och agilitymanager.se. Förutsätter en gemensam säljare, ett SEK-konto och leverans inom Sverige. Sortiment, priser, reservationer, kunddata och historik är separerade per kanal. En variant är ett eget artikelnummer. Knyt samman varianter genom att ge dem samma variantgrupp. Tillverkning och beställningsvaror har platsbegränsning som justeras i lagerfliken.

## Driftsättning i testmiljö

1. Installera databasändringen 20261214190000_aurora_stores i Aurora Medias testprojekt. Den skapar tre stängda kanaler och en separat bildhink. Hönsgårdens gamla tabeller, prenumerationer och Agdas äggbod påverkas inte. Importera inte gamla testposter eller fiktiva lagersaldon.
2. Driftsätt funktionen butik med verify_jwt=false. Den kontrollerar ursprung och har egen verifiering av personliga admin-sessioner och Stripe-signaturer. Använd Aurora Medias befintliga admin med aurora_admin i app_metadata och två steg. Dela inga service-nycklar med webbläsaren.
3. Ange BUTIK_STRIPE_KEY för sandlådan och BUTIK_WEBHOOK_SECRET för just den här slutpunkten. Konfigurera Stripe för checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired samt charge.refunded på /functions/v1/butik?stripe=1. Slå på kvittomejl i Stripe. Kontrollera testbetalning, utgången reservation, avbrott, dubbelt event, frakt, återbetalning och retur innan skarp aktivering. Skydda kassan mot automatiserade reservationer med trafikbegränsning vid driftsättning. Betalkort är den implementerade metoden.
4. Tillåt endast de exakta testdomänerna i testversionens sites och admins och peka klienterna på testprojektets funktion. /butik?forhandsvisa=1 visar endast statiska exempel, utan backend. /butik använder riktig katalog. Vercels förhandsdomäner har ingen åtkomst till produktions-API. Kontrollera mobil och dator i respektive projekt. Kvitto och retur öppnas via kundens orderlänk efter köp. Spårningslänkar och orderaviseringar skickas inte automatiskt.
5. Kontrollera säljaruppgifter, villkor, produktinfo, frakt, produktbilder och belopp manuellt. Godkänn varje artikel för visning. Bekräfta först med ägaren före aktivering av livebetalningar. Sätt aldrig BUTIK_LIVE=enabled i en testmiljö. Separera testdata och produktionsdata. Vid driftstopp, stäng vald kanal i Inställningar och behåll webhooken aktiv för redan startade köp.
6. Verifiera med node commerce/rules.test.mjs och butikernas isolerade CI-jobb. Sätt VITE_AURORA_BUTIK=true på respektive sajt för att visa butikslänken när kanalen är öppen. Kontrollera även att varje webbplats länkar till rätt butik. Produktionslänkar i huvudmenyn ska inte visas för stängda kanaler.

## Förhandsvisning

Jobben för mobil och dator skapar en nedladdningsbar HTML-fil med exempelprodukter och skärmbilder. Serverjobbet skapar provadmin.html med en simulerad order per kanal. Öppna lokalt. Läget är isolerat, med extern hämtning av bilder och typsnitt, utan anrop till kassans API. Ingen skarp återbetalning eller lagring sker.

## Operatör

/admin/butiker visar alla tre kanaler med butiksväljare. Skapa produktutkast, lägg in inköpskostnad exkl. moms, moms, pris inkl. moms och disponibla exemplar. Välj kompletterande produkter på huvudartikeln. För egen tillverkning, ange instruktion, eventuell textfråga, ledtid och antal lediga platser. Öppna först efter manuell verifiering. En parallell lagerändring kräver omladdning före en ny lagring.

Kontrollera reservationer med orderknappen om Stripe inte kunnat återrapportera status. En returnerad vara räknas inte automatiskt tillbaka i lagret. Fullt återbetald order kan läggas tillbaka en gång efter kontroll. Vid delretur justeras enbart de mottagna exemplaren i Lager. Kostnad på ordern är en ögonblicksbild. Tillval är en signal från kundvagnen, inte bevis för högre vinst.

I Lager hämtar du en CSV för butikens aktuella sökresultat, inklusive inköpspris, leverantör, tillgängligt antal och varningsgräns. Filen innehåller interna uppgifter. Ordervyn har en utskrivbar följesedel för betalda order med namn, leveransadress, artikelrader och individuella val.

Serverkontrollen i CI kör även den riktiga HTTP-hanteraren och verifierar signerade, simulerade Stripe-händelser med nätverket spärrat. Supabase och kortbetalningen är simulerade i det provet. Kör fortfarande end-to-end i separat testprojekt före öppning.

## Produktutkast från grossister

Produktutkast hämtar inaktiva rader från Aurora Medias interna handelskatalog med butikens exakta domän och kanal. Den befintliga katalogen och dess behörigheter måste finnas. Importunderlag, leverantörslänkar och inköpspriser får endast finnas internt. Lägg dem aldrig i webbpaketet, testdata eller versionshistoriken. Den fristående provvyn använder fiktiva poster.

Kontrollera säljenhet, artikelnummer och varianter. Under Att utreda ligger varor utan direktlänk eller som behöver offert. De kan inte föras vidare här. För övriga utkast kan en operatör efter källkontroll förbereda en ny artikel. Pris, kostnad och lagersaldo fylls i separat. Första lagringen är alltid dold. Jämför möjliga dubbletter innan artikeln aktiveras. Den interna kopplingen till källraden följer artikeln efter redigering men lämnas aldrig till butikskunden.
