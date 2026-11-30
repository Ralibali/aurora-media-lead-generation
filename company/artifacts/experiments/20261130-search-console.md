# Aurora Media i Google Sök

## Utgångsläge

**VERIFIED FACT** · I ägarens Search Console-rapport för maj–november 2026 hade auroramedia.se 26 800 visningar och 56 klick. Webbbyråsidan hade 9 863 visningar och snittposition 48,7. Sidan för innehåll hade 3 385 visningar och snittposition 37,5.

**VERIFIED FACT** · Vid byggtest av huvudgrenen före ändringen hade webbyråsidans förhandsvisning en H1, en ingress på 19 ord och inga H2. Så här såg innehållet ut mellan main-taggarna i HTML-källan.

```html
<main><h1>Webbyrå i Linköping</h1><p>Aurora Media är en webbyrå i Linköping som bygger hemsidor, SaaS, AI-lösningar, integrationer och digitala produkter för svenska företag.</p></main>
```

## Ändringen och hur den går att kontrollera

1. Bygg hela den publika sidan som HTML med samma React-komponenter som besökaren använder. Läs ett stycke långt ned på sidan med JavaScript avstängt.
2. Ge tjänsterna egna rubriker, priser eller offertunderlag, exempel och frågor. Länka från startsidan till AI-byrån i Linköping och Fortnox-integrationen.
3. Samla dubbletter på en adress. Kontrollera HTTP-svaren vid direktbesök, både med och utan avslutande snedstreck. Håll borttagna adresser och orter utan lokal beläggning utanför webbplatskartan.

Följande utdrag finns på olika ställen i den byggda källan för webbyråsidan. Ett vanligt HTTP-anrop kan nu läsa även projekten, prisavsnittet och svaren.

```html
<h1 class="hero-line">Webbyrå i Linköping</h1>
<h2 class="h2">Två projekt vid Bergs slussar i Ljungsbro</h2>
<h2 class="h2">Vad kostar en webbplats?</h2>
<h2 class="h2">Vanliga frågor</h2>
```

**VERIFIED FACT** · I det nya byggets huvudinnehåll har webbyråsidan 889 ord och sju H2. Sidan för SEO-artiklar har 872 ord och åtta H2. Ordräkningen utesluter sidhuvud, sidfot, navigering, skript och stilar. Kontrollera bygget med `npm run check`. På värden verifieras status med ett vanligt GET-anrop utan att följa omdirigeringen.

## Uppföljning efter publicering

**HYPOTHESIS** · När Google kan läsa tjänsternas innehåll på rätt adress kan fler relevanta sökningar ge ett besök eller en kvalificerad förfrågan.

**UNKNOWN** · Effekten på söktrafik och förfrågningar går att bedöma först efter publicering och ny genomsökning. Använd URL-inspektion för startsidan, AI-byrån och Fortnox-sidan. Skicka webbplatskartan och begär indexering av dessa tre adresser. Jämför de första 28 hela dagarna efter publicering med de föregående 28. Följ visningar, klick, CTR, position och inkomna förfrågningar per landningssida. Räkna med båda gamla artikeladresserna i jämförelseperiodens underlag.

Sätet i Linköping och företagets registrerade postadress framgår i sidfoten. Ett publikt kundnummer, en eventuell besöksadress och profillänkar för Google Företagsprofil och LinkedIn behöver bekräftas av ägaren. Vid arbete i Google Företagsprofil används företagets verkliga kundmottagning eller serviceområde.

När länken till omdömen finns kan ägaren välja fem kunder som själva har använt tjänsten. Ett kort meddelande att skicka personligen är ”Hej [namn]! Tack för samarbetet kring [uppdrag]. Om du vill får du gärna berätta på Google hur du upplevde arbetet med Aurora Media. Här kan du lämna ditt omdöme: [länk]. /Christoffer”.
