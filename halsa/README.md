# Hälsa

Privat logg för mat, dryck, sömn, steg, vikt, träning och mående. Appen ligger på `/halsa` och går att lägga på hemskärmen. Ingen annan sida länkar till den, och sökmotorer ombeds att inte visa den.

![Idag, en uträkning och Resan i mobilstorlek. Siffrorna är påhittade.](bild.jpg)

![Ett fält för allt, en natt i ord, mat och rörelse, dagens mål, svar vid hämtning, en signal, schemat och sömn inför ett pass. Siffrorna är påhittade.](smartare.jpg)

| Plats | Innehåll |
| --- | --- |
| `src/halsa/` | Appen |
| `supabase/functions/halsa/` | Servern. `model.ts` räknar mål och summor och delas med appen |
| `halsa/` | Sidan, bygget, migrationen och kontrollen |
| `public/halsa/`, `public/halsa-sw.js` | Ikoner, manifest och start utan nät |

Appen byggs för sig, efter sajten, till `dist/halsa/`. `src/main.tsx` skickar `/halsa` vidare dit om servern svarar med startsidan på alla adresser.

## Installera

1. Lägg in filerna i `migrations/` i datumordning i Lovable som nya spårade migrationer efter `0002`. De två första skapar sex tabeller och tretton funktioner. `20261224_halsa_more.sql` lägger till en kolumn för alla mätvärden från telefonen. Appen och funktionen fungerar också utan den, men då sparas bara steg, energi, minuter, sträcka och vilopuls.
2. Driftsätt funktionen `halsa`. Den använder `ADMIN_SECRET` och `LOVABLE_API_KEY`, som redan finns i projektet.
3. Publicera sajten.
4. Öppna `https://auroramedia.se/halsa` i Safari. Tryck på Dela och välj Lägg till på hemskärmen.
5. Öppna appen från hemskärmen och logga in med administratörslösenordet. Appen ber dig då att välja ett eget lösenord. Med adressen och det lösenordet loggar du in på alla enheter.

## Ett fält för allt

Tryck på Skriv här och skriv som du pratar: `gick och la mig 21 och vaknade 07, åt två ägg och gick 30 min`. Samma fält tar mat, dryck, rörelse, sömn, tupplur och vikt. `src/halsa/activities.ts` läser raden på telefonen. Den känner igen ett sextiotal aktiviteter, längd i ord och siffror, sträcka och klockslag, också `halv tio`. Ord som den inte känner till blir en egen aktivitet med dina ord, om du har skrivit hur länge den varade. Hela raden måste gå att förstå. Annars tar AI vid, eller så säger appen till.

Skriv `la mig 22` när du lägger dig och `vaknade nu` på morgonen, så sätter appen ihop natten. Läggdagen väntar på telefonen så länge. Ett klockslag senare än nu hamnar på dagen före, och granskningen visar vilken dag det blir.

Hur hårt något var väljer du med ett tryck: lätt, medel eller hårt. Talen följer Compendium of Physical Activities, och för gång och löpning med sträcka ACSM:s formler. Energin är det som aktiviteten lägger till utöver vila.

## Rörelse i dagens mål

Grundmålet gäller en vanlig dag utan träning. Rörelse höjer dagens mål. Tryck på siffran i ringen för att se hur.

- Varje aktivitet lägger till sin energi. Vilan under passet ingår redan i grundmålet och räknas bort.
- Steg räknas bara över det som en vanlig dag rymmer: 5 000, 7 500, 10 000 eller 12 500, efter valet Vardagen utan träning. Steg under ett loggat pass räknas i passet.
- Har klockan mätt mer aktiv energi än så gäller klockan. Den del som hör till en vanlig dag dras då av.
- Samma pass från klockan och för hand räknas en gång.

Tillägget avrundas nedåt till hela tiotal. Det går att stänga av i samma ruta.

## Signaler

`src/halsa/signals.ts` jämför dagen med din egen median för de senaste fyra veckorna. Det krävs sju dagar med värden. En signal säger vad som syns, vanliga skäl, vad du kan göra och när du bör söka hjälp. Den ställer ingen diagnos.

