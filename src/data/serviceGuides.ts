// The examples refer to published portfolio work. They describe what was built or measured.
export const serviceCases = {
  booking: {
    name: "GoGlamping Sweden", path: "/arbete/goglamping-sweden",
    text: "För vår egen glamping i Ljungsbro byggde vi en bokningssajt där gästen kan gå från en bild av boendet till lediga datum. Den första versionen tog en vecka enligt projektredovisningen. Besökaren behöver kunna se vad som ingår, var anläggningen ligger och hur bokningen går till även på en liten skärm.",
  },
  stayboost: {
    name: "Bergs Slussar Glamping", path: "/arbete/bergs-slussar-stayboost",
    text: "På vår egen anläggning vid Göta kanal hade 138 digitala incheckningar registrerats för 156 bokningar vid avstämningen den 3 september 2026. De betalda tillvalen uppgick till 13 904 kronor. Mätningen gäller gästernas användning av Stayboost och ger ett konkret exempel på vad en verksamhet kan följa efter själva bokningen.",
  },
  updro: {
    name: "Updro", path: "/arbete/updro",
    text: "I vår egen marknadsplats Updro beskriver beställaren ett uppdrag och en byrå kan sedan bedöma förfrågan. Första versionen tog två veckor enligt vår projektredovisning. Här går det att följa stegen från en tjänstekategori till en inskickad brief. Den sista händelsen ger mottagaren ett tydligare underlag än antalet besök på kategorisidan.",
  },
  hons: {
    name: "Hönsgården", path: "/arbete/honsgarden",
    text: "Den första versionen av vår app Hönsgården tog en vecka enligt projektredovisningen. Appen låter en hönsägare arbeta med flocken och registrera sådant som händer i hönsgården. Ett återkommande moment på telefonen ställer andra krav på knappar, kvittenser och läsbarhet än en sida som någon besöker en gång inför ett köp.",
  },
  solar: {
    name: "Solcellsofferter", path: "/arbete/solcellsofferter",
    text: "För Solcellsofferter har vi arbetat med regionala sökord, sidinnehåll och teknisk SEO. En fråga om pris på en installation hör till en annan del av köpresan än en fråga om att jämföra offerter. I projektbeskrivningen finns de arbetsmoment som ingick. Besökaren kan se vilket uppdrag vi faktiskt utförde.",
  },
} as const;

interface GuideNotes {
  heading: string;
  paragraphs: string[];
  review: string;
  checks: string[];
  pricing: string;
  examples: (keyof typeof serviceCases)[];
}

