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

## Apple Hälsa

En webbapp får inte läsa Apple Hälsa. Appen Health Auto Export skickar i stället värdena till funktionen `halsa`. Tryck på Koppla Apple Hälsa under Inställningar, så visar appen adressen, nyckeln och varje steg.

- Steg, energi, träningsminuter, sträcka och vilopuls sparas per dag. Högsta värdet gäller, så samma dag kan skickas flera gånger.
- Vikt, sömn och träningspass blir egna rader. En rad som ägaren har ändrat eller tagit bort skrivs inte över.
- Nyckeln kan lämna värden men inte läsa dem. En ny nyckel stänger den gamla.

## Uppgifter

Repot är publikt. Lägg aldrig egna hälsovärden i kod, test, bilder eller ärenden.

- Bara funktionen `halsa` når tabellerna. De har radskydd utan regler, och `anon` och `authenticated` saknar rättigheter.
- Varje enhet får en egen nyckel när du loggar in. Av nyckeln sparas bara SHA-256, och av lösenordet bara en saltad hash.
- Fem fel lösenord stänger inloggningen med det egna lösenordet i en kvart. Administratörslösenordet fungerar alltid, också för att välja ett nytt.
- `node halsa/link.mjs` skriver ut en engångslänk för att välja lösenord och den SQL som gör att den fungerar. Länken gäller i tre dagar och slutar fungera när lösenordet är valt.
- Text och foton som ska räknas ut går till Googles modell genom Lovables AI-tjänst. Fotot sparas inte, bara en miniatyr på 144 × 144 punkter.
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

`check.mjs` kör hela flödet i en webbläsare i mobilstorlek mot den riktiga servern och den riktiga databaskoden i minnet. Bara AI-svaren och lösenordet är påhittade.
