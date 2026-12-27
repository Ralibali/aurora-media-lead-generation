# Aurora Media: fakta för publika sidor och söksvar

Kontrollerat 2026-12-10. Basversion: `6c8b691d3a8378f1a544586b0616e7e7096adb01`.
Status nedan gäller källkoden och publikt beskrivet erbjudande. Senaste frontendpublicering och verkligt affärsutfall behöver kontrolleras separat.

## VERIFIED FACT: identitet och erbjudande

| Uppgift | Underlag |
| --- | --- |
| Aurora Media AB, organisationsnummer 559272-0220, Linköping. Kanonisk webbplats `https://auroramedia.se`. | [SEO-komponent](../../src/components/SEO.tsx), [företagsunderlag](../../company/company.yml), [lokala sidor](../../src/components/nordic/LocalLandingPage.tsx) |
| Företaget erbjuder AI, automation och skräddarsydda system, samt webb och digital marknadsföring. | [Företagsunderlag](../../company/company.yml) |
| Aurora Sprint och Aurora AI Ops börjar på 4 900 kr, Aurora MVP på 11 900 kr och Aurora Scale på 24 900 kr. | [Gemensam paketkatalog](../../src/data/offers.ts) |
| Paketpriser är riktpriser exkl. moms. Omfattning, fast slutpris och externa driftkostnader ska framgå av offerten. | [Prissidan](../../src/pages/Priser.tsx) |
| SEO-sidans Audit kostar från 2 490 kr, Audit + fix 6 900 kr och Lokal SEO från 4 900 kr. | [SEO-tjänsten](../../src/pages/tjanster/Seo.tsx) |
| Aurora Sight beskriver en manuellt utförd tjänst med egna verktyg: dokumenterade stickprov av AI-svar, källor och en åtgärdslista. Det är inte en självbetjäningsportal. | [AI-synlighet](../../src/pages/erbjudanden/AuroraSight.tsx) |
| Sight Audit anges till 7 900 kr, Monitor till 2 495 kr/mån och Program lämnas på offert; exkl. moms. | [AI-synlighet](../../src/pages/erbjudanden/AuroraSight.tsx) |

## VERIFIED FACT: ändringen

SEO-sidan och den lokala SEO-sidan saknade en tydlig väg till det befintliga AI-erbjudandet. De får en förklarande fråga och en vanlig internlänk till `/ai-synlighet`. Samma FAQ-underlag används för synlig text och strukturerade data.

AI-erbjudandet skiljer nu rättningar i egna källor från underlag till externa sidägare. Det lovar inte en viss tidsgräns för ändrade AI-svar. Dess länk till SEO-tjänsten visar samma startpris som målsidan. Inget paketpris ändras.

## HYPOTHESIS: vad detta kan förbättra

Den som redan söker SEO-hjälp kan lättare avgöra om den också behöver uppföljning av AI-svar. Tydliga avgränsningar kan ge mer relevanta förfrågningar. Det är en hypotes som behöver mätas, inte ett påstående om högre ranking eller nya kunder.

## UNKNOWN: nästa datapunkt

Läs Search Console i egendomen `https://auroramedia.se/`. Den är verifierad och har sajtkartan inskickad (kontrollerat 2026-12-27). Egendomen med `www` mäter bara en adress som skickar vidare och visar därför noll. Följ därefter kvalificerade förfrågningar från SEO-sidorna och AI-erbjudandet, med befintlig samtyckesstyrd mätning. Jämför 28 kompletta dagar med föregående period och anteckna publiceringsdatum. En tom rapport från fel egendom bevisar inte att trafiken är noll.

Använd [befintliga analyshjälpare](../../src/lib/analytics.ts) och [företagets arbetsflöde](../../company/workflows/revenue-growth.yml). Lägg inte privata leads, kunduppgifter eller trafikrapporter i detta dokument. Granska [PR 245](https://github.com/Ralibali/aurora-media-lead-generation/pull/245) och [PR 246](https://github.com/Ralibali/aurora-media-lead-generation/pull/246) före nya ändringar i de berörda kundcasen.
