import AnalyticsConsent from './components/AnalyticsConsent';
import { redirectDestination } from "@/lib/routePolicy";
import editorialArticles from "@/content/editorial/articles.json";
import { ContactModalProvider } from "@/components/ContactModal";
import { SEO } from "@/components/SEO";
import { organizationSchema, websiteSchema } from "@/lib/seoHelpers";
import { getPortfolioBySlug, isPortfolioDraft } from "@/data/portfolio";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "@/styles/lumina.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";

// Keep the homepage immediate. Reports and their PDF libraries load only when visited.
const AiKarta = lazy(() => import("./pages/AiKarta"));
const AiKartaStart = lazy(() => import("./pages/AiKartaStart"));
const AiKartaResultat = lazy(() => import("./pages/AiKartaResultat"));
import Index from "./pages/Index";
import Kontakt from "./pages/Kontakt";
import NotFound from "./pages/NotFound";
const AiPaket = lazy(() => import("./pages/AiPaket"));
const Priser = lazy(() => import("./pages/Priser"));
// Övriga sidor lazy-loadas: huvudbundlen blir betydligt lättare att ladda
// och parsa på mobil (Core Web Vitals / bounce rate).
const AiSnabbanalys = lazy(() => import("./pages/AiSnabbanalys"));
const AiAutomationForetag = lazy(() => import("./pages/AiAutomationForetag"));
const AiByraLinkoping = lazy(() => import("./pages/AiByraLinkoping"));
const AiKonsultSverige = lazy(() => import("./pages/AiKonsultSverige"));
const Produkter = lazy(() => import("./pages/Produkter"));
const Process = lazy(() => import("./pages/Process"));
const Arbete = lazy(() => import("./pages/Arbete"));
const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const CasePage = lazy(() => import("./pages/CasePage"));
const CityPage = lazy(() => import("./pages/CityPage"));
const Integritetspolicy = lazy(() => import("./pages/Integritetspolicy"));
const IndexV5 = lazy(() => import("./pages/_versions/IndexV5"));
const Metodik = lazy(() => import("./pages/Metodik"));
const Om = lazy(() => import("./pages/Om"));
const RedaktionellPolicy = lazy(() => import("./pages/RedaktionellPolicy"));
const Tjanster = lazy(() => import("./pages/Tjanster"));
const OppnaSiffror = lazy(() => import("./pages/OppnaSiffror"));
const Villkor = lazy(() => import("./pages/Villkor"));
const WebbyraLinkoping = lazy(() => import("./pages/WebbyraLinkoping"));
const DigitalMarknadsforingLinkoping = lazy(() => import("./pages/DigitalMarknadsforingLinkoping"));
const SeoByraLinkoping = lazy(() => import("./pages/SeoByraLinkoping"));
const AiAutomationLinkoping = lazy(() => import("./pages/AiAutomationLinkoping"));
const FortnoxIntegration = lazy(() => import("./pages/FortnoxIntegration"));
const GoogleAdsLinkoping = lazy(() => import("./pages/GoogleAdsLinkoping"));
const ApputvecklingLinkoping = lazy(() => import("./pages/ApputvecklingLinkoping"));
// Admin routes are all lazy-loaded so a failing chunk or a module-init throw
// (e.g. Supabase client construction with missing env vars) can never bring
// down the public site. The AdminBoundary component wraps them with a shared
// error boundary + visible Suspense fallback.
const FaqRapport = lazy(() => import("./pages/admin/FaqRapport"));
const Leads = lazy(() => import("./pages/admin/Leads"));
const TextGenerator = lazy(() => import("./pages/admin/TextGenerator"));
const AdminDashboard = lazy(() => import("./pages/admin/Dashboard"));
const AdminSales = lazy(() => import("./pages/admin/Sales"));
const AdminMail = lazy(() => import("./pages/admin/Mail"));
const AdminReports = lazy(() => import("./pages/admin/Reports"));
const AdminDevelopment = lazy(() => import("./pages/admin/Development"));
const AdminProjects = lazy(() => import("./pages/admin/Projects"));
const AdminSupportHub = lazy(() => import("./pages/admin/SupportHub"));
const AdminContent = lazy(() => import("./pages/admin/Content"));
const WebsiteGuardian = lazy(() => import("./pages/admin/WebsiteGuardian"));
const AdminSeo = lazy(() => import("./pages/admin/Seo"));
const AdminEmail = lazy(() => import("./pages/admin/Email"));
const AdminProspektering = lazy(() => import("./pages/admin/Prospektering"));
const AdminManagedChannels = lazy(() => import("./pages/admin/ManagedChannels"));
const AdminButiker = lazy(() => import("./pages/admin/Butiker"));
const AdminCommerceOps = lazy(() => import("./pages/admin/CommerceOps"));
const AdminCommerceAgent = lazy(() => import("./pages/admin/CommerceAgent"));
const AdminAccessibilityQueue = lazy(() => import("./pages/admin/AccessibilityQueue"));
const AdminAiVisibility = lazy(() => import("./pages/admin/AiVisibility"));
const AdminVoicePilots = lazy(() => import("./pages/admin/VoicePilots"));
const AdminIntegrationsHub = lazy(() => import("./pages/admin/IntegrationsHub"));
const AdminCoworkers = lazy(() => import("./pages/admin/Coworkers"));
const AdminAiKontoret = lazy(() => import("./pages/admin/AiKontoret"));
const AdminAiKontoretPreview = lazy(() => import("./pages/admin/AiKontoretPreview"));
// AdminBoundary is intentionally eager: it must be available synchronously
// to catch failures of the other lazy admin chunks.
import AdminBoundary from "./pages/admin/AdminBoundary";
const EnIndex = lazy(() => import("./pages/en/Index"));
const Content = lazy(() => import("./pages/tjanster/Content"));
const Ehandel = lazy(() => import("./pages/tjanster/Ehandel"));
const Fotografering = lazy(() => import("./pages/tjanster/Fotografering"));
const GoogleAds = lazy(() => import("./pages/tjanster/GoogleAds"));
const GrafiskProfil = lazy(() => import("./pages/tjanster/GrafiskProfil"));
const Hemsidor = lazy(() => import("./pages/tjanster/Hemsidor"));
const MetaAds = lazy(() => import("./pages/tjanster/MetaAds"));
const Mobilapp = lazy(() => import("./pages/tjanster/Mobilapp"));
const Seo = lazy(() => import("./pages/tjanster/Seo"));
const AuroraCare = lazy(() => import("./pages/erbjudanden/AuroraCare"));
const AuroraSiteWatch = lazy(() => import("./pages/erbjudanden/AuroraSiteWatch"));
const AuroraSight = lazy(() => import("./pages/erbjudanden/AuroraSight"));
const AuroraLocal = lazy(() => import("./pages/erbjudanden/AuroraLocal"));
const AuroraStaff = lazy(() => import("./pages/erbjudanden/AuroraStaff"));
const AuroraVoice = lazy(() => import("./pages/erbjudanden/AuroraVoice"));
const AuroraOps = lazy(() => import("./pages/erbjudanden/AuroraOps"));
const AuroraMailGuard = lazy(() => import("./pages/erbjudanden/AuroraMailGuard"));
const AuroraMerchantRescue = lazy(() => import("./pages/erbjudanden/AuroraMerchantRescue"));
const AuroraAppLaunch = lazy(() => import("./pages/erbjudanden/AuroraAppLaunch"));
const Tillganglighet = lazy(() => import("./pages/erbjudanden/Tillganglighet"));
const CookieSamtycke = lazy(() => import("./pages/erbjudanden/CookieSamtycke"));
// Verktyg-sidorna lazy-loadas: de drar med sig recharts/jspdf och ska inte
// tynga huvudbundlen (Core Web Vitals).
const VerktygIndex = lazy(() => import("./pages/verktyg/VerktygIndex"));
const RoiKalkylator = lazy(() => import("./pages/verktyg/RoiKalkylator"));
const AppPrisraknare = lazy(() => import("./pages/verktyg/AppPrisraknare"));
const SeoKalkylator = lazy(() => import("./pages/verktyg/SeoKalkylator"));
const AiMognadsanalys = lazy(() => import("./pages/verktyg/AiMognadsanalys"));
const PersonalkostnadVsAi = lazy(() => import("./pages/verktyg/PersonalkostnadVsAi"));
const PromptGenerator = lazy(() => import("./pages/verktyg/PromptGenerator"));
const GrokBot = lazy(() => import("./pages/GrokBot"));
const AuroraPlanDemo = lazy(() => import("./pages/AuroraPlanDemo"));

