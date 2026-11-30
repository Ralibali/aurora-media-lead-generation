interface OfferExample {
  heading: string;
  paragraphs: string[];
  projects: string[];
}

// The linked case pages document project scope. These examples describe how to use
// that scope to choose a test, without attributing other services or results to a client.
export const offerExamples: Record<string, OfferExample> = {
  "app-release": {
    heading: "Vad ska ni prova i appen före inskick?",
    paragraphs: [
      "Välj en uppgift som en ny användare ska kunna slutföra på sin egen telefon. I en app med körorder kan det vara att föraren öppnar rätt uppdrag, fyller i underlaget och lämnar över det till transportledaren. I en dagbok kan det vara att registrera dagens första post och hitta den igen efter att appen stängts. Exemplen nedan visar två olika slags appar i vår portfölj och hur kort en första byggperiod kan vara.",
      "Inför en release följer vi uppgiften från en ny installation. Vi granskar vad som möter en användare som ännu saknar sparade uppgifter och vad som händer om personen nekar en valfri behörighet. Därefter går vi igenom samma uppgift med ett befintligt konto. Om en äldre installation stöds behöver uppgifterna gå att öppna även efter uppdateringen. Ni får veta vilken enhet, appversion och kontotyp som användes när vi hittade en avvikelse.",
      "Butikens granskare behöver kunna nå samma funktion som ni visar i beskrivningen. För en tjänst där någon annars måste bli inbjuden av sin arbetsgivare går vi igenom vilken tillgång granskaren behöver. Vi jämför skärmbilderna med den version som ska skickas in och kontrollerar att kontaktvägen i butiken leder rätt. Underlaget gör det lättare att besvara en konkret följdfråga om exempelvis inloggning, betalning eller skillnader mellan två roller. Efter inskick kan ni skilja på fel i appen och uppgifter som behöver förtydligas i butikens presentation.",
    ],
    projects: ["aurora-transport", "honsgarden"],
  },
  "merchant-rescue": {
    heading: "Hur kontrollerar ni att produkterna överlevt bytet?",
    paragraphs: [
      "Välj några produkter som tillsammans täcker de vanliga fallen i er butik. En enkel artikel med ett enda pris är en bra start. Lägg till en variant, en tillfälligt slutsåld vara och en artikel som har ett annat pris under en kampanj. Spara vad affärssystemet visar för varje artikel före bytet. Då har ni något att jämföra med även om webbplatsen eller sortimentet ändras medan arbetet pågår.",
      "Följ varje exempel från er egen källa till den produkt som mottagaren visar. Kontrollera artikelnummer, variant, pris, valuta och lagerstatus mot samma tidpunkt. En lyckad överföring betyder att en begäran har behandlats. Produktens faktiska uppgifter och eventuella anmärkningar behöver också läsas av. Om två system skickar samma sortiment ska det vara tydligt vilket system som har sista ordet när värden skiljer sig.",
      "En användbar överlämning visar även vägen tillbaka till en avvikelse. Utse någon som kan kontrollera originalet i butiken och någon som kan läsa rapporten för överföringen. Kom överens om hur en pausad produkt ska hanteras när den åter finns i lager. MinAndel i vår portfölj visar en annan typ av extern datakälla. Projektet ger ett konkret exempel på skillnaden mellan själva integrationen och den presentation som slutkunden ser.",
    ],
    projects: ["minandel", "updro"],
  },
  mailguard: {
    heading: "Vilka meddelanden skickas faktiskt från er domän?",
    paragraphs: [
      "Börja med att be avsändarna i verksamheten visa ett vanligt meddelande. Receptionen kanske skickar bokningsbekräftelser från ett system, ekonomi skickar underlag från ett annat och supporten svarar från ett tredje. Alla kan använda samma domän i avsändarfältet. Den som förvaltar domänen behöver veta vad varje meddelande gör för mottagaren innan ett system tas bort eller en policy ändras.",
      "Ta med en kopia av ett representativt meddelande från varje källa där kundens uppgifter är maskerade. Anteckna vem som kan skicka ett nytt prov och vem som kan ändra inställningarna hos leverantören. En katalog över tjänster som ni betalar för är en bra början, men en äldre webbplats eller ett bokningsformulär kan fortfarande skicka viktiga meddelanden. Efter en ändring går det då att kontrollera en riktig leverans från respektive källa.",
      "Vår bokningsverksamhet i Östergötland illustrerar varför bekräftelser och gästinformation är en del av kundresan. I projekten nedan framgår vad respektive lösning omfattade. För er egen domän använder vi era avsändare och era prov för att bestämma i vilken ordning arbetet bör göras.",
    ],
    projects: ["bergs-slussar-stayboost", "goglamping-sweden"],
  },
  tillganglighet: {
    heading: "Vilka uppgifter ska en besökare kunna slutföra?",
    paragraphs: [
      "En bokning är en bra avgränsning för en första granskning. Börja på behandlingssidan, välj en tid, kontrollera uppgifterna och följ bekräftelsen. Prova också att lämna ett obligatoriskt fält tomt. Går det att förstå vad som saknas, hitta tillbaka till rätt fält och fortsätta utan att förlora det som redan skrivits? På en sajt med inloggning kan motsvarande uppgift vara att återställa lösenordet och öppna sitt första ärende.",
      "I rapporten kopplar vi en observation till sidan, steget och det som hindrade användaren. Då kan utvecklaren upprepa uppgiften efter en rättning. Prioriteringen påverkas av hur ofta flödet används och om någon över huvud taget kan slutföra det. En omväg via telefon kan vara värdefull för den som föredrar att ringa, men den löser inte ett trasigt steg i en digital bokning.",
    ],
    projects: ["viriditas", "goglamping-sweden"],
  },
  "cookie-samtycke": {
    heading: "Hur ser besökarens val ut under en hel bokning?",
    paragraphs: [
      "För en bokningssajt räcker det sällan att öppna startsidan och titta på bannern. Gå även in på en sida med inbäddat innehåll, öppna bokningen och följ vägen till bekräftelsen. Skriv ned om något steg leder till en annan domän. Då går det att se vilka delar ni själva kan ändra och vilka frågor som behöver ställas till en bokningsleverantör.",
      "Vi kan prova samma besök först med ett avböjt val, sedan med ett accepterat val och till sist efter ett återkallat val. Varje genomgång använder en tydlig startpunkt. Rapporten knyter en observerad förfrågan till vad besökaren gjorde precis innan den skickades. Det ger ett underlag för den som ansvarar för taggarna, och för den som vill upprepa provet när en kampanj eller ett nytt formulär går live. I portföljen finns två konkreta bokningsflöden att jämföra med ert eget.",
    ],
    projects: ["viriditas", "goglamping-sweden"],
  },
  care: { heading: "Vilka sidor ska fungera efter en uppdatering?", paragraphs: ["Välj de sidor där ett avbrott märks först. För en bokningsverksamhet kan det vara en behandling, vägen till lediga tider och bekräftelsen. Här finns två genomförda bokningsprojekt som visar vilka moment en sådan kontroll behöver täcka."], projects: ["viriditas", "goglamping-sweden"] },
  "aurora-watch": { heading: "Exempel på kundresor att följa", paragraphs: ["Att startsidan svarar säger lite om besökaren kan nå rätt behandling eller logi. Plocka ut två eller tre läsbara steg där ett fel faktiskt hindrar besökaren. Projekten visar hur olika bokningsvägar kan vara även inom besöksnäringen."], projects: ["goglamping-sweden", "viriditas"] },
  "ai-synlighet": { heading: "Vilket svar ska gå att hitta i källan?", paragraphs: ["Välj en konkret fråga som en kund ställer när den jämför alternativ. Spåra svaret till sidan där det faktiskt står. Våra sökprojekt ger exempel på vilka underlag som finns att följa upp för en regional tjänst respektive ett mer specialiserat erbjudande."], projects: ["solcellsofferter", "yachting-sweden"] },
  "lokal-synlighet": { heading: "Lokal synlighet från sökning till bokning", paragraphs: ["För en besökare som söker en behandling eller en övernattning behöver ort, tjänst och nästa bokningssteg hänga ihop. Följ en sådan resa när ni väljer vad som ska mätas. Båda projekten nedan har en bokning som konkret slutpunkt."], projects: ["viriditas", "goglamping-sweden"] },
  "ai-personal": { heading: "När bör en människa ta över?", paragraphs: ["Använd två vanliga arbetsflöden som jämförelse. En gäst kan vilja ändra uppgifterna i en bokning. En transportledare kan behöva rätta en körorder innan den går vidare. I båda fallen behöver ni kunna peka ut vem som har rätt att fatta beslutet."], projects: ["bergs-slussar-stayboost", "aurora-transport"] },
  "aurora-ops": { heading: "Vilket moment är värt att automatisera först?", paragraphs: ["Följ ett underlag från registrering till den person som använder resultatet. I våra egna system kan det vara en digital incheckning eller ett underlag från en utförd körning. Börja där ni kan mäta nuvarande volym och räkna antalet manuella överlämningar."], projects: ["bergs-slussar-stayboost", "aurora-transport"] },
  "ai-receptionist": { heading: "Vilka samtal behöver gå till personalen?", paragraphs: ["Utgå från en fråga som ofta kommer före en bokning och en som kräver ett beslut om en befintlig bokning. Skriv ned rätt svar, vilken information besökaren behöver och när personalen ska ta över. Här finns två bokningsmiljöer som gör skillnaden konkret."], projects: ["viriditas", "bergs-slussar-stayboost"] },
};