| Signal | När den visas |
| --- | --- |
| Klockan har varnat om ditt hjärta | Klockan har skickat en varning i dag eller i går |
| Kroppen jobbar hårdare än vanligt | Minst två av: vilopuls 6 slag över, HRV 30 procent under, andning 2 över, handled 0,8 grader över |
| Ett värde avviker för andra dagen | Ett av dem, två dagar i rad |
| Låg syrenivå | Dagens snitt under 91 procent |
| Kort sömn | Under fem timmar, eller under sex timmar tre av sju dagar |
| Flera tunga dagar | Tungt eller Segt tre av sju dagar |
| Kort tid mellan pass | Under elva timmar de närmaste två dagarna |
| Många nätter | Fler än tre nattpass i följd |

Elva timmar och tre nätter kommer från Stockholms universitets råd om skiftarbete. De andra gränserna är appens egna val. Två värden måste avvika, så att ett enstaka mätfel inte ger en signal. Signalerna visas när du öppnar appen. Inga notiser skickas.

## Sömn runt passen

Ställ in dina tider för dag, kväll och natt en gång under Mina passtider. De sparas med målen på servern, aldrig i repot. Sedan lägger du in ett pass med ett tryck på dagen i Mitt schema.

`src/halsa/sleepPlan.ts` räknar fram när du kan sova före och efter varje pass, mellan nattpass och efter den sista natten, och när det är dags för sista kaffet. Den utgår från ditt sömnmål, 75 minuter från uppvaknande till pass och 75 minuter från pass till säng. Det går att ändra under Anpassa efter din resväg. En registrerad sömn tar bort det du redan har sovit. Har du sovit kort mellan två nätter föreslår appen en vila före nästa pass. Källorna visas i appen.

## Min dag

Morgonvyn utgår från det senast registrerade uppvaknandet i dag, även på eftermiddagen. En fast reservtid kan väljas under Din dygnsrytm. Utan en känd starttid väntar appen med tidsstyrda dryckesråd. En personlig jämförelse kräver minst tre tidigare registrerade värden under de sju senaste avslutade dagarna. Den visar medianen. Dagar utan värden fylls aldrig i med gissningar. Öppna kortet för att se varför ett råd valts, följa utvecklingen, byta ämne eller logga något direkt.

Vägledningen bygger på lokala regler och vanliga frågor om sex ämnen. Källorna finns i `src/halsa/daily.ts` och visas i appen. Den ger vardagsförslag, kan inte bedöma symtom och ersätter inte vårdråd. Vätskemålet är en uppskattning. Stäng av dryckesråd under Din dygnsrytm om du behöver följa särskilda råd.

## Dagligt stöd och arbetstider

Idag börjar med en kort hälsning. En markering av mående uppdaterar dagens rad i hälsologgen. Stödet väljs på enheten utifrån tid på dygnet, sömn jämfört med egen historik, aktuellt mående och de arbetstider som angetts. När ett nattpass är slut väntar appen med morgonråden tills du har vaknat enligt loggen eller ditt eget val under Min rytm. Den tar också hänsyn till om ett nytt pass börjar eller om dagen byts. Lugn vy döljer målen på dagens sida till nästa dag eller tills de slås på igen.

