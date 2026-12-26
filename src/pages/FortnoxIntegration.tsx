import { Link } from "react-router-dom";
import { useContactModal } from "@/components/ContactModal";
import ServiceGuide from "@/components/ServiceGuide";

export default function FortnoxIntegration() {
  const { open } = useContactModal();
  return <ServiceGuide path="/fortnox-integration" title="Fortnox-integration för SaaS och interna system"
    description="Koppla order, fakturor och underlag från e-handel, kassa eller SaaS till Fortnox. Se exempel, när API eller SIE passar och hur vi räknar ut priset."
    intro="Skriver ni samma kund, order eller belopp i två system? Aurora Media i Linköping bygger kopplingar mellan Fortnox och de system där arbetet redan görs. Vi börjar med ett riktigt underlag och följer det från den första beställningen till ekonomiansvarigs avstämning."
    sections={[
      { title: "Vad vi integrerar med Fortnox", body: <>
        <h3>Order och fakturaunderlag</h3>
        <p>En godkänd order i ett affärssystem kan innehålla kundnummer, artiklar, antal, rabatt och fakturareferens. Vi bestämmer vilket system som äger varje uppgift och när underlaget är färdigt för överföring. Om en kund saknar fakturaadress ska den som handlägger ordern kunna se vad som behöver kompletteras. För ett första flöde kan det räcka att skapa ett utkast för granskning.</p>
        <h3>E-handel och kassasystem</h3>
        <p>För en webbutik behöver order, frakt, retur och utbetalning kunna följas var för sig. En kassa kan i stället lämna en sammanställning vid dagens slut. Vi går igenom ett dagsavslut tillsammans med den som sköter ekonomin. Först när underlaget stämmer kommer vi överens om vilka delar som ska gå automatiskt och vilka avvikelser någon behöver granska.</p>
        <h3>SaaS och interna verktyg</h3>
        <p>En tjänst som används av flera företag behöver veta vilket bolag varje beställning tillhör. Vi avgränsar åtkomsten och knyter händelsen i det interna systemet till rätt underlag i Fortnox. Då kan supporten följa ett enskilt ärende från start till slut. En behörig användare ska också kunna koppla från sitt bolag och se vilka överföringar som redan har genomförts.</p>
      </> },
      { title: "När ska ni välja API och när passar en SIE-fil?", body: <>
        <p>Välj en API-koppling när två system behöver utbyta enskilda poster under arbetsdagen och visa vilken status varje överföring har. Det kan till exempel handla om att en levererad order ska bli till ett fakturautkast med kundens referens. Vi kontrollerar först att era program och behörigheter ger tillgång till de funktioner som behövs. <a href="https://apps.fortnox.se/apidocs">Fortnox API-dokumentation</a></p>
        <p>En SIE-fil passar när ekonomiansvarig vill föra bokföringsuppgifter mellan program vid en avstämning eller ett bokslut. Format och period styr vad filen innehåller. Den som bokför behöver bland annat kunna kontrollera konton, verifikationsserier och underlag före import. Vi väljer filtyp tillsammans och provar med ett avgränsat underlag som går att jämföra med rapporten i källsystemet. <a href="https://support.fortnox.se/produkthjalp/bokforing/sie-fil">Fortnox vägledning om SIE-filer</a></p>
      </> },
      { title: "Så går ett integrationsprojekt till", body: <>
        <h3>1. Följ en verklig affär</h3>
        <p>Visa hur ni hanterar en order som går igenom och en som behöver rättas. Det räcker med avidentifierade exempel till det första mötet. Vi skriver upp vilka fält som måste följa med, vem som får godkänna överföringen och var personalen i dag behöver göra en manuell kontroll. En kontaktperson på ekonomisidan får granska upplägget.</p>
        <h3>2. Testa ett flöde i liten skala</h3>
        <p>Vi provar en liten mängd testdata. Bland testfallen finns en dubblett, ett avbrott och en ändring efter att ordern har skickats. Den som granskar ska kunna se vilken post som stoppades, rätta orsaken och försöka igen. En omkörning ska känna igen en redan överförd post så att ett tillfälligt fel inte resulterar i två fakturautkast.</p>
        <h3>3. Stäm av och lämna över</h3>
        <p>Inför drift jämför vi antal poster och belopp mellan systemen. Vi bestämmer vem som får veta om något stannar och hur länge verksamheten kan vänta på nästa körning. Vid överlämningen visar vi hur ni hittar ett fel, vilka ändringar som kräver ny testning och hur ni kan återgå till den tidigare rutinen om det behövs.</p>
      </> },
      { title: "Från körorder till fakturaunderlag", body: <>
        <p>I <Link to="/arbete/aurora-transport">vår egen produkt Aurora Transport</Link> kan åkeriet exportera fakturaunderlag för Fortnox. Så här kan det gå till med en fiktiv körorder.</p>
        <ol className="list-decimal pl-5">
          <li><strong>Föraren avslutar order 1042.</strong> Körningen är klar, men beställarens referens saknas.</li>
          <li><strong>Trafikledaren stämmer av.</strong> Beställaren bekräftar referensen. Trafikledaren lägger den på order 1042 och kontrollerar körningen mot avtalet.</li>
          <li><strong>Ekonomiansvarig granskar underlaget.</strong> När ordernummer, referens och belopp stämmer kan åkeriet exportera underlaget för Fortnox.</li>
        </ol>
        <p>Var fastnar era order? Beskriv vilket system ni använder och vad ni behöver kontrollera för hand i dag.</p>
        <button type="button" className="btn btn-moss" onClick={() => open({
          paket: "Konsult",
          message: "Vi vill boka ett samtal om hur våra order kan bli fakturaunderlag i Fortnox.",
        })}>Be om ett samtal om Fortnox</button>
      </> },
      { title: "Pris för en Fortnox-integration", body: <>
        <p>En avgränsad första automation i paketet Aurora AI Ops börjar på 4 900 kronor exklusive moms. Vi lämnar offert för just er integration när vi vet vilka system, bolag och händelser som ingår. Ett filflöde för redovisningen och en löpande koppling för order, returer och återbetalningar behöver olika mycket utveckling och kontroll. Eventuella programlicenser och löpande drift redovisas separat. <Link to="/priser">Se paket och priser.</Link></p>
        <p>Skicka namnen på systemen, ungefär hur ofta ni för över uppgifter och ett exempel på vad som brukar bli fel. Då kan vi bedöma om ni redan kan använda en befintlig koppling, om en återkommande fil är tillräcklig eller om det lönar sig att utveckla något särskilt för er verksamhet.</p>
      </> },
    ]} questions={[
      { q: "Måste vi byta vårt nuvarande system?", a: "Ofta kan ni behålla det. Vi kontrollerar om det finns ett API, en läsbar exportfil eller en färdig integration. Därefter kan vi beskriva vilken lösning som täcker det arbetsmoment ni vill förenkla." },
      { q: "Kan någon godkänna underlaget före fakturering?", a: "Ja. Vi kan lägga in en granskningspunkt så att rätt person ser utkastet och avgör när det får gå vidare. Vem som får godkänna och ändra belopp bestäms tillsammans med er." },
      { q: "Vad behöver ni inför en offert?", a: "Skicka ett anonymiserat exempel på en order eller ett dagsavslut samt namnen på systemen. Berätta även hur ni hanterar returer och rättelser. Första bedömningen kräver inga lösenord eller uppgifter om era kunder." },
    ]} />;
}
