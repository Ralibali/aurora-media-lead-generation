# Samma fungerande kundflöde i tre butiker

## Uppdrag och behörighet

Användaren bad att fixa de konkreta luckor som portföljgranskningen hittade. Detta arbete ändrar kod och förbereder separata PR:er. Ingen publicering, merge, riktig betalning, e-postleverans eller produktionsmigration ingår. Befintlig katalog, säljarinformation och produkttexter lämnas som de är.

## Verifierat problem

På butikgrenen cc26353a fanns ett gemensamt order- och kataloglager, men flera kritiska kontroller och mejlkön var begränsade till hons. Odlingsdagboken och AgilityManager kunde därför sakna order-, leverans- och ångermeddelanden samt motsvarande öppningskontroller. Deras klientheads d6a67a2 och 9f5f597 saknade även villkorsversion och /butik/angra. Hönsgården a66d984 hade kundkontraktet.

Aktuell bas vid färdigställandet är 5e1ce4f0. Dess nya inköpslista och stöd för utkast med pris men utan saldo är bevarade. Konflikterna är lösta på den egna grenen.

## Ändring

Samma handler används för alla tre kanaler med rätt avsändarnamn, domän, privata bilder, villkor, produktkontroller, miljöspärrar och missbruksbegränsning per kanal. Admin och lagerimport har samma stöd för alla kanaler. Import av grossistunderlag skapar enbart dolda utkast och bevarar redan ifyllda belopp, saldo och redigeringar.

En ny SQL-fil för Lovables migrationsflöde utökar framtida ordermejl till alla kanaler. Dess kapabilitetskontroll och BUTIK_CLIENT_READY_CHANNELS gör att en ofullständig driftsättning hålls stängd. Befintliga Drizzle-migrationer ändras inte. Separata klientgrenar kompletterar Odlingsdagboken och AgilityManager utan att ändra huvudfunktionerna i deras samtidiga PR:er.

## Klart när

- Tre kanaler klarar samma handlerprov, inklusive signerade betalningshändelser, dubbletter, fel, återförsök, returer och isolering mellan kanaler och betalningsmiljöer.
- SQL-prov visar atomisk order/mejlkö, bibehållna stängda kataloger och nekad publik åtkomst.
- Klienternas godkännande och sparbara ångerbevis fungerar i mobil och dator, även vid stängd katalog, med enbart simulerad transport.
- Typkontroll, bygge och relevanta regressionsprov är redovisade i PR:erna. Driftsättning och aktivering är fortsatt separata steg.

## Gräns för bevis

Lokala tester visar hur koden beter sig. De verifierar inte livekonfiguration, domänpublicering eller faktisk leverantörsleverans. Installationsordning och kvarstående driftssteg finns i commerce/README.md.