const AuroraCareModule = lazy(() => import("./modules/care/ModuleApp"));
const AuroraSightModule = lazy(() => import("./modules/sight/ModuleApp"));
const AuroraConnectModule = lazy(() => import("./modules/connect/ModuleApp"));
const AuroraLocalBoostModule = lazy(() => import("./modules/local-boost/ModuleApp"));
const RoofPilot = lazy(() => import("./modules/takflodet/Pilot"));
const RoofDemo = lazy(() => import("./modules/takflodet/Worklist"));
const AuroraPapersModule = lazy(() => import("./modules/papers/PapersModule"));
const AuroraPortal = lazy(() => import("./pages/AuroraPortal"));
const queryClient = new QueryClient();

// Lugnt, varumärkesburet laddningsläge vid byte mellan lazy-loadade sidor.
// Matchar den statiska förhandsvisningen så övergången känns mjuk.
const PageFallback = () => (
  <div
    role="status"
    aria-label="Laddar sida"
    style={{
      minHeight: "100vh",
      background: "#F6F5F1",
      color: "#14171A",
      display: "flex",
      flexDirection: "column",
    }}
  >
    <div style={{ padding: "18px clamp(20px,5vw,48px)", borderBottom: "1px solid #E2E0DA", display: "flex", alignItems: "center", gap: 9, fontWeight: 700, fontSize: 17, letterSpacing: "-.01em" }}>
      <span style={{ width: 9, height: 9, background: "#E8500A", borderRadius: 2, display: "inline-block" }} />
      aurora media
    </div>
    <div style={{ flex: 1, display: "grid", placeItems: "center", fontFamily: "'Spline Sans Mono', ui-monospace, monospace", fontSize: 12, letterSpacing: ".12em", textTransform: "uppercase", color: "#4A5058" }}>
      Laddar …
    </div>
  </div>
);

// Minimal laddningsindikator för lazy-loadade verktygssidor.
const VerktygFallback = () => (
  <div
    role="status"
    aria-label="Laddar verktyg"
    style={{
      minHeight: "60vh",
      display: "grid",
      placeItems: "center",
      fontFamily: "'Spline Sans Mono', ui-monospace, monospace",
      fontSize: 13,
      letterSpacing: ".1em",
      textTransform: "uppercase",
      color: "#4A5058",
      background: "#F6F5F1",
    }}
  >
    Laddar verktyg …
  </div>
);

type SEOConfig = {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  noindex?: boolean;
};

