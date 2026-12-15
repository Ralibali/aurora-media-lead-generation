# Tre butiker i Aurora Media

Förberedda butikskanaler för honsgarden.se, odlingsdagboken.com och agilitymanager.se. Förutsätter en gemensam säljare, ett SEK-konto och leverans inom Sverige. Sortiment, priser, reservationer, kunddata och historik är separerade per kanal. En variant är ett eget artikelnummer. Knyt samman varianter genom att ge dem samma variantgrupp. Tillverkning och beställningsvaror har platsbegränsning som justeras i lagerfliken.

## Driftsättning i testmiljö

1. För en **ny, isolerad testdatabas**: installera 20261214190000_aurora_stores, 20261214200000_hons_checkout och commerce/migrations/20261214_channel_notices.sql i den ordningen. De två första finns redan som Drizzle 0000 och 0001 i Lovable-projektet. Kör inte om dem där. Den nya ändringen måste registreras via Lovables migrationsflöde; den är inte driftsatt av denna PR. Ingen befintlig katalog, säljare, order eller produkt ändras av den nya migrationen.
2. Driftsätt funktionen butik med verify_jwt=false. Den kontrollerar ursprung och har egen verifiering av personliga admin-sessioner och Stripe-signaturer. Använd Aurora Medias befintliga admin med aurora_admin i app_metadata och två steg. Dela inga service-nycklar med webbläsaren.
3. Ange BUTIK_STRIPE_KEY för sandlådan och BUTIK_WEBHOOK_SECRET för just den här slutpunkten. Konfigurera Stripe för checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.expired samt charge.refunded på /functions/v1/butik?stripe=1. Slå på kvittomejl i Stripe. Kontrollera testbetalning, utgången reservation, avbrott, dubbelt event, frakt, återbetalning och retur innan skarp aktivering. Skydda kassan mot automatiserade reservationer med trafikbegränsning vid driftsättning. Betalkort är den implementerade metoden.
4. Tillåt endast de exakta testdomänerna i testversionens sites och admins och peka klienterna på testprojektets funktion. /butik?forhandsvisa=1 visar endast statiska exempel, utan backend. /butik använder riktig katalog. Vercels förhandsdomäner har ingen åtkomst till produktions-API. Kontrollera mobil och dator i respektive projekt. Alla tre klienter måste skicka villkorsversion och uttryckligt godkännande samt ha ångerformuläret /butik/angra utan inloggning, även när katalogen är stängd. Ange därefter de verifierade kanalerna i BUTIK_CLIENT_READY_CHANNELS. Se utrullningsordningen nedan.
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


## Hönsgården före öppning

