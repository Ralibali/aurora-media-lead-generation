# Lokal SEO: tjänst, prisunderlag och kontaktväg

Datum: 2026-12-10. Bas: `edc085c330fe9a3caac86ed761a3ac37a9814118`.
Uppdrag: genomför relevanta delar av [artikeln om lokal SEO](https://x.com/bloggersarvesh/status/2125587419986797049).
Status: förberett och lokalt verifierat. Publicering och faktisk mätleverans måste verifieras separat.

## VERIFIED FACT: problem i basversionen

De fem sidorna som använder `LocalLandingPage` öppnade kontaktformuläret utan tjänst eller källsida. Samma två exempel från glampingen användes på samtliga sidor, även SEO och apputveckling. Vissa lokala prisuppgifter motsade tjänstesidorna: Google Ads beskrev ett annat månadsarvode och apputveckling ett annat paketupplägg. Den lokala marknadsföringssidan angav dessutom ett lägre belopp för flera kanaler än för en kanal.

Befintlig GA4-kod mäter sidvisningar, inskickade formulär och nedladdningar efter statistik-samtycke. Kontakt via mejllänkar var inte synlig i denna mätning. Detta bevisar en mätlucka i koden, inte hur många kontakter som har gått förlorade.

## Genomförda ändringar

| Sida | Kontaktformulärets tjänst | Exempel och prisunderlag |
| --- | --- | --- |
| `/seo-byra-linkoping` | SEO | Solcellsofferter och glampingen; `/tjanster/seo` |
| `/digital-marknadsforing-linkoping` | Konsult | Solcellsofferter och Updro; SEO, Google Ads och Meta Ads har egna prislänkar |
| `/google-ads-linkoping` | Google Ads | Updro och StayBoost, med befintliga beskrivningar av förfrågningar och uppföljning; `/tjanster/google-ads` |
| `/apputveckling-linkoping` | Mobilapp (iOS/Android) | Hönsgården och Updro; `/tjanster/mobilapp` |
| `/ai-automation-linkoping` | AI-automation | StayBoost och Updro; `/ai-automation-foretag` och `/priser` |

Alla tre kontaktknappar på varje sida skickar samma tjänst och en läsbar källanteckning till befintligt formulär. Anteckningen visas för besökaren före inskick. Inga formulärfält, backendfunktioner eller databasstrukturer ändras.

Duplicerade lokala belopp är ersatta med beskrivningar och länkar till befintliga tjänsteprislistor. Samma korrigering finns i sidmetadata och FAQ-data. Erbjudandenas faktiska priser ändras inte. En formulering om en egen möteslokal ersätts av möte efter överenskommelse. En dubblerad relaterad länk går nu till den faktiska konsulttjänsten.

`local_contact_click` registrerar sida, tjänst och placering efter samtycke. `contact_click` registrerar endast metoden `email` eller `telephone`, utan länkadress, telefonnummer, ämne eller meddelande. Klick betyder kontaktintresse. Befintlig `lead_conversion` kräver fortfarande mottagningsbekräftelse från backend. Händelsen för kontaktklick ska inte räknas som en mottagen förfrågan eller genomfört samtal.

## Verifiering

- 17 tester passerade: alla fem lokala kontaktvägar, integritet för kontaktklick, befintlig GA4-transport och befintligt Watch-formulär.
- TypeScript-kontroll passerade.
- ESLint för ändrade kodfiler: 0 fel. En befintlig varning gäller Fast Refresh i `App.tsx`.
- Produktionsbygget passerade: 139 publika sidor förhandsrenderades. Byggets HTML-kontroll verifierade 112 kanoniska URL:er inklusive 35 tjänstesidor.
- De fem ändrade sidornas byggda HTML kontrollerades separat: en korrekt canonical per sida, indexerbart innehåll, länk till rätt prisunderlag, relevant arbetsprov och identisk FAQ i synlig text och JSON-LD. De motstridiga lokala beloppen saknas.
- Direkta HTTP-försök mot tre produktionssidor gav 403 i arbetsmiljön. De används därför inte som bevis för aktuell publicering.

## HYPOTHESIS och uppföljning

Tydligare prisunderlag och bibehållen tjänst kan ge mer relevanta förfrågningar och göra uppföljningen lättare. Jämför kvalificerade förfrågningar från samma fem sidor under 28 kompletta dagar före och efter verifierad publicering. Kontaktklick är en sekundär signal; markera vilka mottagna leads som faktiskt var relevanta. Inga ranking-, trafik- eller intäktsresultat har ännu mätts.

## UNKNOWN och avgränsning

Google Business Profile och GA4 var inte anslutna i den aktuella Windsor-sessionen enligt huvudagentens kontroll. Ingen profil, recension, kundkontakt eller annonsering ändras här. Inget publikt företagsnummer verifierades i källkoden och därför läggs inget påhittat telefonnummer till. Befintlig gatuadress är inte offentliggjord genom ändringen. Ingen ny ortssida eller ny bloggpost skapas.

Kanonisk domän, bolagsnamn och organisationsnummer styrks av `src/components/SEO.tsx`, `src/lib/seoHelpers.ts`, `company/company.yml` och `docs/seo/brand-facts.md`.

## Källor och principer

- [Google: doorway abuse](https://developers.google.com/search/docs/essentials/spam-policies#doorway-abuse): lokala sidor behöver hjälpa besökaren och ska inte bara vara mellanled för likartade sökningar.
- [Google: LocalBusiness-data](https://developers.google.com/search/docs/appearance/structured-data/local-business): korrekt och synligt sidinnehåll, rätt typ och validering. Befintliga organisations- och tjänsteuppgifter behålls; recensioner och okända adressuppgifter tillverkas inte.
- [Mätdokumentation](../analytics-ga4.md), [arbetsuppdrag](../../company/work-packets/WP-20261210-local-service-leads.yml).
