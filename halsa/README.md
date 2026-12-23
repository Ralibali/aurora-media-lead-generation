# Hälsa

Privat logg för mat, dryck, sömn, steg, vikt, träning och mående. Appen ligger på `/halsa` och går att lägga på hemskärmen. Ingen annan sida länkar till den, och sökmotorer ombeds att inte visa den.

![Idag, en uträkning och Resan i mobilstorlek. Siffrorna är påhittade.](bild.jpg)

| Plats | Innehåll |
| --- | --- |
| `src/halsa/` | Appen |
| `supabase/functions/halsa/` | Servern. `model.ts` räknar mål och summor och delas med appen |
| `halsa/` | Sidan, bygget, migrationen och kontrollen |
| `public/halsa/`, `public/halsa-sw.js` | Ikoner, manifest och start utan nät |

Appen byggs för sig, efter sajten, till `dist/halsa/`. `src/main.tsx` skickar `/halsa` vidare dit om servern svarar med startsidan på alla adresser.

## Installera

1. Lägg in `migrations/20261223_halsa.sql` och sedan `migrations/20261223_halsa_link.sql` i Lovable som nya spårade migrationer efter `0002`. De skapar sex tabeller och tretton funktioner och rör inget som redan finns.
2. Driftsätt funktionen `halsa`. Den använder `ADMIN_SECRET` och `LOVABLE_API_KEY`, som redan finns i projektet.
3. Publicera sajten.
4. Öppna `https://auroramedia.se/halsa` i Safari. Tryck på Dela och välj Lägg till på hemskärmen.
5. Öppna appen från hemskärmen och logga in med administratörslösenordet. Appen ber dig då att välja ett eget lösenord. Med adressen och det lösenordet loggar du in på alla enheter.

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

## Matbanken

Beskriv maten i vanlig svenska eller sök på namn under Vad åt du? Kontrollera föreslagna mängder, ändra vid behov och välj Spara. Enheter som bit, glas och portion har uppskattade vikter eller volymer. En angiven vikt har företräde. En ingrediens med okänd vikt kan göra att hela meningen behöver granskas av AI eller anges för hand. Spara vanliga mängder på enheten och ge en hel kombination ett eget namn under Spara som snabbval.

