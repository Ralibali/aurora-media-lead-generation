# Hönsgården före öppning

- id 20261215-honsgarden-oppning · Aurora Media AB · ansvarig: ägaren
- objective · Öppna Hönsgårdens butik på honsgarden.se med varor som får säljas i Sverige utan tillstånd.
- skill site-revenue-experiment 1.0 · PREPARE · kodändring på gren, ingen driftsättning
- definition_of_done · se "Klart för öppning" nedan
- expected_artifact · denna fil, `commerce/migrations/20261215_mode_totals.sql`, ändringar i `supabase/functions/butik/` och `src/pages/admin/Butiker.tsx`

## Uppdrag och behörighet

Ägaren bad om att fixa det som behövs för att butiken ska bli komplett och att se till att varorna som får säljas utan tillstånd kommer med. Arbetet ändrar kod på grenen `claude/inspiring-curie-a3s1bw`. Ingen produktionsdatabas, inga nycklar, inga betalningar, inga mejl och ingen publicering ingår. Varor läggs in och visas av ägaren i `/admin/butiker`, som kräver personlig inloggning med två steg.

## Läge den 15 december

- VERIFIED FACT · Butiksfunktionen svarar `{"opened":false}` för Hönsgården och tillåter anrop från honsgarden.se.
- VERIFIED FACT · honsgarden.se kör den nya kundsidan. `/butik` visar "Butiken är stängd" och `/butik/angra` visar ångerformuläret. Kassan skickar villkorsversion och godkännande.
- INFERENCE · Butikens tabeller och mejlkö är installerade (Lovables commits b64a85b och 58a91b2 samt de genererade typerna).
- UNKNOWN · Om servern kör senaste koden. Butikskoden på main ändrades efter Lovables installation den 14 december kl. 22:46.
- UNKNOWN · Vilka hemligheter som finns i Supabase och hur Stripe-kontot är inställt. Stripe är inte anslutet i Claude-sessionen.
- VERIFIED FACT enligt `20261214-butiker.md` · Den 14 december fanns fem artiklar, varav två testartiklar, och inga order.

## Ändrat i koden

1. Admin räknar försäljning, betalda order och order att hantera för det Stripe-läge som servern kör i. Testköp hamnar alltså inte i försäljningen när butiken tar skarpa betalningar. Funktionen `am_mode_totals` finns i `commerce/migrations/20261215_mode_totals.sql` och väntar på installation via Lovable. Tills dess räknar admin alla betalda order och visar en röd rad om det.
2. Ordervyn märker testköp med "Testköp". Följesedeln för ett testköp börjar med "TESTKÖP · skicka inte".
3. I testläge påminner admin om att testköp drar från samma lagersaldo som skarpa köp.
4. Prov: SQL-provet körs i PGlite och PostgreSQL, HTTP-provet täcker båda betalningslägena och fallet där funktionen saknas, och webbläsarprovet kontrollerar märkningen.

## Sortimentet mot tillståndskrav

Underlaget är de 39 varorna i honsgarden-repots `src/butik/theme.json`. Utkasten i Auroras interna katalog syns inte från Claude-sessionen (UNKNOWN). Bedömningen bygger på varutyp och produkttext. Den är ingen juridisk rådgivning.

INFERENCE · Ingen av de 39 varorna kräver tillstånd för att säljas i Sverige. Några kräver dock registrering, intyg eller frakt som måste lösas innan de visas.

| Grupp | Varor | Vad som krävs innan varan visas |
|---|---|---|
| Skyltar | HG14, HG16, HG19, HG24, HG25, HG27, HG38, HG39 | Vanlig produktkontroll i admin: tillverkare, EU-ansvarig, EAN, säkerhetsinformation, egna bilder. |
| Utrustning för reden och foder | HG04, HG08, HG13, HG20, HG22, HG30, HG31, HG34 | Vanlig produktkontroll. |
| Kökstextil | HG01, HG03, HG05, HG06, HG07, HG12, HG17, HG23, HG29, HG35 | Fiberinnehåll i procent i produkttexten, enligt etiketten. HG23 saknar uppgift. Texter med bara "bomull" eller "linne" ska säga till exempel "100 % bomull". HG35 ska säga "50 % lin, 50 % bomull" om etiketten anger det. |
| Kontakt med mat | HG09, HG10, HG11, HG21, HG26, HG28, HG32, HG36, HG37 | Leverantörens intyg om att varan får användas till mat, särskilt för plast (HG11, HG32) och keramik (HG10, HG26). HG21 och HG37 ska vara rent bambuträ: plast med bambufiber är inte tillåten i kontakt med mat i EU. Kontrollera materialet i HG28. |
| Elektronik | HG02 | CE-märkning. Om Aurora först för in varan till Sverige blir bolaget troligen producent av elutrustning och batterier, med registrering hos Naturvårdsverket. Avvakta tills det är utrett. Timern ligger i kokande vatten med äggen, så även intyg för matkontakt behövs. |
| Skrymmande | HG15, HG18, HG33 | Ingen tillståndsfråga, men butiken har en fast frakt på 59 kr och fri frakt från 499 kr. Aurora betalar alltså frakten för ett hönshus. Ta fram fraktpriset innan varorna visas. |

UNKNOWN · Producentansvar för förpackningar när Aurora för in förpackade varor från andra EU-länder. Kontrollera med Naturvårdsverket före öppning.