export const seoMap: Record<string, SEOConfig> = {
  "/": {
    title: "Aurora Media AB – AI-byrå i Linköping för SaaS och system",
    description:
      "Aurora Media AB bygger SaaS, interna system och Fortnox-integrationer för företag. Träffa vår AI-byrå i Linköping och få pris på ert första arbetsflöde.",
    canonical: "https://auroramedia.se/",
  },
  "/index": {
    title: "Aurora Media AB – AI-byrå i Linköping för SaaS och system",
    description:
      "Aurora Media AB bygger SaaS, interna system och Fortnox-integrationer för företag. Träffa vår AI-byrå i Linköping och få pris på ert första arbetsflöde.",
    canonical: "https://auroramedia.se/",
  },
  "/aurora-plan": {
    title: "Aurora Plan – BK Ljungsbro 2026/27",
    description: "Privat arbetsyta för planering av BK Ljungsbros träningstider 2026/27.",
    canonical: "https://auroramedia.se/aurora-plan",
    noindex: true,
  },
  "/ai-karta": {
    title: "AI-kartan | Hitta företagets bästa AI-områden | Aurora Media",
    description:
      "Ladda ner Aurora AI-karta och identifiera vilka arbetsuppgifter, system och processer i företaget som kan automatiseras, effektiviseras eller byggas om med AI.",
    canonical: "https://auroramedia.se/ai-karta",
  },
  "/ai-karta/start": {
    title: "Starta AI-kartan – gratis AI-analys på 3 minuter | Aurora Media",
    description:
      "Svara på några snabba frågor och få en kostnadsfri AI-baserad mini-analys av era största tidstjuvar och bästa möjligheter för automation och AI.",
    canonical: "https://auroramedia.se/ai-karta/start",
    noindex: true,
  },
  "/ai-snabbanalys": {
    title: "AI-snabbanalys – beskriv er vardag, få en AI-plan som PDF | Aurora Media",
    description:
      "Skriv några meningar om vad som tar tid i er vardag. Vår AI tolkar texten och skickar en personlig AI-plan som PDF – gratis, på någon minut.",
    canonical: "https://auroramedia.se/ai-snabbanalys",
  },
  "/ai-karta/resultat": {
    title: "AI-kartans resultat | Aurora Media",
    description:
      "Se sammanställningen från AI-kartan och vilka processer som har störst potential för AI och automation.",
    canonical: "https://auroramedia.se/ai-karta/resultat",
    noindex: true,
  },
  "/grok-bot": {
    title: "AI-KONTORET – Bygg ett AI-drivet företag med Grok Bot | Guide 199 kr",
    description:
      "Svenska guiden till Grok Bot: bygg AI-medarbetare och digitala kollegor med Skills, Routines, Groups och owner gates – ett AI-kontor som jobbar åt dig. 199 kr.",
    canonical: "https://auroramedia.se/grok-bot",
    ogImage: "https://auroramedia.se/og-grok-bot.jpg",
  },
  "/ai-automation-foretag": {
    title: "AI automation för företag | Automatisera Excel, leads och administration",
    description:
      "Aurora Media hjälper företag att ersätta Excel, manuella rutiner och omoderna system med AI-lösningar, automationer, interna system och smarta digitala arbetsflöden.",
    canonical: "https://auroramedia.se/ai-automation-foretag",
  },
  "/ai-konsult-sverige": {
    title: "AI-konsult i Sverige – rådgivning och bygge | Aurora Media AB",
    description:
      "AI-konsult som både råder och bygger: strategi, utbildning och konsultuppdrag på timme – eller fastprisprojekt med kod ni äger.",
    canonical: "https://auroramedia.se/ai-konsult-sverige",
  },
  "/ai-byra-linkoping": {
    title: "AI-byrå i Linköping | Fast pris från 4 900 kr – Aurora Media",
    description:
      "AI-byrå i Linköping som bygger SaaS, AI-automationer och interna verktyg. Fast pris från 4 900 kr. Leverans på veckor, kod du äger.",
    canonical: "https://auroramedia.se/ai-byra-linkoping",
  },
  "/digital-marknadsforing-linkoping": {
    title: "Digital marknadsföring i Linköping – SEO, Ads & AI | Aurora Media",
    description: "Digital marknadsföring i Linköping: SEO, Google Ads, Meta Ads, content och AI-driven marknadsföring. Fast pris, lokal kontakt, mätbara resultat.",
    canonical: "https://auroramedia.se/digital-marknadsforing-linkoping",
  },
  "/seo-byra-linkoping": {
    title: "SEO-byrå i Linköping – teknisk SEO, content & lokal synlighet",
    description: "SEO-byrå i Linköping som jobbar med teknisk SEO, content, lokal synlighet och länkbygge. Fast pris, mätbara resultat, ägarskap kvar hos er.",
    canonical: "https://auroramedia.se/seo-byra-linkoping",
  },
  "/ai-automation-linkoping": {
    title: "AI-automation för företag i Linköping – flöden och integrationer | Aurora Media",
    description: "AI-automation i Linköping: mejl, dokument, offerthantering, Fortnox- och Visma-integrationer. Bygg bort manuellt Excel-arbete med lokal partner.",
    canonical: "https://auroramedia.se/ai-automation-linkoping",
  },
  "/fortnox-integration": {
    title: "Fortnox-integration för SaaS och interna system | Aurora Media",
    description: "Koppla order, fakturor och ekonomiska underlag mellan Fortnox, e-handel och interna system. Se när API eller SIE passar och hur vi prissätter arbetet.",
    canonical: "https://auroramedia.se/fortnox-integration",
  },
  "/google-ads-linkoping": {
    title: "Google Ads-byrå i Linköping – kampanjer som konverterar",
    description: "Google Ads-byrå i Linköping. Sök, Performance Max, YouTube och Shopping med konverteringsspårning. Se upplägg, aktuella priser och separat annonsbudget.",
    canonical: "https://auroramedia.se/google-ads-linkoping",
  },
  "/apputveckling-linkoping": {
    title: "Apputveckling i Linköping – iOS, Android & webbappar | Aurora Media",
    description: "Apputveckling i Linköping för iOS, Android och webb. Se skillnaden mellan PWA, Capacitor och native, aktuella paket och exempel från våra egna appar.",
    canonical: "https://auroramedia.se/apputveckling-linkoping",
  },
  "/en": {
    title: "Aurora Media AB – We build AI-powered SaaS",
    description:
      "Aurora Media builds SaaS, AI solutions and custom software for ambitious businesses.",
    canonical: "https://auroramedia.se/en",
  },
  "/produkter": {
    title: "Produkter och plattformar | Aurora Media AB",
    description: "Utforska Aurora Medias gemensamma plattform, branschsystem och egna digitala produkter – från Aurora Care till Aurora Transport och StayBoost.",
    canonical: "https://auroramedia.se/produkter",
  },
  "/process": {
    title: "Så jobbar vi — process från samtal till lansering | Aurora Media",
    description: "Från första samtal till offert, utveckling, test och kodöverlämning. Läs hur vi avgränsar ett bygge och hur ni följer arbetet.",
    canonical: "https://auroramedia.se/process",
  },
  "/arbete": {
    title: "Arbete & projekt | Aurora Media AB",
    description:
      "Se arbeten, projekt och digitala lösningar som Aurora Media har byggt för företag i olika branscher.",
    canonical: "https://auroramedia.se/arbete",
  },
  "/ai-paket": {
    title: "AI-paket för företag – priser och exempel | Aurora Media AB",
    description: "Välj produkttexter, SEO-koll eller löpande bevakning. Se vad som ingår, jämför priser och be Aurora Media om en offert för ditt företag.",
    canonical: "https://auroramedia.se/ai-paket",
  },
  "/priser": {
    title: "Priser | Aurora Media AB",
    description:
      "Utforska priser och upplägg för SaaS, AI-lösningar, webb och digital utveckling från Aurora Media.",
    canonical: "https://auroramedia.se/priser",
  },
  "/om": {
    title: "Om Aurora Media AB",
    description:
      "Lär känna Aurora Media och hur vi hjälper företag att bygga modern mjukvara, AI-flöden och digital tillväxt.",
    canonical: "https://auroramedia.se/om",
  },
  "/kontakt": {
    title: "Kontakt | Aurora Media AB",
    description:
      "Kontakta Aurora Media för att diskutera SaaS, AI, webb eller skräddarsydd digital utveckling.",
    canonical: "https://auroramedia.se/kontakt",
  },
  "/tjanster": {
    title: "Tjänster | Aurora Media AB",
    description:
      "Upptäck våra tjänster inom SaaS, AI, webbutveckling, annonsering, innehåll och digital tillväxt.",
    canonical: "https://auroramedia.se/tjanster",
  },
  "/oppna-siffror": {
    title: "Öppna siffror – projekt och dokumenterade resultat | Aurora Media AB",
    description:
      "Se publicerade projekt och dokumenterade resultat från Aurora Medias egen verksamhet, med datum och underlag.",
    canonical: "https://auroramedia.se/oppna-siffror",
  },
  "/villkor": {
    title: "Villkor för AI-kartan | Aurora Media AB",
    description:
      "Villkoren för AI-kartan: du får kartan på mejl, Aurora Media kan höra av sig för uppföljning, och du kan avsluta när du vill.",
    canonical: "https://auroramedia.se/villkor",
  },
  "/tjanster/hemsidor": {
    title: "Hemsidor | Aurora Media AB",
    description:
      "Vi bygger moderna hemsidor som laddar snabbt, konverterar bättre och stärker ditt varumärke online.",
    canonical: "https://auroramedia.se/tjanster/hemsidor",
  },
  "/tjanster/ehandel": {
    title: "E-handel | Aurora Media AB",
    description:
      "Skalbar e-handel med fokus på användarupplevelse, konvertering och smarta integrationer.",
    canonical: "https://auroramedia.se/tjanster/ehandel",
  },
  "/tjanster/mobilapp": {
    title: "React Native apputveckling | Appar för iOS och Android | Aurora Media",
    description:
      "Aurora Media är experter på React Native och bygger moderna appar för iOS och Android: kundappar, interna appar, MVP:er, SaaS-appar och AI-drivna mobila lösningar.",
    canonical: "https://auroramedia.se/tjanster/mobilapp",
  },
  "/tjanster/seo": {
    title: "SEO | Aurora Media AB",
    description:
      "SEO som förbättrar synlighet, ranking och kvalitativ organisk trafik för ditt företag.",
    canonical: "https://auroramedia.se/tjanster/seo",
  },
  "/tjanster/google-ads": {
    title: "Google Ads | Aurora Media AB",
    description:
      "Datadrivna Google Ads-kampanjer som skapar relevant trafik, leads och bättre avkastning.",
    canonical: "https://auroramedia.se/tjanster/google-ads",
  },
  "/tjanster/meta-ads": {
    title: "Meta Ads | Aurora Media AB",
    description:
      "Effektiva annonser på Facebook och Instagram med fokus på rätt målgrupp och fler konverteringar.",
    canonical: "https://auroramedia.se/tjanster/meta-ads",
  },
  "/tjanster/content": {
    title: "Content | Aurora Media AB",
    description:
      "Strategiskt innehåll som bygger förtroende, stärker varumärket och hjälper kunder att välja dig.",
    canonical: "https://auroramedia.se/tjanster/content",
  },
  "/care": {
    title: "Aurora Care – WordPress drift & underhåll från 995 kr/mån | Aurora Media",
    description:
      "Löpande WordPress-underhåll: uppdateringar, säkerhetskopior, säkerhetsövervakning, hastighet och supporttid. Fast månadspris, ingen bindningstid.",
    canonical: "https://auroramedia.se/care",
  },
  "/mailguard": {
    title: "Aurora MailGuard – kontrollera SPF, DKIM och DMARC | Aurora Media",
    description: "Gratis read-only kontroll av MX, SPF, DMARC och DKIM för er domän, med åtgärder på svenska.",
    canonical: "https://auroramedia.se/mailguard",
  },
  "/merchant-rescue": {
    title: "Aurora Merchant Rescue – migrera till Google Merchant API | Aurora Media",
    description: "Gratis lokal granskning av Content API for Shopping-anrop med checklista för Merchant API.",
    canonical: "https://auroramedia.se/merchant-rescue",
  },
  "/app-release": {
    title: "Aurora AppLaunch – release-checklista för Capacitor-appar | Aurora Media",
    description: "Gratis kontroll av app-ID, signering, behörigheter, target SDK och Apple 4.2-risk.",
    canonical: "https://auroramedia.se/app-release",
  },
  "/aurora-watch": {
    title: "Aurora Watch – kundflöden och webbövervakning från 299 kr/mån | Aurora Media",
    description: "Bevaka viktiga sidor och testa navigering, länkar och synligt innehåll i webbläsaren. Aurora Watch från 299 kr/mån.",
    canonical: "https://auroramedia.se/aurora-watch",
  },
  "/sitewatch": {
    title: "Aurora Watch – kundflöden och webbövervakning från 299 kr/mån | Aurora Media",
    description:
      "Bevaka viktiga sidor och testa navigering, länkar och synligt innehåll i webbläsaren. Aurora Watch från 299 kr/mån.",
    canonical: "https://auroramedia.se/aurora-watch",
  },
  "/tillganglighet": {
    title: "Tillgänglighetsaudit & WCAG-granskning | Aurora Media",
    description:
      "Teknisk tillgänglighetsaudit för webbplatser och e-handel. Prioriterade WCAG-fynd, åtgärdslista och löpande monitoring från Aurora Media.",
    canonical: "https://auroramedia.se/tillganglighet",
  },
  "/cookie-samtycke": {
    title: "Cookie-banner, Consent Mode v2 & tracker-scan | Aurora Media",
    description:
      "Teknisk cookie- och samtyckeshantering med tracker-scan, blockering före samtycke, Consent Mode v2 och löpande kontroll.",
    canonical: "https://auroramedia.se/cookie-samtycke",
  },
  "/ai-synlighet": {
    title: "AI-synlighet & GEO-audit – syns ni i ChatGPT och AI-sök? | Aurora Media",
    description:
      "Aurora Sight mäter hur ert företag nämns i AI-svar från ChatGPT, Perplexity och Googles AI-översikter, hittar källorna bakom svaren och åtgärdar det som saknas.",
    canonical: "https://auroramedia.se/ai-synlighet",
  },
  "/lokal-synlighet": {
    title: "Lokal SEO & Google företagsprofil – fler kunder lokalt | Aurora Media",
    description:
      "Aurora Local optimerar er Google-företagsprofil, lokala sökord, kartsynlighet och recensioner. Fast månadspris från 1 495 kr, ingen bindningstid.",
    canonical: "https://auroramedia.se/lokal-synlighet",
  },
  "/ai-personal": {
    title: "AI-medarbetare för företag – sälj, SEO & administration | Aurora Media",
    description:
      "Aurora Staff ger svenska företag managed AI-medarbetare med tydliga roller, rutiner, integrationer och mänskligt godkännande. Från 995 kr/mån.",
    canonical: "https://auroramedia.se/ai-personal",
  },
  "/ai-receptionist": {
    title: "AI-receptionist för telefon och chatt – missa inga kunder | Aurora Media",
    description:
      "Aurora Voice svarar på samtal, chatt och e-post, besvarar vanliga frågor och samlar in bokningsunderlag. Uppsättning från 14 900 kr, drift från 1 995 kr/mån.",
    canonical: "https://auroramedia.se/ai-receptionist",
  },
  "/aurora-ops": {
    title: "Automation, analys och managed drift för företag | Aurora Ops",
    description:
      "Aurora Ops samlar automationer, analytics, drift och kundkommunikation för svenska småföretag. Fasta paket, tydlig onboarding och löpande övervakning.",
    canonical: "https://auroramedia.se/aurora-ops",
  },
  "/tjanster/grafisk-profil": {
    title: "Grafisk profil | Aurora Media AB",
    description:
      "Grafisk profil och visuell identitet som gör ditt varumärke tydligt, enhetligt och minnesvärt.",
    canonical: "https://auroramedia.se/tjanster/grafisk-profil",
  },
  "/tjanster/fotografering": {
    title: "Fotografering | Aurora Media AB",
    description:
      "Professionell fotografering för webb, kampanjer och varumärken som vill sticka ut visuellt.",
    canonical: "https://auroramedia.se/tjanster/fotografering",
  },
  "/webbyra-linkoping": {
    title: "Webbyrå i Linköping | Aurora Media AB",
    description:
      "Aurora Media är en webbyrå i Linköping som bygger webb, SaaS och AI-lösningar för moderna företag.",
    canonical: "https://auroramedia.se/webbyra-linkoping",
  },
  "/blogg": {
    title: "Blogg | Aurora Media AB",
    description:
      "Artiklar, guider och insikter om SaaS, AI, digital marknadsföring och modern webbutveckling.",
    canonical: "https://auroramedia.se/blogg",
  },
  "/metodik": {
    title: "Metodik | Aurora Media AB",
    description:
      "Så arbetar Aurora Media med strategi, design, utveckling och lansering av digitala produkter.",
    canonical: "https://auroramedia.se/metodik",
  },
  "/redaktionell-policy": {
    title: "Redaktionell policy | Aurora Media AB",
    description:
      "Läs vår redaktionella policy och hur vi arbetar med kvalitet, transparens och innehållsansvar.",
    canonical: "https://auroramedia.se/redaktionell-policy",
  },
  "/integritetspolicy": {
    title: "Integritetspolicy | Aurora Media AB",
    description:
      "Läs hur Aurora Media behandlar personuppgifter och arbetar för att skydda din integritet.",
    canonical: "https://auroramedia.se/integritetspolicy",
  },
  "/verktyg": {
    title: "Gratis verktyg – kalkylatorer, ROI och AI-mognad | Aurora Media",
    description:
      "Aurora Medias gratis verktyg: AI ROI-kalkylator, app-prisräknare, SEO-kalkylator, AI-mognadsanalys, personalkostnadsjämförelse och prompt-generator.",
    canonical: "https://auroramedia.se/verktyg",
  },
  "/verktyg/ai-roi-kalkylator": {
    title: "AI ROI-kalkylator – frigjord tid, drift och återbetalning | Aurora Media",
    description:
      "Beräkna värdet av arbetstid som AI kan frigöra. Se hur projektkostnad och månadsdrift påverkar återbetalningstiden och nettovärdet efter tre år.",
    canonical: "https://auroramedia.se/verktyg/ai-roi-kalkylator",
  },
  "/verktyg/app-prisraknare": {
    title: "App-prisräknare – vad kostar en app eller SaaS? | Aurora Media",
    description:
      "Uppskatta priset för app, SaaS eller intern plattform. Välj funktioner, integrationer och tidsram och få ett transparent prisintervall.",
    canonical: "https://auroramedia.se/verktyg/app-prisraknare",
  },
  "/verktyg/seo-kalkylator": {
    title: "SEO-kalkylator – räkna ut potentiell omsättning från SEO | Aurora Media",
    description:
      "Se hur mycket extra omsättning och bruttovinst SEO kan ge er per månad och år, baserat på trafik, konvertering och ordervärde.",
    canonical: "https://auroramedia.se/verktyg/seo-kalkylator",
  },
  "/verktyg/ai-mognadsanalys": {
    title: "AI-mognadsanalys – gratis test på 2 minuter | Aurora Media",
    description:
      "Testa er AI-mognad på 2 minuter. Få poäng, nivå 1–5 och tre konkreta nästa steg – helt gratis och utan inloggning.",
    canonical: "https://auroramedia.se/verktyg/ai-mognadsanalys",
  },
  "/verktyg/personalkostnad-vs-ai": {
    title: "Personalkostnad vs AI – jämför årskostnad | Aurora Media",
    description:
      "Jämför årlig personalkostnad med AI/automation baserat på lön, sociala avgifter och driftkostnad. Se potentialen utan att ersätta människor.",
    canonical: "https://auroramedia.se/verktyg/personalkostnad-vs-ai",
  },
  "/verktyg/prompt-generator": {
    title: "Prompt-generator – bygg strukturerade AI-prompts på svenska | Aurora Media",
    description:
      "Generera strukturerade svenska AI-prompts för ChatGPT, Claude och Gemini. Fyll i mål, roll, målgrupp och ton – kopiera resultatet med ett klick.",
    canonical: "https://auroramedia.se/verktyg/prompt-generator",
  },
};