export const serviceGuides = {
  content: {
    heading: "Från kundens fråga till en artikel som hjälper",
    paragraphs: [
      "En bra brief börjar med en fråga som någon redan har ställt till er. Det kan vara vad som skiljer två behandlingar åt, vilken information som krävs för att få en offert eller hur en bokning fungerar när en familj har hund med sig. Skicka gärna tre sådana frågor och berätta vilken av dem ni får oftast. Då kan vi välja en vinkel där ni har egen erfarenhet att bidra med.",
      "Vi ser först efter om svaret redan finns någonstans på sajten. En befintlig tjänstesida kan behöva ett stycke med ett tydligare svar eller en bild som visar ett moment. Om ämnet förtjänar en egen artikel bestämmer vi vilken sida läsaren ska kunna gå vidare till. Det kan vara en prislista, en bokning eller en guide som går igenom nästa del av beslutet.",
      "I utkastet skiljer vi mellan det ni själva erbjuder och sådant som behöver stöd i en annan källa. Era priser, leveranstider och villkor går tillbaka till er för kontroll. En person som arbetar med tjänsten får gärna läsa texten högt och markera uttryck som kunder aldrig skulle använda. Det ger en mer trovärdig röst än att börja med en lista över ord som måste förekomma ett visst antal gånger.",
      "Vid publiceringen får varje artikel en titel, en läsbar adress och länkar till relevanta delar av er webbplats. Efter en tid kan ni läsa vilka frågor som faktiskt ger visningar och om besökare fortsätter till tjänsten. Om en fråga gång på gång dyker upp i kundtjänsten kan vi använda den för nästa uppdatering av samma artikel.",
      "Om ämnet är vad en tjänst kostar vill läsaren ofta se ett helt exempel. Be den som tar fram offerter beskriva vad som ingår i ett vanligt uppdrag, vad som kan tillkomma och vilken uppgift som behövs för att bedöma skillnaden. Underlaget kan anonymiseras. Vi kan då skriva om en situation som liknar kundens egen och visa när priset går att räkna ut direkt och när kunden behöver be om en offert. Samma arbetssätt fungerar för guider. Om artikeln beskriver hur en bokning görs provar vi stegen i ordning och ser till att knappar och fält heter samma sak i texten och på bokningssidan.",
    ],
    review: "Så granskar ni en text före publicering",
    checks: ["Låt en kollega som brukar få frågan läsa inledningen. Kan personen hitta själva svaret i första stycket?", "Kontrollera mått, priser och produktnamn mot ert eget material. Markera gärna när en uppgift förändras under året.", "Öppna alla länkar på en telefon och kontrollera att det går att nå rätt produkt, kontaktperson eller bokning direkt från texten."],
    pricing: "En SEO-artikel kostar från 995 kronor. Längd, antal intervjuer, behov av sakkunnig granskning och publicering i ert system bestäms i beställningen. Behöver ni flera texter om samma tjänst kan vi börja med en artikel och låta den styra nivån på resten.",
    examples: ["solar", "booking"],
  },
  hemsidor: {
    heading: "Planera webbplatsen utifrån vad kunden behöver göra",
    paragraphs: [
      "Börja med den vanligaste frågan till den som svarar i telefon. Om kunden vill veta om ni arbetar i ett visst område ska det gå att se innan ett formulär behöver fyllas i. Om kunden försöker förstå vad ett uppdrag kostar kan ett verkligt exempel vara mer användbart än en lång lista över tjänster. Vi går igenom vad ni redan har och bestämmer vad första sidan behöver hjälpa kunden med.",
      "En webbplats som ersätter en gammal behöver ta vara på fungerande adresser. Vi kontrollerar vilka sidor som får besök, vilka externa länkar ni vill behålla och vad som händer med en gammal länk efter flytten. Det gäller även länkar i mejlsignaturer och tryckt material. Ändringar av webb och domän planeras så att personer som arbetar med företagets mejl vet när själva bytet sker.",
      "På en testadress kan ni läsa riktiga tjänstetexter, prova kontaktformuläret och se hur egna bilder fungerar i olika storlekar. Vi visar gärna den första versionen för någon som normalt tar emot era förfrågningar. Den personen upptäcker ofta direkt om formuläret ber om fel uppgift eller om en besökare borde kunna välja mellan bokning och offert redan på startsidan.",
      "Vid överlämningen går vi igenom hur ni ändrar pris, byter en bild och lägger till en tjänst. Vi visar var en förfrågan landar och vem som får meddelandet om en leverans misslyckas. Ni får veta vad ni kan göra själva och vilka förändringar som behöver utveckling. Det är särskilt viktigt om flera personer ska sköta sajten efter lanseringen.",
      "Ett bra prov för en ny struktur är att ge någon en konkret uppgift. Be personen hitta priset för en viss tjänst från startsidan, sedan hitta ett projekt där ni gjort något liknande och till sist visa hur en förfrågan skulle skickas. Observera när personen går tillbaka, söker i menyn eller behöver fråga vad ett ord betyder. Sådana iakttagelser går att göra tidigt och leder ofta till ett tydligare namn på en meny eller ett kortare formulär. Vid nästa prov ska samma uppgift gå att lösa med den nya versionen.",
    ],
    review: "Tre kontroller att göra innan domänen kopplas om",
    checks: ["Öppna en äldre länk från ett mejl och se att den leder till rätt ny sida.", "Skicka en testförfrågan från mobilen. Kontrollera både besökarens kvittens och det mottagaren faktiskt får.", "Låt den som ska redigera göra en liten ändring och förhandsgranska den innan den går ut till besökarna."],
    pricing: "Vi prissätter sidor, sidmallar, innehåll och integrationer efter den genomgång ni godkänt. En första avgränsad prototyp börjar på 4 900 kronor exklusive moms. Offerten anger vilka delar som kan lanseras för den budget ni har och vilka löpande kostnader som tillkommer.",
    examples: ["booking", "updro"],
  },
  ehandel: {
    heading: "Följ en beställning hela vägen till leverans",
    paragraphs: [
      "Välj en produkt som ofta köps och en som brukar leda till frågor. Den första visar hur lätt det är att lägga en vara i korgen och betala. Den andra avslöjar om butiken behöver visa mer om varianter, mått, leveranstid eller tillbehör före köp. Har ni redan en butik tittar vi på just de produktsidorna och hur de fungerar på en telefon.",
      "Ett ordernummer är den röda tråden mellan butik, lager, betalning och ekonomi. Vi bestämmer när ett köp ska räknas som slutfört och vad som händer om kunden lämnar kassan mitt i betalningen. Den som packar en beställning och den som svarar på en fråga om återbetalning måste kunna hitta samma order. Vi provar även hur en kund kan köpa igen efter ett avbrutet försök.",
      "Innan vi kopplar på ett affärssystem tar vi ett exempel med frakt och rabatt och jämför vad kunden betalar med underlaget som ekonomiavdelningen får. Till det lägger vi en retur. Skillnaden mellan ett ordervärde och det som betalas ut ska gå att förstå. För en butik med några få order kan en fil vara tillräcklig, medan ett större löpande flöde kan behöva en integration.",
      "Vi går också igenom det som händer efter köpet. Ett bekräftelsemejl ska ge kunden rätt förväntan på leveransen och en tydlig väg att ställa frågor. Om lagersaldot inte stämmer behöver personalen veta hur just den ordern hanteras. En kort provperiod med ett begränsat sortiment kan göra det lättare att upptäcka sådant innan hela katalogen flyttas.",
      "Har ni produkter som säljs i flera varianter går vi igenom en verklig beställning där kunden byter storlek eller färg. Varianten behöver vara begriplig redan i varukorgen och följa med på orderraden som personalen använder. Om det rör sig om en tjänst kan motsvarigheten vara ett datum eller ett tillval. Vi testar också vad kunden ser när den önskade varianten tar slut mellan produktsidan och betalningen. Den detaljen hör lika mycket till köpupplevelsen som bilderna gör, och den avgör vilken information kundservice behöver ha till hands när kunden hör av sig.",
    ],
    review: "Beställningar att prova innan ni öppnar",
    checks: ["Gör ett köp med frakt och rabatt och följ beloppen fram till avstämningen.", "Avbryt en betalning och kontrollera att lagret och orderlistan fortfarande visar rätt.", "Prova en återbetalning och se vilken information kunden, kundservice och ekonomi får om samma händelse."],
    pricing: "Priset beror på antal produkter och varianter, om en befintlig katalog behöver flyttas och vilka system som ska kopplas till butiken. Ni får utvecklingskostnaden i offerten. Plattformens abonnemang, betalavgifter och eventuella driftkostnader går vi igenom var för sig inför beslutet.",
    examples: ["stayboost", "booking"],
  },
  mobilapp: {
    heading: "Välj ett arbetsmoment som vinner på att finnas i mobilen",
    paragraphs: [
      "En app blir lättare att avgränsa om ni börjar med var användaren befinner sig. En person som står ute med handskar och registrerar en händelse har andra behov än en administratör vid ett skrivbord. Beskriv vad användaren håller i, vad som kan avbryta arbetet och vad som måste sparas innan hon eller han går vidare. Därifrån avgör vi vilka skärmar en första version behöver.",
      "För en uppgift som sker sällan kan en mobilanpassad webbsida vara tillräcklig. Behöver personen kamera, aviseringar eller snabb åtkomst varje dag kan en installerad app passa bättre. Vi går igenom vad som krävs för iPhone, Android och era testtelefoner. Om arbetet ska fungera med begränsad täckning behöver vi också bestämma vilka uppgifter som får sparas lokalt och hur de synkas.",
      "En första prototyp visar hur ett moment hänger ihop från start till kvittens. I en senare testversion kan vi lägga till verklig inloggning, lagring och behörigheter. Två användare kan behöva se olika delar av samma ärende. Vi testar det med två skilda testkonton och kontrollerar även hur appen beter sig efter utloggning, när någon byter telefon eller när en begäran måste skickas om.",
      "Inför en publicering behöver ni kunna svara på vad appen gör, vad som kräver ett konto och vilka externa tjänster den använder. Vi kommer överens om vem som äger utvecklarkontona och vem som kan skicka nästa version för granskning. På så sätt kan en framtida rättning eller liten uppdatering gå genom samma ordnade flöde som första utgåvan.",
      "Ett bra sätt att bestämma vad som hör till den första versionen är att ta en enda händelse genom hela arbetsdagen. En person registrerar något på morgonen, en annan läser uppgiften efter lunch och en ansvarig vill rätta ett misstag på eftermiddagen. Vi skriver ner vad var och en behöver kunna se och ändra. Det visar om ni behöver flera roller redan nu eller kan börja med en enklare lösning. Samma tre exempel får följa med till testningen och överlämningen, så att den som tar över appen vet varför varje steg finns.",
    ],
    review: "Testa med de personer som ska använda appen",
    checks: ["Be någon genomföra kärnuppgiften på sin egen telefon utan muntliga instruktioner.", "Avbryt mitt i uppgiften och öppna appen igen. Kontrollera om det är tydligt vad som hann sparas.", "Gå igenom en faktisk uppdatering med ett testkonto som redan har data från föregående version."],
    pricing: "Prototyp, lanseringsbar första version och fortsatt utveckling kan beställas var för sig. En prototyp börjar på 4 900 kronor och MVP-paketet på 11 900 kronor exklusive moms. Behov av offlinearbete, betalning, enhetsspecifika funktioner och butiksgranskning påverkar den slutliga offerten.",
    examples: ["hons", "updro"],
  },
  seo: {
    heading: "Hitta var en möjlig kund tappar bort er i söket",
    paragraphs: [
      "Vi börjar med att para ihop en sökfråga med den sida som Google faktiskt visar. Om en sökning om pris leder till en allmän startsida behöver besökaren leta en gång till. Ibland finns redan ett tillräckligt svar men på fel adress eller långt ner under en otydlig rubrik. Vi läser sidan både på en telefon och som HTML och följer länkarna vidare till kontakt eller bokning.",
      "För en sajt med historik delar vi upp frågorna efter vad kunden försöker göra. Den som letar efter ert bolag, den som vill jämföra leverantörer och den som har bestämt sig för en tjänst ska inte behöva landa på samma sida. Före ändringen sparar vi utgångsläget för rätt adress. Då går det att jämföra samma fråga och sida när det finns tillräckligt med nya visningar.",
      "Tekniska hinder får konkreta exempel. Om två adresser visar samma artikel beslutar vi vilken som ska fortsätta leva. Om Google hittar en borttagen produkt via en gammal länk kontrollerar vi vad servern faktiskt svarar. När en tjänstesida bara visar ett kort intro innan webbläsaren har kört skript behöver vi testa själva leveransformen, inte enbart skriva om texten.",
      "Ni får en prioriterad lista där varje åtgärd har en adress och ett sätt att kontrollera resultatet. En rubrik kan granskas samma dag som den ändrats. För klick och relevanta förfrågningar behöver vi vänta på nytt underlag. Säsong, nya kampanjer och en ändrad tjänst kan påverka jämförelsen, så vi antecknar vad som hände under perioden.",
    ],
    review: "Det ni kan kontrollera själva efter en ändring",
    checks: ["Öppna tjänstesidan och hitta svaret på den sökfråga ni prioriterade.", "Följ en äldre länk och se om besökaren hamnar på rätt innehåll direkt.", "Jämför samma fråga, landningssida och tidsperiod när ni följer upp visningar, klick och kvalificerade förfrågningar."],
    pricing: "Den publicerade prislistan nedan visar vilka nivåer vi erbjuder. Om flera språk, domäner eller en webbplatsflytt ingår avgränsar vi det i offerten. Ni får veta hur mycket arbete som läggs på analys, genomförande och uppföljning innan vi börjar med den första sidan.",
    examples: ["solar", "booking"],
  },
  googleAds: {
    heading: "Välj sökningar som kan leda till rätt uppdrag",
    paragraphs: [
      "Börja med ett exempel på en bra förfrågan och ett exempel på en ni brukar tacka nej till. Två sökningar kan innehålla samma tjänstenamn och ändå komma från personer med helt olika behov. Vi använder era exempel för att avgöra vilka frågor, områden och tjänster annonsen ska omfatta. Då går det också att ge rimliga svar om pris eller leveransområde redan på landningssidan.",
      "Vi går igenom vad som händer när någon klickar. Den som söker efter en bestämd tjänst ska komma till en sida där erbjudandet går att känna igen. Om besökaren måste ringa under arbetstid behöver det vara tydligt. Har ni ett formulär vill vi veta vilka uppgifter säljaren verkligen använder. Varje fält som bara samlas in av gammal vana gör steget tyngre för kunden.",
      "Inför start stämmer vi av vad som räknas som en konvertering. Ett klick på skicka och en mottagen förfrågan kan vara olika saker om något går fel. Vi provar med en testförfrågan och kontrollerar att samma händelse inte räknas flera gånger. Om ni säljer efter ett samtal behöver någon också kunna markera om förfrågan blev ett relevant möte eller en affär.",
      "När kampanjen har samlat data läser vi söktermerna och jämför dem med de förfrågningar ni fått. En term som ger många billiga klick kan ändå vara fel för verksamheten. Det kan också finnas en smal tjänst med få sökningar där varje kontakt är värdefull. Ni bestämmer vilka affärer som är intressanta och hur mycket ni vill kunna lägga på att vinna en sådan.",
      "För ett lokalt företag kan vi dela upp de första veckornas förfrågningar efter vilken tjänst som efterfrågas och var uppdraget ska utföras. Om ni exempelvis vill ta fler serviceuppdrag men får frågor om reservdelar behöver vi kunna se det i underlaget. Skriv därför gärna ett kort omdöme om kontakten när den kommer in. Det räcker ofta att ange rätt tjänst, fel tjänst eller utanför området. Nästa gång vi går igenom annonserna kan vi se om problemet ligger i sökordet, i formuleringen av annonsen eller på själva sidan. En sådan genomgång kan leda till att vi avgränsar kampanjen, ändrar en rubrik eller flyttar budgeten inom den summa ni redan godkänt.",
    ],
    review: "Underlag som gör en första kampanj lättare att bedöma",
    checks: ["Skriv ner tjänster och orter där ni faktiskt kan ta nya uppdrag just nu.", "Välj en person som kan läsa de första inkomna förfrågningarna och bedöma kvaliteten.", "Bestäm en budget för annonser och en separat kostnad för arbetet med kampanjen. Båda ska synas i uppföljningen."],
    pricing: "Uppsättning börjar på 3 900 kronor. Löpande optimering anges till 2 490 kronor per månad i erbjudandet. Mediabudgeten betalas separat och ni godkänner beloppet före start. Om landningssidan eller mätningen behöver byggas om framgår det av offerten.",
    examples: ["updro", "stayboost"],
  },
  metaAds: {
    heading: "Utgå från vad mottagaren behöver se före ett köp",
    paragraphs: [
      "I ett flöde på Facebook eller Instagram behöver mottagaren först förstå vad bilden eller filmen visar. För ett besöksmål kan en bild av själva boendet och en tydlig uppgift om platsen räcka längre än en annons fylld med text. För en företagstjänst kan ett kort exempel på arbetsmomentet göra erbjudandet begripligt. Vi väljer innehåll utifrån vilken fråga mottagaren sannolikt har just då.",
      "Vi bestämmer vilket första steg ni vill att mottagaren tar. Att boka ett datum, skicka en offertförfrågan och upptäcka ett nytt varumärke kräver olika budskap. Beskriv gärna även vad ni inte kan leverera. Ett fullbokat datum eller ett erbjudande som bara gäller i en viss region ska gå att förstå innan besökaren lägger tid på att fylla i sina uppgifter.",
      "Nästa steg är att jämföra placeringarna. En bild som fungerar i ett kvadratiskt inlägg kan tappa både produkt och text när den beskärs för en stående skärm. Vi kontrollerar att budskapet fungerar med ljudet avstängt och att kunden kan känna igen erbjudandet på sidan som öppnas. Samma pris, bild och villkor behöver gå att hitta även där.",
      "När ni provar olika annonser ändrar vi helst en tydlig sak åt gången. Två bilder med samma erbjudande kan berätta mer om motivet än en jämförelse där även målgrupp, budget och landningssida byts. Vi följer vad som händer efter klicket och väger in kvaliteten på de kontakter eller beställningar som faktiskt kommer in.",
      "Ett konkret test kan utgå från två frågor om samma erbjudande. Den ena annonsen visar miljön och svarar på hur det känns att vara på plats. Den andra visar en faktisk detalj och svarar på vad som ingår i köpet. Båda leder till samma sida och visas under överenskomna villkor. Skriv upp vilket datum testet börjar, vilka bilder som används och vad ni själva betraktar som en bra kontakt. Om flera hör av sig och frågar om en detalj som borde ha varit tydlig kan vi ändra annonsen eller komplettera landningssidan. Det är även värt att anteckna när en relevant produkt är slut eller när tiderna är fullbokade. Då kan ni förstå varför en annons fått intresse under en vecka men få slutförda köp.",
    ],
    review: "Förbered innehållet och följ ett test hela vägen",
    checks: ["Ta fram bilder eller korta filmer som ni har rätt att använda i betald annonsering.", "Läs annonsen och landningssidan bredvid varandra. Kontrollera datum, pris, tillgänglighet och vem erbjudandet vänder sig till.", "Genomför ett provköp eller en testförfrågan och kontrollera att en lyckad händelse registreras en gång efter relevant samtycke."],
    pricing: "Uppsättning för Facebook och Instagram börjar på 3 900 kronor. Mediakostnad, nytt bildmaterial och löpande arbete beställer ni separat. I offerten framgår om ni redan har tillräckligt med material för första testet eller om en fotografering eller ny landningssida behövs.",
    examples: ["booking", "stayboost"],
  },
  grafiskProfil: {
    heading: "Ta fram en profil som fungerar i era vanligaste format",
    paragraphs: [
      "Ta med tre exempel på var varumärket syns under en vanlig arbetsvecka. Det kan vara en offert, en arbetsbil och en ikon på mobilskärmen. De exemplen berättar mer om behovet än ett önskemål om en viss färg. En logotyp som ska broderas eller visas i mycket litet format behöver kunna förenklas. En offertmall måste dessutom vara lätt att redigera för den som använder den.",
      "Vi går igenom vad kunderna redan känner igen. Har företaget länge använt en särskild symbol eller färg kan det finnas goda skäl att behålla den. För ett nytt företag kan arbetet i stället börja med målgruppen och de första platser där ni faktiskt kommer att synas. Det gör det lättare att lägga tid på rätt tillämpningar och välja bort format som ingen behöver än.",
      "Färger och typografi provas på ett ljust och ett mörkt underlag, i små etiketter och i längre text. En kombination som fungerar i ett stort bildspel kan vara svårläst på en knapp eller ett kvitto. Vi visar därför förslagen i verkliga dokument och skärmbilder. Ni kan bedöma hur namnet läses, vad som uppfattas först och om två olika avsändare känns som samma företag.",
      "Vid leveransen får ni veta vilken fil som hör hemma i vilket sammanhang. En vektorfil gör det möjligt för ett tryckeri att skala upp märket. En färdig bild med rätt mått är lättare för en kollega som ska lägga upp ett nytt inlägg. Vi går igenom mapp och mallar tillsammans så att ni kan beställa en skylt eller skapa en offert utan att behöva fråga efter originalet igen.",
      "Som arbetsprov kan vi lägga in samma logotyp på en offert för ett stort uppdrag och i avsändarbilden för ett kort mejl. I det första fallet ska märket samspela med kontaktuppgifter, siffror och längre text. I det andra behöver namnet gå att uppfatta i mycket liten storlek. När ni ser båda samtidigt blir det tydligare om det behövs en förenklad symbol, en kortare uppställning eller bara mer fri yta kring logotypen. Det går sedan att beskriva i ett par konkreta exempel i profilguiden. En leverantör som gör nästa trycksak får då något att jämföra med. Ni slipper förklara samma beslut varje gång någon ny ska använda företagets material, och det blir lättare att behålla ett igenkännbart uttryck även när formatet ändras.",
    ],
    review: "Prova den färdiga profilen i er vardag",
    checks: ["Skriv ut en offert i gråskala och se att namn och rubriker fortfarande går att urskilja.", "Öppna logotypen i det minsta format där ni brukar använda den.", "Låt en kollega skapa ett dokument från en mall och kontrollera att färg, typsnitt och kontaktuppgifter följer med."],
    pricing: "En grafisk profil med logotyp, färger och typografi börjar på 5 900 kronor. Antalet mallar, alternativa utföranden och behov av tryckanpassning bestäms i offerten. Vi går också igenom vilka typsnitt som kan användas där ni arbetar och om en extern licens behövs.",
    examples: ["booking", "hons"],
  },
  fotografering: {
    heading: "Bestäm var bilderna ska användas innan vi fotograferar",
    paragraphs: [
      "En besökare vill ofta förstå något som är svårt att avgöra i text. Hur nära ligger boendet vattnet, hur ser behandlingsrummet ut och hur stor är produkten i handen? Vi gör en bildlista utifrån de frågorna. Ni kan gärna skicka länkar till de sidor där bilderna ska användas. Då kan vi se vilka motiv som behöver mycket luft och vilka detaljer som måste vara tydliga även när bilden beskärs.",
      "Inför en fotografering på plats bestämmer vi när miljön används på det sätt ni vill visa. En tom lokal och samma lokal i arbete ger olika information. Vi går igenom vilka personer och föremål som får synas, vem som öppnar lokalen och vad som behöver vara förberett när vi kommer. För bilder utomhus bestämmer vi hur ni vill göra om vädret förändras.",
      "På plats följer vi en prioriterad ordning. Först tar vi motiven som behövs för att ni ska kunna öppna sidan eller publicera kampanjen. Därefter kan vi prova andra vinklar och detaljer. Ett motiv som ska fungera på startsidan och i en stående annons kan behöva fotograferas två gånger. Då behåller båda formaten det som är viktigt, utan att ett ansikte eller en produkt hamnar utanför bild.",
      "Vid leveransen skiljer vi på filer för webb och högre upplösning. Ni får veta vilka bilder som hör ihop och var de passar bäst. När de läggs in på webbplatsen ser vi på sammanhanget för att välja alternativtext. Ett motiv som förklarar ett rum behöver en annan beskrivning än en rent dekorativ bakgrund. En genomarbetad bildlista blir också ett bra underlag när ni behöver komplettera nästa säsong.",
      "Om det är en lokal som gästen ska hitta till kan vi planera en liten följd av bilder. Den första visar hur huset ser ut från det håll gästen normalt kommer, den andra var ingången ligger och den tredje vad som möter besökaren innanför dörren. På en produktsida kan motsvarande följd visa helheten, en detalj och hur produkten används. Beskriv redan i briefen vad varje bild ska förklara. Då kan vi efter fotograferingen lägga motiven bredvid varandra och se om något steg saknas. Det underlättar också urvalet när ni har mindre plats i en annons än på webbplatsen. Den som väljer bild kan ta bort ett motiv som upprepar samma information och behålla just det som hjälper kunden att fatta sitt beslut.",
    ],
    review: "Det här är bra att ha klart inför fotodagen",
    checks: ["Välj de tre viktigaste motiven och berätta vad kunden ska kunna bedöma av vart och ett.", "Markera vilka bilder som behöver finnas i både stående och liggande format.", "Utse en kontaktperson på plats som kan svara på vad som ska synas och godkänna eventuella förändringar i bildlistan."],
    pricing: "En halvdag kostar 4 900 kronor och en heldag 7 900 kronor enligt erbjudandet. I beställningen anger vi plats, motiv, antal leveranser och användningsområden. Resor, extra bildbehandling och kompletterande fotografering kan då bedömas innan ni bestämmer er.",
    examples: ["booking", "stayboost"],
  },
} satisfies Record<string, GuideNotes>;
