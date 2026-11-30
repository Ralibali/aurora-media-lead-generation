import { Link } from "react-router-dom";
import ServiceGuide from "@/components/ServiceGuide";

export default function WebbyraLinkoping() {
  return <ServiceGuide path="/webbyra-linkoping" title="Webbyrå i Linköping"
    description="Aurora Media AB bygger hemsidor, bokningsflöden och webbplattformar i Linköping. Se två lokala exempel, vad en första version kostar och hur ett projekt går till."
    intro="Vilken uppgift ska besökaren kunna lösa på er webbplats? Vi bygger hemsidor, bokningsflöden och digitala tjänster för företag i Linköping och Östergötland. Ett första samtal utgår från hur era kunder hittar er och vad som händer efter ett besök."
    sections={[
      { title: "Hemsidor för företag som tar emot förfrågningar", body: <>
        <p>En blivande kund som söker efter en tjänst vill ofta veta tre saker innan hon hör av sig. Hjälper ni företag som hennes, kan hon se ett liknande uppdrag och vad behöver hon skicka för att få ett pris? Vi utgår från de frågor ni redan svarar på i telefon. De ger underlag till sidornas rubriker, exempel, prisinformation och formulär. Besökaren ska kunna gå direkt från en relevant tjänst till rätt kontaktperson.</p>
        <p>Om ni bygger om en befintlig webbplats går vi igenom vilka adresser som får besök, vilka formulär ni använder och vilka sidor andra har länkat till. En sida som redan hjälper kunder kan behöva en tydligare kontaktväg och ändå behålla sin adress. Vid ett plattformsbyte tar vi med den kartläggningen fram till lanseringen. <Link to="/tjanster/hemsidor">Läs om hemsidor och webbplattformar.</Link></p>
      </> },
      { title: "Bokning, e-handel och interna system", body: <>
        <p>För ett företag som säljer tider eller övernattningar fortsätter kundresan när bokningen är klar. Kunden behöver en bekräftelse, rätt uppgifter inför besöket och en enkel väg att ändra sina val. Vi börjar med att följa en bokning genom de system ni använder. Då ser vi var kunden behöver vägledning och var personalen måste föra över uppgifter för hand.</p>
        <p>Om webbplatsen ska ta emot betalningar kommer vi överens om vad som händer vid en avbruten beställning, en retur eller en ändrad order. För ett internt verktyg börjar vi med en medarbetares arbetsdag. Det kan vara den som fördelar jobb, följer upp en offert eller stämmer av fakturaunderlag. Vi bygger en första version runt den uppgiften. <Link to="/fortnox-integration">Så arbetar vi med Fortnox och fakturaunderlag.</Link></p>
      </> },
      { title: "Sökbarhet och innehåll", body: <>
        <p>Varje viktig tjänst får en egen adress och ett tydligt svar på vad ni erbjuder. Vi granskar rubriker, länkar, bildstorlekar och hur sidan fungerar på mobil. Inför lanseringen läser vi även den HTML som en besökare får innan webbläsaren startar JavaScript. Där ska det gå att hitta tjänsten, dess prisuppgifter, referenser och vägen vidare.</p>
        <p>Vi kommer överens om vad som räknas som en relevant förfrågan. Om tjänsten bara finns inom ett visst område behöver det synas före formuläret. Har ni flera erbjudanden ska det gå att se vilket kunden frågar om. Den skillnaden gör det lättare att bedöma en förändring när sökdata och inkomna förfrågningar börjar ge underlag. <Link to="/tjanster/seo">Se vad som ingår i arbetet med SEO.</Link></p>
      </> },
      { title: "Två projekt vid Bergs slussar i Ljungsbro", body: <>
        <h3>GoGlamping Sweden – från bild till bokning</h3>
        <p>För vår egen glamping vid Göta kanal byggde vi en bokningssajt där gästen kan se boendet och gå vidare till en ledig vistelse. Den första versionen tog en vecka att bygga enligt projektredovisningen. Uppgiften här var att få bilder, boendebeskrivningar och bokningssystem att hänga ihop på mobil. <Link to="/arbete/goglamping-sweden">Se bokningssajten och hur vi byggde den.</Link></p>
        <h3>Stayboost – arbetet efter bokningen</h3>
        <p>På samma anläggning använder vi Stayboost för gästinformation, tillval och digital incheckning. Vid avstämningen den 3 september 2026 hade verksamheten registrerat 156 bokningar och 138 digitala incheckningar. De betalda tillvalen uppgick till 13 904 kronor. Siffrorna beskriver användningen på vår egen anläggning. <Link to="/arbete/bergs-slussar-stayboost">Läs caset med datum och mätunderlag.</Link></p>
      </> },
      { title: "Så går ett webbprojekt till", body: <>
        <p>Ta med en kundfråga, en gammal offert eller en länk till något som krånglar. Vi går igenom hur det fungerar i dag och väljer tillsammans ett flöde att börja med. Ni får sedan ett förslag med sidor, innehåll, beroenden, pris och vem som ansvarar för varje underlag. Om ni har en befintlig leverantör behöver vi veta vem som sköter domän, mejl och bokning.</p>
        <p>Ni får prova en testversion med egna exempel. Vi går igenom den på en telefon, testar att skicka en förfrågan och kontrollerar att den faktiskt går att följa upp. När ni har godkänt leveransen går vi igenom åtkomst, redigering och vad som händer om något behöver ändras efteråt. Det ska vara tydligt vem som kan uppdatera en tjänstetext och vem som kan felsöka ett formulär.</p>
      </> },
      { title: "Vad kostar en webbplats?", body: <>
        <p>En avgränsad prototyp börjar på 4 900 kronor exklusive moms. För en första lanseringsbar produkt börjar MVP-paketet på 11 900 kronor. Antalet sidmallar, mängden innehåll och kopplingarna till andra system påverkar offerten. Ett formulär som skickar ett mejl och en kundportal med inloggning kräver olika arbete även om båda har en enda startsida.</p>
        <p>Inför beslutet skiljer vi på arbetet med att bygga sidan och löpande kostnader för exempelvis drift, betalning eller bokningssystem. Ni kan prioritera det som behövs för första lanseringen och senare beställa tillägg utifrån hur kunderna använder sajten. <Link to="/priser">Jämför paketen och se vad de omfattar.</Link></p>
      </> },
    ]} questions={[
      { q: "Kan vi behålla vår domän och e-post?", a: "Ja. Vi kartlägger nuvarande inställningar och planerar vilka ändringar webbplatsen behöver. Ni behåller tillgång till era konton och vi kontrollerar både webbplatsen och kontaktvägarna vid flytten." },
      { q: "Kan ni hjälpa oss om vi redan har en webbplats?", a: "Ja. Skicka länken och beskriv var kunder eller medarbetare fastnar. Vi kan börja med en tjänstesida, ett formulär eller en integration och bedöma vad som är värt att behålla." },
      { q: "Tar ni möten i Linköping?", a: "Ja. Vi utgår från Linköpings kommun och bokar möten i området efter överenskommelse. För en första bedömning går det också bra att skicka en beskrivning till info@auroramedia.se." },
    ]} />;
}