function getDynamicSeo(pathname: string): SEOConfig {
  if (pathname.startsWith("/arbete/")) {
    const slug = pathname.replace(/^\/arbete\//, "").replace(/\/+$/, "");
    const item = getPortfolioBySlug(slug);
    return {
      title: item ? `${item.name} – Case | Aurora Media` : "Projekt | Aurora Media AB",
      description:
        item?.description ??
        "Läs mer om vårt arbete, processen bakom lösningen och resultatet i det här caset.",
      canonical: `https://auroramedia.se${pathname}`,
      noindex: item ? isPortfolioDraft(item) : false,
    };
  }

  if (pathname.startsWith("/blogg/")) {
    const slug = pathname.replace(/^\/blogg\//, "").replace(/\/+$/, "");
    const article = editorialArticles.find(item => item.slug === slug);
    return {
      title: article?.metaTitle ?? "Bloggartikel | Aurora Media AB",
      description: article?.metaDesc ??
        "Läs en artikel från Aurora Media om AI, SaaS, marknadsföring och digital tillväxt.",
      canonical: `https://auroramedia.se${pathname}`,
    };
  }

  if (pathname.startsWith("/saas-utveckling-") || pathname.startsWith("/ai-byra-")) {
    return {
      title: "Lokal digital partner | Aurora Media AB",
      description:
        "Aurora Media hjälper företag lokalt med webb, AI, SaaS och digital tillväxt.",
      canonical: `https://auroramedia.se${pathname}`,
    };
  }

  if (pathname.startsWith("/portal")) {
    return { title: "Kundportal | Aurora Media", description: "Dina tjänster hos Aurora Media.", canonical: `https://auroramedia.se${pathname}`, noindex: true };
  }
  if (pathname.startsWith("/admin")) {
    return {
      title: "Aurora Media Admin",
      description: "Internt administrationsgränssnitt för Aurora Media.",
      canonical: `https://auroramedia.se${pathname}`,
      noindex: true,
    };
  }

  return {
    title: "Aurora Media AB",
    description:
      "Aurora Media bygger moderna digitala lösningar inom SaaS, AI och webbutveckling.",
    canonical: `https://auroramedia.se${pathname}`,
  };
}

function CanonicalRoute({ children }: { children: React.ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const destination = redirectDestination(pathname);
  return destination ? <Navigate replace to={{ pathname: destination, search, hash }} /> : <>{children}</>;
}

function RouteSEO() {
  const { pathname } = useLocation();
  const is404 =
    pathname !== "/" &&
    !Object.keys(seoMap).includes(pathname) &&
    !pathname.startsWith("/arbete/") &&
    !pathname.startsWith("/blogg/") &&
    !pathname.startsWith("/saas-utveckling-") &&
    !pathname.startsWith("/ai-byra-") &&
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/portal") &&
    !["/artiklar", "/blog", "/webbbyra-linkoping"].includes(pathname) &&
    !pathname.startsWith("/artiklar/");

  const seo = is404
    ? {
        title: "Sidan kunde inte hittas | Aurora Media AB",
        description: "Sidan du försöker nå finns inte.",
        canonical: `https://auroramedia.se${pathname}`,
        noindex: true,
      }
    : seoMap[pathname] ?? getDynamicSeo(pathname);

  return (
    <SEO
      title={seo.title}
      description={seo.description}
      canonical={seo.canonical}
      ogImage={seo.ogImage}
      noindex={seo.noindex}
      jsonLd={[organizationSchema, websiteSchema]}
    />
  );
}

// The consent box covered the login button on phones. It stays mounted, so statistics
// and ads remain off without a choice, but it does not show in admin.
function ConsentOutsideAdmin() {
  const { pathname } = useLocation();
  return <div hidden={/^\/admin(\/|$)/.test(pathname)}><AnalyticsConsent /></div>;
}

function PreviewOnlyV5() {
  const hostname = window.location.hostname;
  const isPreview =
    import.meta.env.DEV || hostname.includes("id-preview--") || hostname.includes("localhost");

  return isPreview ? <IndexV5 /> : <Navigate to="/" replace />;
}

export const RoutedApp = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
        <ConsentOutsideAdmin />
        <RouteSEO />
        <ContactModalProvider>
          <div className="min-h-screen">
            <Suspense fallback={<PageFallback />}>
            <CanonicalRoute><Routes>
<Route path="/portal" element={<AuroraPortal />} />
<Route path="/portal/care/*" element={<AuroraCareModule />} />
<Route path="/portal/sight/*" element={<AuroraSightModule />} />
<Route path="/portal/connect/*" element={<AuroraConnectModule />} />
<Route path="/portal/local-boost/*" element={<AuroraLocalBoostModule />} />
<Route path="/portal/takflodet" element={<RoofPilot />} />
<Route path="/portal/takflodet/demo" element={<RoofDemo />} />
<Route path="/portal/papers/*" element={<AuroraPapersModule />} />

              <Route path="/" element={<Index />} />
              <Route path="/v5" element={<PreviewOnlyV5 />} />
              <Route path="/ai-karta" element={<AiKarta />} />
              <Route path="/ai-karta/start" element={<AiKartaStart />} />
              <Route path="/ai-karta/resultat" element={<AiKartaResultat />} />
              <Route path="/ai-snabbanalys" element={<AiSnabbanalys />} />
              <Route path="/grok-bot" element={<GrokBot />} />
              <Route path="/aurora-plan" element={<AuroraPlanDemo />} />
              <Route path="/ai-automation-foretag" element={<AiAutomationForetag />} />
              <Route path="/ai-konsult-sverige" element={<AiKonsultSverige />} />
              <Route path="/en" element={<EnIndex />} />
              <Route path="/arbete" element={<Arbete />} />
              <Route path="/arbete/:slug" element={<CasePage />} />
              <Route path="/ai-paket" element={<AiPaket />} />
              <Route path="/priser" element={<Priser />} />
              <Route path="/om" element={<Om />} />
              <Route path="/produkter" element={<Produkter />} />
              <Route path="/process" element={<Process />} />
              <Route path="/kontakt" element={<Kontakt />} />
              <Route path="/tjanster" element={<Tjanster />} />
              <Route path="/oppna-siffror" element={<OppnaSiffror />} />
              <Route path="/villkor" element={<Villkor />} />
              <Route path="/tjanster/hemsidor" element={<Hemsidor />} />
              <Route path="/tjanster/ehandel" element={<Ehandel />} />
              <Route path="/tjanster/mobilapp" element={<Mobilapp />} />
              <Route path="/tjanster/seo" element={<Seo />} />
              <Route path="/tjanster/google-ads" element={<GoogleAds />} />
              <Route path="/tjanster/meta-ads" element={<MetaAds />} />
              <Route path="/tjanster/content" element={<Content />} />
              <Route path="/tjanster/grafisk-profil" element={<GrafiskProfil />} />
              <Route path="/tjanster/fotografering" element={<Fotografering />} />
              <Route path="/care" element={<AuroraCare />} />
              <Route path="/aurora-watch" element={<AuroraSiteWatch />} />
              <Route path="/sitewatch" element={<AuroraSiteWatch />} />
              <Route path="/tillganglighet" element={<Tillganglighet />} />
              <Route path="/cookie-samtycke" element={<CookieSamtycke />} />
              <Route path="/ai-synlighet" element={<AuroraSight />} />
              <Route path="/lokal-synlighet" element={<AuroraLocal />} />
              <Route path="/ai-personal" element={<AuroraStaff />} />
              <Route path="/ai-receptionist" element={<AuroraVoice />} />
              <Route path="/aurora-ops" element={<AuroraOps />} />
              <Route path="/mailguard" element={<AuroraMailGuard />} />
              <Route path="/merchant-rescue" element={<AuroraMerchantRescue />} />
              <Route path="/app-release" element={<AuroraAppLaunch />} />
              <Route path="/webbyra-linkoping" element={<WebbyraLinkoping />} />
              <Route path="/blogg" element={<Blog />} />
              <Route path="/blogg/:slug" element={<BlogPost />} />
              <Route path="/metodik" element={<Metodik />} />
              <Route path="/redaktionell-policy" element={<RedaktionellPolicy />} />
              <Route path="/integritetspolicy" element={<Integritetspolicy />} />
              {/* Admin routes: wrapped in a single ErrorBoundary + Suspense so
                  any broken chunk or module-init throw shows a readable error
                  instead of a white screen, and never affects the public site. */}
              <Route element={<AdminBoundary />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/salj" element={<AdminSales />} />
                <Route path="/admin/mejl" element={<AdminMail />} />
                <Route path="/admin/rapporter" element={<AdminReports />} />
                <Route path="/admin/utveckling" element={<AdminDevelopment />} />
                <Route path="/admin/projekt" element={<AdminProjects />} />
                <Route path="/admin/arenden" element={<AdminSupportHub />} />
                <Route path="/admin/leads" element={<Leads />} />
                <Route path="/admin/content" element={<AdminContent />} />
                <Route path="/admin/website-guardian" element={<WebsiteGuardian />} />
                <Route path="/admin/seo" element={<AdminSeo />} />
                <Route path="/admin/email" element={<AdminEmail />} />
                <Route path="/admin/text-generator" element={<TextGenerator />} />
                <Route path="/admin/faq-rapport" element={<FaqRapport />} />
                <Route path="/admin/prospektering" element={<AdminProspektering />} />
                <Route path="/admin/whatsapp" element={<AdminManagedChannels />} />
                <Route path="/admin/butiker" element={<AdminButiker />} />
                <Route path="/admin/commerce" element={<AdminCommerceOps />} />
                <Route path="/admin/commerce-agent" element={<AdminCommerceAgent />} />
                <Route path="/admin/accessibility" element={<AdminAccessibilityQueue />} />
                <Route path="/admin/ai-visibility" element={<AdminAiVisibility />} />
                <Route path="/admin/voice-pilots" element={<AdminVoicePilots />} />
                <Route path="/admin/integrationer" element={<AdminIntegrationsHub />} />
                <Route path="/admin/coworkers" element={<AdminCoworkers />} />
                <Route path="/admin/ai-kontoret" element={<AdminAiKontoret />} />
                <Route path="/admin/ai-kontoret/forhandsgranskning" element={<AdminAiKontoretPreview />} />
              </Route>
              <Route path="/ai-byra-linkoping" element={<AiByraLinkoping />} />
              <Route path="/digital-marknadsforing-linkoping" element={<DigitalMarknadsforingLinkoping />} />
              <Route path="/seo-byra-linkoping" element={<SeoByraLinkoping />} />
              <Route path="/ai-automation-linkoping" element={<AiAutomationLinkoping />} />
              <Route path="/fortnox-integration" element={<FortnoxIntegration />} />
              <Route path="/google-ads-linkoping" element={<GoogleAdsLinkoping />} />
              <Route path="/apputveckling-linkoping" element={<ApputvecklingLinkoping />} />
              <Route path="/verktyg" element={<Suspense fallback={<VerktygFallback />}><VerktygIndex /></Suspense>} />
              <Route path="/verktyg/ai-roi-kalkylator" element={<Suspense fallback={<VerktygFallback />}><RoiKalkylator /></Suspense>} />
              <Route path="/verktyg/app-prisraknare" element={<Suspense fallback={<VerktygFallback />}><AppPrisraknare /></Suspense>} />
              <Route path="/verktyg/seo-kalkylator" element={<Suspense fallback={<VerktygFallback />}><SeoKalkylator /></Suspense>} />
              <Route path="/verktyg/ai-mognadsanalys" element={<Suspense fallback={<VerktygFallback />}><AiMognadsanalys /></Suspense>} />
              <Route path="/verktyg/personalkostnad-vs-ai" element={<Suspense fallback={<VerktygFallback />}><PersonalkostnadVsAi /></Suspense>} />
              <Route path="/verktyg/prompt-generator" element={<Suspense fallback={<VerktygFallback />}><PromptGenerator /></Suspense>} />
              <Route path="/:cityPage" element={<CityPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes></CanonicalRoute>
            </Suspense>
          </div>
        </ContactModalProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default function App() {
  return <BrowserRouter><RoutedApp /></BrowserRouter>;
}
