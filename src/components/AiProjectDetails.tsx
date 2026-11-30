import { Link } from "react-router-dom";
import { SEO, buildBreadcrumbSchema, faqSchema } from "@/components/SEO";
import { serviceCases } from "@/data/serviceGuides";

const guides = {
  automation: {
    path: "/ai-automation-foretag", title: "AI-automation och interna system för företag",
    description: "Så kan ni automatisera administration, underlag och uppföljning. Se exempel från egna projekt, hur vi testar ett flöde och vad en första automation kostar.",
    heading: "Välj den rutin som ska fungera först",
    paragraphs: [
      "Ta fram ett underlag från en vanlig arbetsdag. Det kan vara ett mejl som innehåller en beställning som någon måste läsa, skriva om och föra in i nästa system. Vi går igenom vilka uppgifter som alltid finns och vilka som ofta saknas. Om kundnumret kan hämtas genom en vanlig sökning behövs ingen språkmodell för den delen. Om en fritext behöver tolkas ska en människa kunna se originalet och rätta svaret.",
      "Provet bör innehålla både ett vanligt ärende och ett som normalt fastnar. Vi följer vem som får nästa uppgift och vad som syns när arbetet lyckats. Det går då att bedöma om en automation sparar ett helt moment eller bara flyttar samma arbete till någon annan. Vi kommer också överens om hur en användare stoppar flödet och hur ändringar i ett redan granskat underlag ska hanteras.",
      "Innan ni beställer en fortsättning kan ni ta tid på processen med och utan den första versionen. Använd samma sorts underlag och notera hur många rättelser som krävs. Ett par ovanliga ärenden kan ta längre tid än många rutinärenden tillsammans. Den skillnaden är viktig när ni bestämmer vilka delar som ska ingå härnäst.",
    ],
    price: "En avgränsad första automation börjar på 4 900 kronor exklusive moms i paketet Aurora AI Ops. Hur många system, undantag och behörighetsnivåer som behövs avgör offerten. Om processen involverar fakturaunderlag kan vi till exempel börja med att skapa ett utkast för ekonomiansvarig och lägga till automatisk överföring först när kontrollerna fungerar.",
    questions: [
      { q: "Kan en medarbetare godkänna det som AI föreslår?", a: "Ja. Ett förslag kan läggas i en kö där någon jämför det med källan och fattar beslutet. Det går också att låta ofullständiga ärenden vänta medan de fullständiga går vidare." },
      { q: "Hur räknar vi på nyttan?", a: "Räkna hur ofta en konkret uppgift utförs och hur lång tid hela hanteringen tar i dag. Efter provet jämför ni med samma uppgift inklusive granskning och rättelser. Då går det att väga nyttan mot drift och utveckling." },
    ],
  },
  consulting: {
    path: "/ai-konsult-sverige", title: "AI-konsult för svenska företag",
    description: "Rådgivning, pilotprojekt och utveckling för företag i Sverige. Se arbetsgång, pris och hur ni kan prova AI med ett eget arbetsunderlag.",
    heading: "Vad behöver ni kunna bestämma efter konsultuppdraget?",
    paragraphs: [
      "Ett bra första uppdrag har en fråga som ledningen eller teamet faktiskt behöver svar på. Det kan gälla om ett befintligt system går att använda, om en rutin behöver ändras eller om det är värt att ta fram en prototyp. Vi börjar med den som utför arbetet och följer ett ärende från början till slut. Då ser vi vad beslutet gäller och vilka personer som behöver medverka i ett test.",
      "Om ni har utvecklare i det egna teamet kan vi arbeta i er befintliga miljö. Vi bestämmer tillsammans vilken fråga prototypen ska besvara, vem som ansvarar för testuppgifter och hur ni vill få arbetet redovisat. Ett team kan behöva ett fungerande exempel och kod att bygga vidare på. Ett annat kan främst behöva en kostnadsbedömning före nästa budgetbeslut.",
      "För uppdrag på distans använder vi samma underlag genom hela arbetet. Den som godkänner lösningen får se det ursprungliga exemplet, den testbara versionen och eventuella avvikelser. Om en funktion behöver granskas av personal på plats kan ni boka en kort provperiod med den gruppen. Därefter kan vi avgöra vad som är färdigt för drift och vad som behöver ett separat beslut.",
    ],
    price: "Konsultarbete erbjuds för 895 kronor per timme eller genom ett överenskommet månadsuppdrag från 12 000 kronor. Fastpris för ett avgränsat bygge lämnas separat. Ni kan till exempel beställa ett underlag för beslut först och välja vem som ska genomföra själva utvecklingen när ni sett resultatet. Be gärna den som får budgetansvar att vara med vid visningen så att frågor om kostnad, drift och nästa steg kan besvaras samtidigt.",
    questions: [
      { q: "Kan vi börja med en avdelning?", a: "Ja. Välj gärna en grupp som har en återkommande uppgift och någon som kan bedöma resultatet. Då kan ett försök avgränsas till få användare innan ni bestämmer om fler avdelningar ska arbeta på samma sätt." },
      { q: "Vad tar vi med till första mötet?", a: "En beskrivning av arbetsmomentet, ett anonymiserat exempel och namnen på systemen räcker långt. Berätta även vem som använder resultatet, vilka fel som får störst följder och om det finns en tidpunkt för ert beslut." },
    ],
  },
};

export default function AiProjectDetails({ kind }: { kind: keyof typeof guides }) {
  const guide = guides[kind];
  return <>
    <SEO title={guide.title} description={guide.description} canonical={guide.path}
      jsonLd={[faqSchema(guide.questions), buildBreadcrumbSchema([{ name: "Hem", url: "/" }, { name: guide.title, url: guide.path }])]} />
    <section className="section"><div className="wrap">
      <h2 className="h2">{guide.heading}</h2>
      <div className="service-prose">{guide.paragraphs.map(text => <p key={text}>{text}</p>)}</div>
      <h2 className="h2">Erfarenhet från egna projekt i Östergötland</h2>
      <div className="service-prose">{[serviceCases.stayboost, serviceCases.updro].map(item => <div key={item.path}><h3><Link to={item.path}>{item.name}</Link></h3><p>{item.text}</p></div>)}</div>
      <h2 className="h2">Pris för ett första uppdrag</h2>
      <div className="service-prose"><p>{guide.price} <Link to="/priser">Se priser och upplägg.</Link></p></div>
      <h2 className="h2">Vanliga frågor</h2>
      <dl className="service-prose">{guide.questions.map(({ q, a }) => <div key={q}><dt><strong>{q}</strong></dt><dd>{a}</dd></div>)}</dl>
    </div></section>
  </>;
}
