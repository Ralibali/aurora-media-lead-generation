import { Link } from "react-router-dom";

const cityWorkflows = {
  "saas-utveckling-linkoping": {
    heading: "Från första användaren i Linköping till en fungerande SaaS",
    example: "En första version för två olika företag",
    paragraphs: [
      "En produkt som flera företag ska använda behöver redan från början veta vilket företag en uppgift tillhör. Anta att en lokal leverantör vill erbjuda ett bokningsverktyg till två samarbetspartner. Båda ska kunna lägga upp tider och läsa sina egna bokningar. Börja med att rita upp vad den första administratören gör och vad den andra sedan får se. Då blir det lättare att upptäcka om en gemensam kundlista eller en delad inställning riskerar att visa uppgifter på fel ställe.",
      "Nästa fråga är vad som krävs för att den första betalande kunden ska få nytta av produkten. Om bokningarna redan kan tas emot kan en bekräftelse och en användbar dagslista vara viktigare än en avancerad rapport. Prova uppgiften med en person som aldrig har sett bygget. Be personen lägga in en tid, flytta den och hitta den nya bokningen igen. Notera var instruktioner behövs och var lösningen själv kan visa vad som hände.",
      "När grundflödet fungerar kan ni bedöma hur en ny kund ska komma i gång. Vem lägger upp företag, bjuder in personal och hanterar en inbjudan som gått ut? Bestäm även vilka uppgifter kunden kan exportera om den avslutar tjänsten. En skiss över de första och sista dagarna som kund ger ofta ett bättre beslutsunderlag för nästa etapp än en lång lista med möjliga funktioner.",
    ],
  },
  "saas-utveckling-norrkoping": {
    heading: "Beställ ett arbetsflöde som flera företag kan använda",
    example: "En provorder från beställning till avstämning",
    paragraphs: [
      "Tänk er en transporttjänst där en beställare lägger upp en körning, en planerare fördelar uppdraget och en förare redovisar utfört arbete. Det är ett exempel på en första produkt som ett företag i Norrköping kan prova med en liten användargrupp. Skriv ned vilken information som måste följa med från beställning till avslut och vad de tre rollerna får ändra. Om datumet ändras under dagen behöver nästa person kunna se vilket besked som gäller.",
      "Gå sedan igenom pris och underlag med den som ansvarar för faktureringen. Om uppdragsgivaren vill ha ett särskilt referensnummer är det bättre att fånga uppgiften när körningen beställs än att ringa efter den i slutet av månaden. Ett litet test kan bestå av en vanlig körning, en avbokning och ett uppdrag med ändrad omfattning. Dessa exempel gör det möjligt att se om systemet lämnar över rätt uppgifter även när vardagen avviker från planeringen.",
      "När samma lösning ska erbjudas en andra kund är skillnaden mellan en kundinställning och en gemensam funktion viktig. Ett referensfält kan behövas av en kund men vara frivilligt för en annan. En avslutad order ska däremot gå att hitta på ett förutsägbart sätt för båda. Dokumentera vilka beslut som är specifika för de första testföretagen. Då kan ni bedöma kostnaden för att ansluta nästa kund innan ni lovar en ny leverans.",
    ],
  },
  "ai-byra-norrkoping": {
    heading: "Så kan ett AI-försök för ett företag i Norrköping se ut",
    example: "Testa att läsa ett underlag utan att tappa originalet",
    paragraphs: [
      "Anta att ett företag får förfrågningar från kunder både med mejl och genom en blankett. Någon behöver läsa vad kunden vill ha, hitta ett önskat datum och skicka frågan till rätt person. Välj ett fåtal tidigare förfrågningar där ni redan känner till det korrekta utfallet. Ta bort personuppgifter som inte behövs för provet. Ta gärna med en fråga där datum saknas och en där kunden ändrar sig mitt i meddelandet.",
      "Ett första test kan visa originalet och ett förslag sida vid sida. Den som gör arbetet i dag bedömer om rätt tjänst, datum och mottagare har hittats. Medarbetaren ska kunna rätta en uppgift eller låta den ligga kvar för komplettering. Anteckna också om förslaget verkligen går fortare att kontrollera än att läsa förfrågan från början. Ett verktyg som ofta behöver rättas kan vara sämre än en enkel ändring i blanketten.",
      "Före nästa etapp bestämmer ni vad som får hända automatiskt och vad som behöver en människa. Det är stor skillnad på att sortera en fråga internt och att skicka en bindande bekräftelse till en kund. Beskriv hur ni ser när arbetet fastnar och vem som tar över om tjänsten är otillgänglig. Därefter kan ni förnya provet med nya exempel och jämföra hur ofta personen måste ingripa när indata varierar.",
    ],
  },
};

export default function RegionalProjects({ route }: { route: string }) {
  const guide = cityWorkflows[route as keyof typeof cityWorkflows];
  if (!guide) return null;
  return <section className="section"><div className="wrap service-prose">
    <h2 className="h2">{guide.heading}</h2>
    <h3>{guide.example}</h3>
    {guide.paragraphs.map(text => <p key={text}>{text}</p>)}
    <h3>Vad våra egna projekt i Östergötland visar</h3>
    <p>Vid Bergs slussar utanför Linköping använder vi <Link to="/arbete/bergs-slussar-stayboost">Stayboost i vår egen glampingverksamhet</Link>. Avstämningen den 3 september 2026 visade 156 bokningar och 138 digitala incheckningar. Vi kan följa de två händelserna var för sig. Det gör det möjligt att upptäcka om en gäst har bokat men fortfarande behöver hjälp vidare. Beskrivningen innehåller också vilka delar av gästflödet som räknades vid samma tillfälle.</p>
    <p><Link to="/arbete/aurora-transport">Aurora Transport</Link> visar hur ett annat slags underlag kan följa en uppgift från planering fram till fakturering. Den första versionen tog under två veckor enligt vår projektredovisning. Där kan ni se vilken funktion vi byggde innan ni bedömer om exemplet liknar er egen verksamhet. Byggtiden för er lösning beror bland annat på vilka befintliga system som behöver vara med i provet och hur ni kan få tillgång till lämpliga testuppgifter.</p>
    <h3>Pris och underlag inför offert</h3>
    <p>Ta med en anonymiserad arbetsuppgift, vilka roller som deltar och hur ni ser att den har blivit rätt utförd. Vi kan då skilja på arbetet som krävs för ett avgränsat prov, arbetet inför drift och den löpande kostnaden när fler börjar använda lösningen. På sidan med <Link to="/priser">priser och paket</Link> finns aktuella riktpriser. Ni får ett skriftligt förslag utifrån er egen avgränsning innan ni bestämmer om arbetet ska starta.</p>
  </div></section>;
}