* Ange BUTIK_RESEND_KEY för en verifierad avsändare på auroramedia.se och BUTIK_TEST_RECIPIENT som kontrollerad testbrevlåda. I test skickas alla aviseringar dit. I skarp drift används den betalda orderns adress. Vid misslyckad leverans ligger mejlet kvar i am_mail. Betalningshändelsen ger då 500 för omförsök. Försök igen från admin vid behov. Granska även studsar hos mejltjänsten. Utskick gäller köp, leverans och mottagande av ånger. Ett mottagningsbevis är ingen återbetalning.
* Testa hela flödet på isolerade testdomäner med separat databas, testnycklar och webhook, inklusive frakt 59 kr, fri frakt vid 499 kr, moms, postadress, korrekt mottagare, dubbla händelser och avbrott. Bekräfta att betalningsknappen anger betalningsskyldighet. Kontrollera även orderlänk, ånger utan inloggning vid stängd butik och delåterbetalning. PostNord är fraktsättet. Boka frakten hos transportören och lägg in spårningslänk i admin.
* Före publicering måste ansvarig bekräfta telefonnummer, leveranstid, returadress och vem som står för returfrakt. Jämför varje säljenhet med etikett, tillverkare, eventuell EU-ansvarig, svenska varningar, bildrätt och lager. Kontrollera särskilda märkningsregler per varutyp. Behåll utkast om något saknas. Läs [GPSR, särskilt artikel 19](https://eur-lex.europa.eu/eli/reg/2023/988/oj) och [distansavtalslagen](https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-200559-om-distansavtal-och-avtal-utanfor_sfs-2005-59/).
* Dokumentera behandlingar och intresseavvägning. Verifiera roller, biträdesavtal, underbiträden, regioner, loggning, skydd för överföringar och faktisk radering hos varje leverantör. Anpassa butikens information till utfallen före godkännande. Granska samtliga kakor, nätverksanrop och loggar även hos driftleverantören. Kontrollera att rätt klientadress kommer från en betrodd proxy. Kontrollera att am-clear-limits körs varje timme via pg_cron eller schemalägg motsvarande rensning separat före öppning.
* Begränsa orderåtkomst till ansvariga. Vid registerbegäran, verifiera identitet proportionerligt, samla relevanta uppgifter även hos biträden, granska andra personers uppgifter och svara säkert normalt inom en månad. Rätta och gallra med hänsyn till pågående krav och bokföring. Granska avstämda order månadsvis efter 38 månader. Spara nödvändiga verifikationer separat och gallra övriga personuppgifter inklusive anteckningar. Detta är en operatörsrutin. Ingen automatisk radering av verifikationer sker. Vid incident dokumenteras bedömning, skydd och eventuell anmälan till IMY samt information till berörda. Se [dataskyddsförordningen](https://eur-lex.europa.eu/eli/reg/2016/679/oj).


## Läs in lager till vald butik

I Produktutkast kan en operatör öppna lagerlistan i JSON-format som sparats från sortimentsöversikten. Pris i öre avser en säljenhet inklusive moms. Rader i filen med tomt pris eller saldo, avvikande källa eller ett nummer som redan är kopplat till en annan produkt granskas separat. Ett uttryckligt nollsaldo är tillåtet. Kontrollera möjliga dubbletter och välj högst en rad i varje par. Filnamn på bilder visas lokalt. Inga bilder laddas upp vid lagerimporten.

Kontrollera urvalet. Spara sedan hela gruppen som dolda artiklar i en transaktion. Servern hämtar aktuell text, leverantör och produktkoppling från intern katalog och kontrollerar kopplingen till den valda kanalen. Källans review_ref används som artikelnummer; det måste vara 2–48 tecken av A–Z, 0–9, understreck eller bindestreck och börja med bokstav eller siffra. Ett Hönsgårdsutkast kan inte importeras till en annan kanal. För en kopplad, dold lagervara utan saldo fyller importen i antal. Om priset saknas sätts det samtidigt. Om priset redan är satt måste det stämma exakt i öre, annars stoppas raden. Källans referens, artikelnummer och titel måste matcha underlaget. Befintliga belopp och antal skrivs aldrig över. Redan angivna nollor räknas som kända värden. Anteckningar, tillbehör, bilder och texter behålls. Ingen artikel aktiveras av importen. Gå till Sortiment och komplettera kostnad, moms, bilder, märkning och säkerhetsinformation. E-post är primär kontaktväg. Testläget kan köras utan telefonnummer, men skarp kassa kräver ett företagsnummer i köpinformationen.

## Gemensamma mejl och kundflöden

Hönsgården, Odlingsdagboken och AgilityManager har samma öppnings-, bild-, miljö- och villkorskontroller. Alla publicerade bilder måste komma från den valda kanalens privata lagring. Admin visar produktinformation, returadress, integritetsinformation, väntande mejl, orderutdrag och gallringsurval för alla kanaler.

Orderbekräftelse, leveransbesked och mottagningsbevis får butikens namn som avsändarnamn och butikens egen domän i länkarna. Avsändaradressen är fortsatt noreply@auroramedia.se, med svar till info@auroramedia.se. Domänen måste vara verifierad hos mejltjänsten. Leveransbeskedet använder orderns sparade leveransinformation. Mejl ersätter inte fraktbokning eller återbetalning. Testläget använder enbart BUTIK_TEST_RECIPIENT. Ett saknat testmottagarfält stoppar försäljning och utskick.

Migrationen lägger framtida betalnings-, leverans- och ångerbesked i am_mail atomiskt med orderändringen. Befintliga order köas inte om. Redan kvitterade meddelanden skickas inte på nytt vid dubbletthändelser. Resend får samma idempotensnyckel vid omförsök. Ett mejl som inte kan kvitteras ligger kvar för webhookens eller administratörens omförsök. Kunden får även ett daterat mottagningsbevis i webbläsaren; `sent: false` betyder att e-postleveransen inte är bekräftad.

Kundkontrakt:

```json
{"action":"checkout","channel":"odling","id":"UUID","total":25800,"lines":[],"accepted":true,"termsVersion":"catalog.settings.version"}
{"action":"withdraw","channel":"odling","number":"123","name":"Kund","email":"kund@example.org","message":"Hela beställningen","confirmed":true}
```

Ånger ger `{ok:true,at:NUMBER,sent:BOOLEAN}`. Det äldre `return` med privat order-id, e-post och meddelande fungerar fortsatt och får samma svarsfält. Ånger kräver varken öppen katalog eller ny betalning. Betalning, återbetalning, lageråterläggning, avbrott och mejlomförsök kan inte flytta en order mellan test och skarp miljö.

### Ordning före aktivering

1. Låt katalogerna vara stängda. Registrera den nya SQL-filen genom **en ny Lovable-migration**, efter redan installerade 0000/0001. Ändra inte deras journal eller historiska SQL-filer. Verifiera att service-role-anropet am_notice_channels ger hons, odling och agility och att publik åtkomst nekas. Lovable installerade filen som Drizzle 0002 den 14 december (commit 58a91b2).
2. Driftsätt handler, rules och notice tillsammans. Utan den nya kapabiliteten eller utan klientlistan returnerar katalogen stängt och checkout stoppas.
3. Driftsätt och kontrollera respektive klient. Hönsgården #186 har kontraktet vid a66d984. Garden #86 vid d6a67a2 och Agility #85 vid 9f5f597 behöver de separata klientpatcharna: de gamla versionerna saknar villkorsgodkännande och den publika ångerrutten. Verifiera mottagningsbevis och orderlänkar på respektive domän innan den kanalen listas.
4. Sätt BUTIK_CLIENT_READY_CHANNELS till en kommaavgränsad lista, exempelvis `hons` eller efter verifiering `hons,odling,agility`. Standard är tomt. Flaggan öppnar ingen katalog och tillåter inga skarpa köp på egen hand. Bekräfta testmejl, privata bilder, granskade produktuppgifter och giltiga villkor i testmiljön.
5. Följ den befintliga separata öppningsrutinen. Denna ändring sätter inga miljövariabler, kör inga produktionsmigrationer och öppnar inga butiker.

### Reproducerbara kontroller

Kör `node commerce/rules.test.mjs` och `node commerce/database-check.mjs` från reporoten. Den senare använder en tom PGlite-databas. CI kör också SQL-proven mot PostgreSQL. Kör därefter Deno-kontrollen och båda `api-check.mjs` och `channel-api-check.mjs` enligt butik-admin.yml. HTTP-proven använder den riktiga handlern och Stripe-signaturverifieraren med nätverket spärrat; Supabase, Stripe och Resend är simulerade. Kanalmatrisen täcker fel, dubbletter, korskanaler, lagring, villkorsversion, miljöspärrar, försäljning per betalningsläge och misslyckad kvittering efter ett lyckat mejlsvar. `commerce/mode-totals-check.sql` provar försäljningssiffrorna i både PGlite och PostgreSQL. Detta verifierar kodkontraktet, inte driftsatta nycklar eller leverantörernas leverans.


## Testköp och försäljningssiffror

Admin räknar försäljning, betalda order och order att hantera för det Stripe-läge som servern kör i. När butiken tar skarpa betalningar syns alltså inga testköp i siffrorna. Det kräver funktionen am_mode_totals i `commerce/migrations/20261215_mode_totals.sql`. Registrera filen som **en ny Lovable-migration** efter 0002. Den lägger bara till en läsfunktion och ändrar inga rader. Tills den är installerad räknar admin alla betalda order och säger det med en röd rad under siffrorna.

Ordervyn märker testköp med "Testköp", och följesedeln för ett testköp börjar med "TESTKÖP · skicka inte". Testköp drar från samma lagersaldo som skarpa köp. Återbetala testköpen fullt och lägg tillbaka dem i lagret medan servern fortfarande kör testnyckeln. Servern vägrar nämligen återlägga en order från ett annat betalningsläge. Kontrollera saldot i Lager innan du byter till skarpa nycklar.

## Drift i Aurora Medias Lovable-projekt

Driftsätt reglerna i supabase/functions/butik/rules.mjs tillsammans med adminversionen för att kunna komplettera de redan inlagda utkasten via fil. Den äldre funktionen stoppar återimport av ett känt artikelnummer.

Tabellerna har installerats via projektets Drizzle-migrationer 0000 och 0001. Kör inte samma SQL en gång till på den databasen. SQL-filerna i supabase/migrations används även för en ny isolerad databas och för testerna. I Lovable hanteras bildlagringen separat. Använd en privat lagringsyta am-products med 2 MiB och JPEG, WebP och PNG. Aktivera aldrig offentlig läsning av hela lagringsytan.

Databasen sparar stabila bildreferenser. Servern skapar tidsbegränsade länkar efter att den har kontrollerat kanal och synlighet. Admin ser förhandsvisningar under tio minuter. Öppna butiker kan visa publicerade bilder under en timme per utfärdad länk. En utlämnad länk kan fortsätta fungera till utgångstiden även om artikeln därefter döljs. Klistra aldrig in en sådan tillfällig länk i en produkt eller som omslag. Använd den permanenta referensen från bilduppladdningen. 


## Inköp i admin

Under Butiker → Inköp går det att söka på namn, SKU, leverantör och EAN. Sortiment och Lager visar en notis när en aktiv lagervara når sin varningsgräns. Okänt saldo har en separat påminnelse för inventering. Varje länk hämtas från den valda butikens interna produktunderlag. Den öppnar artikeln hos Faire eller Ankorstore. Kontrollera variant, kolli, minimiorder och frakt innan du beställer. Extra granskning markeras för möjliga dubbletter och osäkra villkor.

I en betald order syns länken även på orderraden fram till leverans. Inga beställningar läggs hos grossisten automatiskt. Hönsgårdens förhandslänk visar en fryst kopia av kunduppgifter om varorna som uppdateras separat från admin. Inköpspriser och grossistlänkar ingår bara i admin.

### Tillfällig inköpskorg

Välj artiklar under Inköp och ange önskat antal säljenheter. Varje butik har en egen korg som finns kvar när du byter adminflik eller öppnar en artikel. Korgen försvinner när du lämnar sidan eller laddar om. Knappen Visa korgen går direkt till underlaget, även på mobil. Hämta CSV-filen för att behålla urvalet. Korgen ändrar varken lager, produktdata, priser eller butikens öppningsstatus.

Kolliförslag kräver att underlaget har ett helt, positivt kolliantal och att du har kontrollerat rätt variant och säljenhet hos leverantören. Förslaget ändrar inte ditt antal förrän du väljer Använd. Radbelopp kräver känd valuta och att du kontrollerar listpris, prisenhet och momsgrund. Ett pris per kolli räknas bara på kontrollerade hela kollin. Okänt pris, okänd valuta eller okänd momsgrund ger inget beräknat radbelopp. En saknad valuta antas aldrig vara SEK.

Korgen grupperas per leverantör, plattform, varumärke och valuta. Netto och brutto visas var för sig; inget sammanlagt belopp skapas över valutor eller momsgrunder. Minimiorderns momsgrund finns inte som separat uppgift i det äldre grossistunderlaget. Den måste därför kontrolleras för gruppen. Jämförelsen görs först när alla gruppens radbelopp är kända och har samma momsgrund som minimiordern. Olika minimiorder för samma grupp, saknat varumärke eller ett ofullständigt underlag stoppar jämförelsen. Ändrade källuppgifter nollställer berörda kontroller i korgen.

CSV-filen innehåller valda antal, våra och leverantörens artikelnummer, källa, datum, valuta, prisgrund och kvarstående kontrollpunkter. Okända uppgifter anges uttryckligen. Text som annars skulle tolkas som en kalkylbladsformel skyddas i exporten. Filen är ett internt inköpsunderlag; ingen beställning skickas och inga leverantörskonton kontaktas. Frakt, tillgänglighet och leverantörens villkor måste fortfarande bekräftas.

Beräkning och export testas med `npm test -- src/pages/admin/purchasingCart.test.ts`. `commerce/check-admin.mjs` provar den riktiga adminvyn med en isolerad, simulerad server på 375 och 1440 pixlar, inklusive kanalbyte, kollipris, momsgränser, export och oförändrat lager. Alla leverantörsposter i provvyn är fiktiva. Butik-admin-jobbet i CI kopierar de tre adminmodulerna till provmiljön och bygger dem där; inga nya paket behövs.

## Listpris och bildgranskning

Administratören ser leverantörens belopp i källvalutan med angiven momsgrund. Inköpstaket avser hela kostnaden i SEK inklusive inleverans. Skillnaden mellan listunderlag och tak är preliminär. Registrera verifierad kostnad separat. Varje leverantörsvariant länkas direkt till sin produktsida. Länken för bildgranskning är bara till för internt bruk. En bildreferens ska aldrig kopieras till butikens bildfält utan bekräftad bildrätt och variant. Utred slutmarkerade varor innan de tas in. Beställningsvaror utan känd kapacitet kan ligga kvar som dolda utkast.