- [Livsmedelsverkets livsmedelsdatabas version 2026-07-01](https://www.livsmedelsverket.se/om-oss/psidata/livsmedelsdatabasen/) är källan till 2 606 livsmedel. Data används enligt [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.sv). Urvalet av 17 näringsvärden, textnormalisering, sökord, portionsförslag och omräkning till portion har gjorts här. Ursprungsvärdena gäller 100 gram ätlig del. Tomma fält saknar värde.
- Två separata jämförprodukter kommer från [Tulip via Dabas](https://www.dabas.com/productsheet/05741300523954) och [Candyking Original Mix via Mathem](https://www.mathem.se/se/products/64444-candyking-losviktsgodis-original-mix/). Recept, bitvikt och innehåll kan skilja sig. Okända näringsvärden utelämnas i detaljvyn och bidrar inte till summerade värden.
- För att bygga om databasen, hämta hela kalkylbladet från [Sök näringsinnehåll](https://soknaringsinnehall.livsmedelsverket.se/). Kör `python halsa/import-food.py fil.xlsx` med `openpyxl` installerat. Granska ändrade id:n, antal och näringsvärden och uppdatera tester och version före publicering. Bygget av webbappen hämtar ingenting från externa källor.

## Apple Hälsa

En webbapp får inte läsa Apple Hälsa. [Health Auto Export](https://help.healthyapps.dev/sv/health-auto-export/automations/rest-api/) eller en egen genväg på iPhone kan skicka valda värden till funktionen `halsa`. Tredjepartsappen kan kräva abonnemang.

1. Välj Inställningar och Koppla Apple Hälsa. Spara nyckeln privat. Inställningslänkarna använder [Health Auto Exports format](https://help.healthyapps.dev/en/health-auto-export/automations/deep-link/) och innehåller varken nyckel eller mätvärden.
2. Förbered en export för hälsomått och en separat för träningspass. Kontrollera tillåtna mått, låt rutter vara av och lägg till det kopierade värdet för `Authorization` i båda. Aktivera, spara och kör med upplåst telefon.
3. Använd summerad sömn med sluttid även för dagsömn. Enskilda osummerade sömnstadier kan hamna på nästa dag om de slutar efter kl. 15. Välj Hämta senaste värden och kontrollera varje mätvärde. Senaste kontakt kan avse en tom leverans. iOS styr tidpunkten. Följ guiden i appen för en morgonautomatisering om du vill. Webbsidan hämtar inkomna värden vid öppning, vid återgång till appen och ungefär varannan minut när appen är synlig och kopplad.

- Steg, energi, träningsminuter och sträcka behåller högsta mottagna dagssumma. Vilopulsen uppdateras av nästa giltiga leverans.
- Om en annan app sparar vatten i Hälsa kan Dietary Water eller `water_ml` i en genväg leverera dagens summa. Den högsta av importen och mängden alkoholfri dryck loggad här visas för att undvika dubbelräkning. Om loggarna är olika kan detta underskatta intaget. Använd helst en gemensam logg.
- Vikt, sömn och träningspass blir egna rader. En rad som ägaren har ändrat eller tagit bort skrivs inte över.
- Nyckeln kan lämna värden men inte läsa dem. En ny nyckel stänger den gamla.

## Uppgifter

Repot är publikt. Lägg aldrig egna hälsovärden i kod, test, bilder eller ärenden.

- Bara funktionen `halsa` når tabellerna. De har radskydd utan regler, och `anon` och `authenticated` saknar rättigheter.
- Varje enhet får en egen nyckel när du loggar in. Av nyckeln sparas bara SHA-256, och av lösenordet bara en saltad hash.
- Fem fel lösenord stänger inloggningen med det egna lösenordet i en kvart. Administratörslösenordet fungerar alltid, också för att välja ett nytt.
- `node halsa/link.mjs` skriver ut en engångslänk för att välja lösenord och den SQL som gör att den fungerar. Länken gäller i tre dagar och slutar fungera när lösenordet är valt.
- Snabbval, matbanken och råden i Min dag kräver ingen AI-tjänst. När AI är tillåten och användaren väljer Räkna ut kan okända beskrivningar och förhandsgranskade foton gå till Googles modell genom Lovables AI-tjänst. Träningsbeskrivningar kan inkludera vikt. Loggen sparar bara en miniatyr av en godkänd matbild.
- En lokal kopia av dagens logg, egna portioner och snabbval kan finnas kvar medan du är inloggad. Logga ut före enhetsbyte. Vänta först tills eventuella offlineändringar har synkats.
- Högst 80 uträkningar om dagen.
- Appen kan ladda ner allt som en JSON-fil.

## Så räknas dagsmålet

Viloförbränningen räknas med Mifflin–St Jeor och ökas efter hur mycket vardagen kräver. Underskottet följer måldatumet men blir aldrig större än 500 kcal om dagen. Vikten i "Resan" är ett glidande värde, så att en salt middag inte ser ut som ett bakslag. Alla mål går att skriva över under Inställningar.

## Databasen

Den riktiga databasen vägrar `update` och `delete` utan `where` när anropet kommer genom API:et. Testdatabasen gör inte det, så `server.test.ts` kontrollerar det för sig.

## Kontrollera

```sh
npx vitest run src/halsa
npm run build && node halsa/check.mjs [mapp för bilder]
```

`check.mjs` kör hela flödet i en webbläsare i mobilstorlek mot den riktiga servern och den riktiga databaskoden i minnet. Alla värden är syntetiska. Telefonleveransen simuleras och AI-svaren är förberedda. Testet ersätter inte en körning på en upplåst iPhone. Kontrollera även att ett OPTIONS-anrop utan nyckel till funktionen returnerar `X-Halsa-Version` med värdet `daily-1` för den här versionen.