Varor som kräver tillstånd, godkännande eller registrering och därför ska hållas utanför tills det är klart:

- foder och fodertillskott: registrering som foderföretag
- läkemedel och avmaskningsmedel: kräver tillstånd eller anmälan till Läkemedelsverket
- medel mot kvalster, löss och andra skadedjur: produkten måste vara godkänd av Kemikalieinspektionen
- levande djur och kläckägg: Jordbruksverkets regler
- ägg och annan mat: registrering av livsmedelsanläggning hos kommunen

## Kvar före öppning

### Ägaren
1. Köp in första lagret via inköpslistan i admin. Räkna varorna och fyll i saldo och inköpspris.
2. Gör klart varje vara som ska synas: egna bilder, tillverkare, EU-ansvarig, EAN, säkerhetsinformation, moms och leveranstid. Låt de två testartiklarna vara dolda. Admin kan inte radera artiklar.
3. Lös punkterna i tabellen ovan för textil, matkontakt, HG02 och de skrymmande varorna.
4. Bildrätt: 39 leverantörsbilder ligger öppet på honsgarden.se/butik-foton/ trots att butiken är stängd (VERIFIED FACT). Bekräfta rätten eller ta bort bilderna ur honsgarden-repots `public/`. Butiken använder dem bara i förhandsvisningen.
5. Bekräfta telefonnummer, leveranstid, returadress och att kunden betalar returfrakten vid ånger.
6. Läs köpvillkor och integritetstext i admin och kryssa i båda granskningsrutorna.
7. Bestäm hur Stripes utbetalningar och momsen kommer in i bokföringen.

### Teknik
1. Öppna `/admin/butiker` innan `BUTIK_CLIENT_READY_CHANNELS` sätts. Visar sidan "Kundflödet behöver verifieras före öppning" kör admin och server den nya koden. Annars: driftsätt funktionen `butik` och publicera i Lovable.
2. Installera `commerce/migrations/20261215_mode_totals.sql` som en ny Lovable-migration.
3. Hemligheter i Supabase: `BUTIK_STRIPE_KEY` (testnyckel), `BUTIK_WEBHOOK_SECRET` från en webhook mot `https://cyymcdqkpvcvwjoqxbco.supabase.co/functions/v1/butik?stripe=1` med checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired och charge.refunded, `BUTIK_TEST_RECIPIENT` samt `BUTIK_CLIENT_READY_CHANNELS=hons`. INFERENCE: mejlnyckeln finns redan som `RESEND_API_KEY`.
4. Slå på kvittomejl i Stripe. Kontrollera namnet på betalsidan och på kundens kontoutdrag.
5. Kontrollera att jobbet am-clear-limits körs varje timme (pg_cron).

### Provköp i testläge
Ägaren väljer mellan en separat testmiljö, som README kräver, och en kort provperiod på honsgarden.se med testnyckeln. Kundsidan och servern tar bara emot honsgarden.se, så en separat miljö kräver kopior av båda.

Prova på mobil och dator: köp under och över 499 kr, moms, adress, orderbekräftelse till testbrevlådan, en händelse som Stripe skickar två gånger, avbrutet köp, utgången reservation, ånger via `/butik/angra`, delvis och full återbetalning, återläggning i lagret, spårningslänk och leveransmejl. Gör elva kassaförsök på tio minuter från en enhet och ett försök från ett annat nät. Får båda "För många försök" delar alla kunder samma spärr. Återbetala alla testköp, lägg tillbaka dem i lagret och stäng butiken innan nycklarna byts.

### Skarp öppning (ägarens godkännande)
1. Skapa en webhook i Stripes skarpa läge och byt `BUTIK_STRIPE_KEY` och `BUTIK_WEBHOOK_SECRET`. Sätt `BUTIK_LIVE=enabled`.
2. Kontrollera saldot i Lager.
3. Lägg in telefonnumret och spara inställningarna igen. Butiken håller stängt tills dess, eftersom den minns vilket Stripe-läge inställningarna sparades i.
4. Gör ett litet riktigt köp och återbetala det.
5. Sätt `VITE_AURORA_BUTIK=true` för honsgarden.se i Vercel och bygg om, så syns butikslänken i sidfoten.

## Kända gränser

- INFERENCE från koden och Stripes krav på minst 30 minuters giltighet · Om kassan reserverar varorna men Stripe inte svarar, och kunden försöker igen efter mer än fem minuter, vägrar Stripe skapa betalsidan: reservationen har då mindre än 30 minuter kvar. Kunden behöver ändra varukorgen. Reservationen ligger kvar tills någon trycker "Kontrollera reservation hos Stripe" i admin.
- Spärren mot många kassaförsök bygger på sista adressen i `x-forwarded-for`. UNKNOWN om den adressen är kundens eller en mellanhands. Provet ovan visar det.

## Klart för öppning

- Admin visar "Ordermejl konfigurerade", inget meddelande om kundflödet och "Stripe live".
- Minst en vara är synlig med saldo, och alla synliga varor har klarat tabellen ovan.
- Provköpen är gjorda och återställda.
- Ägaren har godkänt skarp öppning.

Mätetal efter öppning: betalda order, ordervärde och returer per vecka, enligt `20261214-butiker.md`.
