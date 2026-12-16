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