En stund för mig ger tillgång till korta förslag, en paus som styrs av användaren och texter att låna för att be om sällskap. Inget meddelande skickas. Ämnet i dialogen försvinner när den stängs. Bara ett frivilligt valt steg, status och datum sparas lokalt. Vägledningen är tänkt som vardagsstöd. Läs mer hos [1177](https://www.1177.se/liv--halsa/psykisk-halsa/att-ma-daligt/) och [Prevent om skiftarbete](https://www.prevent.se/jobba-med-arbetsmiljo/osa/skiftarbete-och-nattarbete/).

Mitt schema öppnas från Idag och framtida datum. Ange ett pass, upprepa med valfritt dagintervall, markera ledigt eller välj Läs in flera pass. Skriv exempelvis `2027-01-05 21:00-07:00` och `2027-01-06 ledig` på varsin rad. Den lediga dagen kan börja med slutet av föregående nattpass. Granska alla tider före import. Dubbletter hoppas över och krockar måste lösas före sparande. Kalenderfiler (.ics) stöder enstaka tidsatta händelser i enhetens tidszon eller UTC. Någon automatisk koppling till en arbetskalender görs inte.

Ange osäkra arbetstider med Preliminärt pass eller lägg till `prel` i texten, till exempel `2027-01-05 21:00-07:00 prel`. Tiden syns i kalendern men ger inga automatiska skiftråd. Markeringen bevaras även i säkerhetskopian. Bekräfta tiden genom att redigera passet. Varje dag kan ändras för sig. Importerade tider med `STATUS:TENTATIVE` behandlas också som preliminära.

Under Min rytm kan du tillfälligt byta råd om du vaknat, jobbar, jobbar natt, varvar ner eller är ledig. Automatiken kan återtas direkt. Nästa bekräftade pass eller ett senare registrerat uppvaknande tar över. Annars upphör valet efter högst 12 timmar, eller 20 timmar för egen uppvakning. Midnatt i sig avbryter inget aktivt val. Kalenderdatum för mat, dryck och mätvärden ändras aldrig. Inga notiser eller larm skapas.

Veckovyn visar det kortaste återstående uppehållet under ett dygn inför veckans bekräftade pass. Klockslagen räknas om till faktisk tid, även vid byte av sommartid. Hela uppehållet inkluderar resor och tid hemma. Det är ingen bedömning av lagstadgad vila. Sömn efter nattpass jämförs med sömn på andra arbetsdagar med medianer över de senaste 28 avslutade kalenderdagarna. Det krävs minst tre dagar med registrerad sömn i varje grupp. Saknade värden, blandade dagar och osäkra pass räknas inte. Uppgifterna kan inte avgöra orsaken till en skillnad.

Schemat sparas på enheten med enbart datum, tider och markeringar för ledighet och preliminära pass. Inget skickas till AI. Hämta en separat kopia i Mitt schema innan du byter enhet eller loggar ut. Behandla kopian som privat. Utloggning tar bort de lokala valen och schemat.

## Mitt 2027

Öppna **Idag → Mitt 2027**. Välj ett till tre områden, formulera mål och steg för olika mycket ork och välj antal dagar för alla mål tillsammans. Under **Året** går det att ändra ett månadssteg. **Balans** visar frivilliga svar för åtta områden månad för månad. Ett tomt svar saknar värde.

Före januari går det att prova. Året börjar räknas den 1 januari 2027 även om veckan började i december. En markering per kalenderdag, måndag som veckostart och inga steg att ta igen. Målen turas om efter antal genomförda dagar och när de senast fick tid. Vid lika läge får månadens fokus gå först. Under och efter nattpass väntar förslaget enligt Min rytm. Ingen sömn eller arbetstid skapas av planen.

Planen, svaren och markeringarna sparas i `halsa.year-2027` i den här webbläsaren. De följer aldrig med till servern eller AI. Vid utloggning och nekad session rensas de. En egen kopia kan sparas som en läsbar JSON-fil. Förvara den privat. Välj **Jag har redan en kopia** när du börjar på en ny enhet. En befintlig plan ersätts först efter bekräftelse.

## Matbanken

Beskriv maten i vanlig svenska under Skriv här, eller sök på namn under Andra sätt och AI. Kontrollera föreslagna mängder, ändra vid behov och välj Spara. Enheter som bit, glas och portion har uppskattade vikter eller volymer. En angiven vikt har företräde. En ingrediens med okänd vikt kan göra att hela meningen behöver granskas av AI eller anges för hand. Spara vanliga mängder på enheten och ge en hel kombination ett eget namn under Spara som snabbval.

- [Livsmedelsverkets livsmedelsdatabas version 2026-07-01](https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen/) är källan till 2 606 livsmedel. Data används enligt [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.sv). Urvalet av 17 näringsvärden, textnormalisering, sökord, portionsförslag och omräkning till portion har gjorts här. Ursprungsvärdena gäller 100 gram ätlig del. Tomma fält saknar värde.
- Två separata jämförprodukter kommer från [Tulip via Dabas](https://www.dabas.com/productsheet/05741300523954) och [Candyking Original Mix via Mathem](https://www.mathem.se/se/products/64444-candyking-losviktsgodis-original-mix/). Recept, bitvikt och innehåll kan skilja sig. Okända näringsvärden utelämnas i detaljvyn och bidrar inte till summerade värden.
- För att bygga om databasen, hämta hela kalkylbladet från [Sök näringsinnehåll](https://soknaringsinnehall.livsmedelsverket.se/). Kör `python halsa/import-food.py fil.xlsx` med `openpyxl` installerat. Granska ändrade id:n, antal och näringsvärden och uppdatera tester och version före publicering. Bygget av webbappen hämtar ingenting från externa källor.

## Apple Hälsa

En webbapp får inte läsa Apple Hälsa. [Health Auto Export](https://help.healthyapps.dev/sv/health-auto-export/automations/rest-api/) eller en egen genväg på iPhone kan skicka valda värden till funktionen `halsa`. Tredjepartsappen kan kräva abonnemang.

### Om andra värden kommer in men sömn saknas

1. Kontrollera att det finns en registrerad sömn i Apple Hälsa och att Health Auto Export får läsa Sömn under profilbilden och Appar.
2. Öppna den befintliga exporten Hälsa · Min dag på telefonen. Behåll nyckeln och kontrollera att Sleep Analysis ingår i hälsomåtten, att klockan är tillåten som källa samt att exporten är aktiverad. Använd JSON v2, Standard (i går och i dag), dagssummering och summerad sömn med sluttid.
3. Kör nu med upplåst iPhone. Gå tillbaka till Idag och tryck på Sömn i den övre raden. Endast en sparad rad för vald dag med källa Apple och positiv sovtid ger bekräftelsen ”Sömn sparad från Apple Hälsa”. En egen logg, ett tryck på Jag vaknade nyss eller senaste kontakt räcker aldrig. Vid frånkoppling kan tidigare sparade uppgifter finnas kvar.
4. Tillåt bakgrundsuppdatering för Health Auto Export. iOS styr tidpunkten och telefonen måste vara upplåst när mätvärdena läses. När Hälsa öppnas eller blir synlig hämtar den sparade värden. Om en tidigare aktiv koppling fortfarande saknar dagens sömn kontrollerar appen även efter 8 och 30 sekunder. Den vanliga tvåminuterskontrollen fortsätter bara i förgrunden.
5. Vid behov kan Manuell uppladdning i samma export hämta äldre sömn. Upprepade leveranser använder samma referens per uppvakningsdag. En kortare delleverans ersätter inte en längre sömn. Manuellt redigerade eller borttagna poster är skyddade.

### Första kopplingen

Välj Inställningar och Koppla Apple Hälsa. **Koppla enbart sömn** förbereder en separat aktiv export av endast Sleep Analysis med 30 minuter som önskat intervall. Alternativet **1. Koppla alla hälsomått** omfattar redan sömn om du ger behörighet. Övriga knappar hämtar träning utan rutt, sinnestillstånd eller pulsvarningar. Välj bara det du vill dela. Länkarna använder [Health Auto Exports format](https://help.healthyapps.dev/en/health-auto-export/automations/deep-link/) och visas med skrivnyckeln enbart när den skapas. Byt inte nyckel för att felsöka sömn, eftersom äldre exporter då slutar fungera.

### Sömnfaser

Serverversion `sleep-1` för samman osummerade sömnfaser efter uppvakningsdatum, även efter kl. 15 och över midnatt. Ett uppehåll på mer än 90 minuter skiljer perioder åt för datumvalet. Luckor räknas inte som sömn. Vid överlapp räknas samma minut bara en gång i sovtiden. Tiderna gäller hela leveransen, så använd helst dagssummering om enskilda faser annars skulle delas upp i flera anrop. Använd summerad sömn tills serverversionen är bekräftad. Se [formatet](https://help.healthyapps.dev/en/health-auto-export/export-format/health-metrics/) och [felsökning av uteblivna värden](https://help.healthyapps.dev/en/health-auto-export/troubleshooting/missing-data/).

Hämta senaste värden svarar med klockslag, vad som är nytt, vad som saknas och när telefonen senast skickade något.

- Steg, energi, träningsminuter och sträcka behåller högsta mottagna dagssumma. Vilopulsen uppdateras av nästa giltiga leverans.
- Alla andra mått sparas som ett tal per dag i kolumnen `more`. `supabase/functions/halsa/measures.ts` ger dem svenska namn och enheter. Ett mått som saknas där sparas under sitt eget namn och visas under Fler mått. Näring utom vatten och uppgifter om sex, mens och graviditet sparas aldrig.
- Sinnestillstånd från klockan blir en rad för mående. Klockans varningar räknas per dag.
- Om en annan app sparar vatten i Hälsa kan Dietary Water eller `water_ml` i en genväg leverera dagens summa. Den högsta av importen och mängden alkoholfri dryck loggad här visas för att undvika dubbelräkning. Om loggarna är olika kan detta underskatta intaget. Använd helst en gemensam logg.
- Vikt, sömn och träningspass blir egna rader. En rad som ägaren har ändrat eller tagit bort skrivs inte över.
- Nyckeln kan lämna värden men inte läsa dem. En ny nyckel stänger den gamla.

## Uppgifter

Repot är publikt. Lägg aldrig egna hälsovärden i kod, test, bilder eller ärenden.

- Bara funktionen `halsa` når tabellerna. De har radskydd utan regler, och `anon` och `authenticated` saknar rättigheter.
- Varje enhet får en egen nyckel när du loggar in. Av nyckeln sparas bara SHA-256, och av lösenordet bara en saltad hash.
- Fem fel lösenord stänger inloggningen med det egna lösenordet i en kvart. Administratörslösenordet fungerar alltid, också för att välja ett nytt.
- `node halsa/link.mjs` skriver ut en engångslänk för att välja lösenord och den SQL som gör att den fungerar. Länken gäller i tre dagar och slutar fungera när lösenordet är valt.
- Snabbval, matbanken, aktiviteter, signaler, sömnråd och råden i Min dag kräver ingen AI-tjänst. När AI är tillåten och användaren väljer Räkna ut kan okända beskrivningar och förhandsgranskade foton gå till Googles modell genom Lovables AI-tjänst. Vikten stannar i funktionen `halsa`, som räknar om ansträngning till energi. Loggen sparar bara en miniatyr av en godkänd matbild.
- En lokal kopia av dagens logg, egna portioner och snabbval kan finnas kvar medan du är inloggad. Logga ut före enhetsbyte. Vänta först tills eventuella offlineändringar har synkats.
- Högst 80 uträkningar om dagen.
- Appen kan ladda ner allt som en JSON-fil.

## Så räknas dagsmålet

Viloförbränningen räknas med Mifflin–St Jeor och ökas efter hur mycket vardagen kräver. Underskottet följer måldatumet men blir aldrig större än 500 kcal om dagen. Det är grundmålet, och rörelse läggs till dag för dag. Vikten i "Resan" är ett glidande värde, så att en salt middag inte ser ut som ett bakslag. Alla mål går att skriva över under Inställningar.

## Databasen

Den riktiga databasen vägrar `update` och `delete` utan `where` när anropet kommer genom API:et. Testdatabasen gör inte det, så `server.test.ts` kontrollerar det för sig.

## Kontrollera

```sh
npx vitest run src/halsa
npm run build && node halsa/check.mjs [mapp för bilder]
```

`check.mjs` kör hela flödet i en webbläsare i mobilstorlek mot den riktiga servern och den riktiga databaskoden i minnet. Alla värden är syntetiska. Telefonleveransen simuleras och AI-svaren är förberedda. Testet ersätter inte en körning på en upplåst iPhone. Kontrollera även att ett OPTIONS-anrop utan nyckel till funktionen returnerar `X-Halsa-Version` med värdet `sleep-1` för den här versionen.
