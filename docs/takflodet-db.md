# Takflödet i kundportalen

Kör `node scripts/test-roof-db.mjs` i projektroten. Testet använder en fristående PGlite-databas och simulerar användaridentiteter. Det provar två skrivningar av samma version i följd. Verifiera även med två inloggade sessioner i en testmiljö före drift.

## Förbered ett pilotföretag

1. Installera `supabase/migrations/20261216070000_roof_cases.sql` i testmiljön. Behåll `roof_private` utanför de scheman som exponeras av API:t.
2. Använd ett befintligt, verifierat konto i projektets Supabase Auth och kontrollera att användaren får tillgång till företagets samtliga ärenden. Kör följande som databasägare med företagets namn och användarens UUID som parametrar. Spara det returnerade företags-ID:t för eventuella kollegor och formulärkopplingar.

```sql
with company as (
  insert into roof_private.companies(name) values ($1) returning id
)
insert into roof_private.members(user_id, company_id)
select $2::uuid, id from company returning company_id;
```

3. Lägg till fler medarbetare med `insert into roof_private.members(user_id, company_id) values ($1, $2)`. En användare får tillhöra ett företag. Ta bort medlemskapet vid avslutad behörighet. Nästa läsning eller skrivning kontrollerar åtkomsten på nytt.
4. Kontrollera med två separata företagskonton att de bara ser sina egna ärenden. Ett konto utan medlemskap ska få `no_membership`. Välj ett exempelärende, spara en ändring som kollega och kontrollera att en äldre version ger `version_conflict`.

Vid sparande ska `p_company` i `roof_save(p_company, p_case, p_expected)` vara det `company_id` som `roof_board()` returnerade när utkastet skapades. Om användaren har bytt företag avvisas gamla utkast med `no_membership`. Kassera då det gamla utkastet och hämta den nya vyn.

## Formulär från ett betrott serversystem

Anropa `roof_intake` med `service_role` på servern. Härled `p_company` från den verifierade integrationens konfiguration. Använd ett stabilt `p_reference` per formulärhändelse, exempelvis `webb-12345`. Skicka samma referens vid omförsök. Ett nytt anrop med samma företag och referens returnerar ärendet i sitt aktuella skick. Lämna aldrig ut tjänstenyckeln eller RPC-svaret till formulärbesökaren.

`p_case` behöver en rubrik i `title`. Mappa bara avsedda textfält som `customer`, `phone`, `email` och `notes` från formuläret. Ärendet får status `new`, ett eget ID och som standard ansvarig `Kontor` och dagens datum i Stockholm. Servern kan sätta `owner` och `due` enligt företagets rutiner. För en skarp koppling behövs en betrodd källa, verifierad fältmappning och ett beslut om gallring.

## Återställning

Ta först bort den nya klientversionen och stoppa eventuell formulärkoppling. Bevara alla uppgifter om ett företag redan har lagts upp. För en helt tom installation finns `supabase/rollback/20261216070000_roof_cases.sql`. Skriptet avbryter om något företag redan har lagts upp.

## Testa utan produktion

- Kör `npm run build` och sedan `node scripts/test-roof-browser.mjs` med Playwrights Chromium. Vid behov kan `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` peka på en lokal Chromium. Testet avlyssnar webbläsarens trafik lokalt och simulerar inloggningen. Ärendena hanteras av migrationen i PGlite.
- På `/portal/takflodet/demo` finns sju fiktiva ärenden i minnet. Omladdning eller Återställ tar bort ändringar i demon. Prova bara påhittade uppgifter.
- På `/portal/takflodet` krävs ett konto med medlemskap. Kontrollera återläsning efter omladdning och behörigheter i en separat Supabase-testmiljö med två användare innan pilotkunder släpps in.
- Listan uppdateras vid fönsterfokus och varje minut när sidan visas. Försenade och aktuella ärenden visas först. Vid byte till skickad offert föreslås tre kalenderdagar till uppföljning. Datumet kan ändras före sparning. Handläggaren kan kopiera en svarsmall och sköter själv kundkontakten. Inga mejl skickas av modulen.

## Offertassistent och Aurora Voice

