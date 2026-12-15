# Inköpsunderlag i befintlig butikadmin

- company / objective: Aurora Media AB · minska manuell sammanställning inför inköp i de tre butikskanalerna.
- evidence: VERIFIED FACT · main c46b9e4624aec85dcbc5c3cd2bd48d971d5c1ba2 hade sökbar inköpslista, lagergränser och grossistlänkar, men saknade vald inköpsmängd, korg och sammanräkning av minimiorder. Källor: src/pages/admin/Butiker.tsx och supabase/functions/butik/handler.ts.
- authority / exact task: PREPARE · användaren bad att bygga direkt i kod. Endast tillfällig korg, beräkningsregler, granskning och CSV i befintlig admin. Inga leverantörsanrop, produkt- eller lagerändringar, databasmigrationer eller publicering från detta arbete.
- skill / version: site-revenue-experiment 1.0; avgränsad UI-struktur från godkänt Juice-underlag gen_gdTNUL1GVeW8R8Hf6bjmZ858.
- hypothesis: HYPOTHESIS · ett grupperat, kontrollerbart inköpsunderlag minskar tid och räknefel före en manuell beställning. UNKNOWN · tidsvinst före faktisk användning.
- measure: mät tid från valt sortiment till kontrollerat inköpsunderlag. Inga försäljnings- eller vinstpåståenden görs.
- definition of done: rätt butik, tydliga okända uppgifter, kolliförslag först efter kontroll, separata valutor och momsgrunder, minimiorder bara på jämförbart och fullständigt underlag, formelsäker CSV, gröna riktade prov och fungerande mobil-/datorflöde.
- artifact path: src/pages/admin/purchasingCart.ts, PurchaseCartPanel.tsx, Butiker.tsx och butiker.css; reglernas tester och commerce/check-admin.mjs.

VERIFIED FACT · Korgen finns bara i den inloggade sidans React-tillstånd. Den gör inga skrivande API-anrop och skickar inga meddelanden. Källpriser är daterade underlag, inte en leverantörsoffert. Prisenhet och minimiorderns momsgrund kräver uttrycklig kontroll; saknade uppgifter gissas inte. Ändrat underlag tar bort tidigare beräkningsgodkännanden.

Lokala tester använder endast fiktiva leverantörsposter. De visar kodens beräkning och UI-beteende, inte leverantörers pris, tillgänglighet eller faktisk produktionsdrift. Installation kräver ingen migration, ny tjänst eller ny dependency. GitHub- och driftsstegen hanteras separat av ansvarig huvudagent.

## Verifiering

- 47 riktade Vitest-fall för mängder, källkontroll, beräkning, gruppering, minimiorder och säker CSV går igenom.
- Vanlig typkontroll och CI-harnessens strikta typkontroll går igenom. Riktad lint har inga fel och samma befintliga varning för `serial.current` i Butiker som basversionen.
- Hela den befintliga adminregressionen, med tillagda inköpskorgfall, går igenom på 375 och 1440 pixlar. Den fristående provadmin byggs också. Två tidigare körningar nådde harnessens femsekundersgräns i olika steg. Den slutliga harnessen väntar uttryckligen på färdig filtolkning, tillåter 15 sekunder per browseråtgärd och sparar fel-DOM vid ett avbrott. Inga återförsök eller fasta väntetider döljer testfel.
- Fullt `npm run build` går igenom: 139 publika sidor och felsidan förrenderade; statisk HTML verifierad för 112 kanoniska URL:er, inklusive 35 tjänstesidor. Bygget använder en lokal testadress som backend. Denna lokala dist ska inte publiceras; ordinarie leverans bygger koden med rätt miljö.
- Huvudagenten och en separat agent har granskat produktionsfilerna utan blockerande fynd.