Den här grenen utökar pilotens ännu ej publicerade grundmigration med `reply` och `blocked`. Vid en tidigare testinstallation, använd en separat ren testdatabas eller planera en versionsstyrd uppgradering innan du byter klient. Kör aldrig om grundmigrationen på en befolkad databas. Verifiera båda fälten i svaret från `roof_board`. Stoppa utrullningen om klient och schema inte stämmer.

Kundens senaste svar hålls åtskilt från interna anteckningar. En liten lokal klassificerare jämför svenska ord och ordpar med fiktiva exempel. Datum och kontaktbegränsningar kontrolleras med regler. En fråga ger ett utkast för mänsklig kontroll. Kontrollera alltid den faktiska offerten separat. Medarbetaren granskar och sparar ärendet. Ingen meddelandetjänst är kopplad till utkasten. Kontaktspärren gäller det enskilda ärendet och överlever uppdateringar och äldre klienter. Hantera eventuella bredare kontaktförbud i företagets övriga system. Ingen automatisk återöppning.

I pilotportalen kontrollerar Kopiera text åtkomst, ärendeversion och kontaktspärr vid varje klick. Vid läsfel, återkallad åtkomst eller ny ärendeversion kopieras inget. Pilotens förhandsvisning kan inte markeras för manuell kopiering. Den fiktiva demon använder fortsatt lokal kopiering.

### Demonstration på två minuter

1. Öppna /portal/takflodet/demo i testbygget. Välj **Prova tre kundsvar**. Fråga vad som ingår i priset. Kontrollera att utkastet lämnar frågan öppen tills någon granskat offerten.
2. Välj **Senare kontakt** och läs kanal och datum. Bekräfta datumet och spara. Kontrollera att ärendet flyttats från dagens lista. Öppna igen och välj **Kontaktstopp**, bekräfta och spara. Nu ska det saknas både utkast och knapp för att öppna ärendet igen.
3. Välj **Prova samtal**. Prova en fiktiv öppningsfras, exempelvis ett läckage, för att testa hänvisning till personal. Prova sedan takbyte, önskad tid och telefon med sms. Kontrollera texten, det preliminära kalenderutkastet och underlaget i ärendet. Spara först efter egen granskning. Återställ demon.

Demon använder endast exempel och en eventuell lokal svensk uppläsningsröst. Den tar inte emot telefonsamtal. Telefonväxel, taligenkänning, faktisk bokning, sms och påståenden om samtalskvalitet kräver separat verifiering. Aktivera aldrig telefoni via det publika formuläret.

### Import från godkänd samtalspilot

1. I isolerad testmiljö krävs migrationerna 20260927154000, 20261216070000 och därefter 20261218193000. Kontrollera att formulärreferenser inte börjar med det reserverade prefixet `voice-call:`. Installera matchande version av `admin-voice-pilots`.
2. Databasägaren verifierar företaget och sätter en uttrycklig koppling före första testsamtalet med `insert into roof_private.voice_routes(pilot_id, company_id) values ($1,$2)`. Kontrollera att testpiloten är av typen service och har godkänts. Använd inga riktiga kunduppgifter. Vid test av omleverans ska leverantören behålla sitt stabila externa samtals-ID.
3. I /admin/voice-pilots öppnar administratören ett registrerat samtal, kontrollerar företag och sammanfattning samt att kunden tillåtit återkontakt. För över först efter godkännande. Servicen kontrollerar sammanfattning, koppling, lagringstid och utfall igen. Ett andra försök för samma samtal skapar inget nytt ärende. Uppdatera ärendelistan. Kontrollera företag B och en återkallad användare. Importerade anteckningar tillhör ärendet och måste omfattas av företagets rutiner för åtkomst och gallring.
4. Avaktivera med `update roof_private.voice_routes set enabled=false where pilot_id=$1`. I en tom miljö körs återställningen av röstkopplingen före grundmigrationens återställning. Båda avbryter om data behöver bevaras.

Kör `npm test -- src/modules/takflodet`, `node scripts/test-roof-db.mjs` (inklusive röstmigrationen) samt `node scripts/test-roof-browser.mjs` efter webbbygget. Testerna använder fiktiva data. Kontrollera separat den faktiska telefonitjänsten, svenskt tal, samtycke, leverans, kalenderkonflikter, dubbla händelser och reservväg till personal före kundstart.
