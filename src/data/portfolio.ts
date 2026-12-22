// Single source of truth för portfolio. Redigeras direkt här
// utan AI-kodning. Nya publika case: bumpa `order`. Utkast: draft+noindex true.

export type PortfolioCategory = "saas" | "seo" | "development" | "marketing";
export type PortfolioStatus = "live" | "pågående" | "beta" | "planerad";

export interface PortfolioResult {
  label: string;
  labelEn: string;
  value: string;
}

export interface PortfolioItem {
  slug: string;
  name: string;
  domain: string;
  category: PortfolioCategory;
  /** Visningstext för typ. Sv. */
  type: "Byggd SaaS" | "SEO-uppdrag" | "Utvecklingsuppdrag" | "Marknadsföring";
  status: PortfolioStatus;
  tagline: string;
  taglineEn: string;
  description: string;
  descriptionEn: string;
  stack: string[];
  url: string;
  buildTime?: string;
  featured: boolean;
  order: number;
  /** Path under /public, t.ex. /portfolio/aurora-transport.webp */
  screenshot?: string;
  /** Hörn-label på startsida (legacy från PortfolioSection) */
  shortLabel?: string;
  /** Längre prosa till case-sidan */
  problem?: string;
  solution?: string;
  lessons?: string;
  lessonLinks?: { path: string; label: string }[];
  results?: PortfolioResult[];
  evidence?: { month: string; fact: string };
  /** Utkast för owner-review. Synligt på /arbete med UTKAST-chip. Default false. */
  draft?: boolean;
  /** SEO noindex/nofollow. Default false. Sätt true på utkast. */
  noindex?: boolean;
}

export const PORTFOLIO: PortfolioItem[] = [
  {
    slug: "bergs-slussar-stayboost",
    evidence: { month: "september 2026", fact: "156 bokningar och 138 digitala incheckningar i den egna verksamheten enligt avstämningen den 3 september." },
    name: "Bergs Slussar Glamping",
    domain: "goglampingsweden.se",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline:
      "Stayboost-automation på vår egen glamping. Digital incheckning, SMS, guest hub och betalda tillägg.",
    taglineEn:
      "Stayboost automation at our own glamping. Digital check-in, SMS, guest hub and paid add-ons.",
    description:
      "Stayboost körs på Bergs Slussar Glamping (dogfood). Verifierat 2026-09-03: 156 bokningar, 13 904 kr betalda tillägg (frukost 10 430 kr = 75,0 %), 138 digitala incheckningar, 111/156 pre-arrival SMS, 22 307 guest hub-pageviews. Timmar sparade är inte mätta.",
    descriptionEn:
      "Stayboost runs at Bergs Slussar Glamping (dogfood). Verified 2026-09-03: 156 bookings, 13 904 SEK paid add-ons (breakfast 10 430 SEK = 75.0%), 138 digital check-ins, 111/156 pre-arrival SMS, 22 307 guest hub pageviews. Hours saved are not measured.",
    stack: ["Stayboost", "Sirvoy", "React"],
    url: "https://goglampingsweden.se",
    featured: true,
    order: 0,
    shortLabel: "STAYBOOST · DOGFOOD",
    problem:
      "På vår egen glamping fick vi tidigare förmedla ankomstinformation och hantera tillval manuellt. Vi behövde kunna se vilka gäster som hade checkat in och vad de hade beställt inför ankomsten.",
    solution:
      "Med StayBoost får gästen ett sms före ankomst, kan checka in digitalt och välja tillägg. Vi följde upp användningen i anläggningens egen statistik den 3 september 2026. Då hade vi registrerat 138 digitala incheckningar och 13 904 kr i betalda tillägg. Timmar sparade är inte mätta.",
    lessons:
      "Vid avstämningen 2026 stod frukost för 10 430 kr av totalt 13 904 kr. För en annan anläggning kan det vara sen utcheckning eller uthyrning som gästerna efterfrågar. Därför följer vi varje tillval för sig. Under säsongen 2027 erbjuder Bergs Slussar Glamping ingen frukost.",
    results: [
      { label: "bokningar", labelEn: "bookings", value: "156" },
      { label: "betalda tillägg", labelEn: "paid add-ons", value: "13 904 kr" },
      {
        label: "frukostandel av tillägg (10 430 kr)",
        labelEn: "breakfast share of add-ons (10 430 SEK)",
        value: "75,0 %",
      },
      { label: "digitala incheckningar", labelEn: "digital check-ins", value: "138" },
      { label: "pre-arrival SMS", labelEn: "pre-arrival SMS", value: "111/156" },
      { label: "guest hub pageviews", labelEn: "guest hub pageviews", value: "22 307" },
    ],
  },
  {
    slug: "aurora-transport",
    evidence: { month: "april 2026", fact: "Den första versionen lanserades på under 2 veckor enligt projektredovisningen." },
    name: "Aurora Transport",
    domain: "auroratransport.se",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline: "Dispatching-SaaS för svenska transportbolag.",
    taglineEn: "Dispatching SaaS for Swedish transport companies.",
    description:
      "Eget system för åkerier där en körorder följer med från transportledaren till förarens tidrapport och kontorets fakturaunderlag.",
    descriptionEn:
      "Our transport management system connects dispatch, driver time reports and the billing records for each job.",
    stack: ["Lovable", "Supabase", "Stripe", "Fortnox API", "React", "Tailwind"],
    url: "https://auroratransport.se",
    buildTime: "Under 2 veckor",
    featured: true,
    order: 1,
    shortLabel: "FEATURED · TRANSPORT · B2B",
    problem:
      "När körordern finns i ett kalkylblad och förarens tider kommer separat måste kontoret hitta rätt uppdrag och kontrollera kundens pris innan det går att fakturera.",
    solution:
      "Vi kopplade kundreferens, tider och tillägg till samma uppdrag. Föraren registrerar körningen i mobilen. På kontoret går det sedan att granska de utförda uppdragen och ta fram underlag för fakturering.",
    lessons: "För att prova en liknande integration behövs ett anonymiserat exempel på en order, kundens prisvillkor och den fakturarad ekonomiavdelningen förväntar sig. Då går det att testa överlämningen med samma uppdrag hela vägen.",
    results: [
      { label: "Första versionen", labelEn: "First release", value: "Under 2 veckor" },
    ],
  },
  {
    slug: "updro",
    evidence: { month: "april 2026", fact: "2 veckor från byggstart till första versionen av marknadsplatsen enligt projektredovisningen." },
    name: "Updro",
    domain: "updro.se",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline: "Marknadsplats där företag jämför offerter från digitala byråer.",
    taglineEn: "Marketplace where companies compare quotes from digital agencies.",
    description:
      "Företag beskriver sitt projekt gratis och kan jämföra offerter från upp till tre byråer.",
    descriptionEn:
      "Companies can post a project for free and compare quotes from up to three agencies. Agencies pay per unlocked request or by subscription. Updro takes no commission on won projects.",
    stack: ["Lovable", "Supabase", "Stripe Connect", "React"],
    url: "https://updro.se",
    buildTime: "2 veckor",
    featured: false,
    order: 2,
    shortLabel: "MARKNADSPLATS",
    problem:
      "När byråer räknar på olika underlag blir det svårt att jämföra vad som ingår i priset.",
    solution:
      "Alla byråer får samma projektbeskrivning. De betalar per upplåst uppdrag eller via abonnemang. Updro tar ingen provision när en byrå vinner ett uppdrag.",
    results: [
      { label: "Status", labelEn: "Status", value: "Live 2026" },
      { label: "Onboarding", labelEn: "Onboarding", value: "Löpande" },
    ],
  },
  {
    slug: "agilitymanager",
    evidence: { month: "april 2026", fact: "Första versionen tog under 2 veckor att bygga enligt projektredovisningen." },
    name: "AgilityManager",
    domain: "agilitymanager.se",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline: "Rita agilitybanor och planera träning i webbläsaren.",
    taglineEn: "Design agility courses and plan training in a web browser.",
    description:
      "Agilityförare kan rita banor i skala, exportera dem som PDF och dela en länk med träningsgruppen gratis utan konto.",
    descriptionEn:
      "Handlers can draw courses to scale, export a PDF and share a link with their training group for free without an account.",
    stack: ["Lovable", "Supabase", "Firecrawl", "React"],
    url: "https://agilitymanager.se",
    buildTime: "Under 2 veckor",
    featured: false,
    order: 3,
    shortLabel: "KONSUMENT · SAAS",
    problem:
      "Agility-förare för manuella anteckningar och loggar in på flera olika sajter för att kolla tävlingsresultat. Statistiken är spridd.",
    solution:
      "Samlat allt i en app: träningslogg, automatisk import av tävlingsresultat, statistik per hund. Premium-funktioner för aktiva tävlingsförare.",
    results: [{ label: "Status", labelEn: "Status", value: "Live, betalande" }],
  },
  {
    slug: "honsgarden",
    evidence: { month: "april 2026", fact: "1 vecka för att bygga den första versionen enligt projektredovisningen." },
    name: "Hönsgården",
    domain: "honsgarden.se",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline: "Freemium-app för svenska hönsägare. Webb + Google Play-app via Capacitor.",
    taglineEn: "Freemium app for Swedish backyard hen owners. Web + Google Play via Capacitor.",
    description:
      "Vaccinationsschema, flockhantering, äggproduktion. Capacitor-wrap för Play Store, RevenueCat för prenumerationer.",
    descriptionEn:
      "Vaccination schedule, flock management, egg production. Capacitor wrap for Play Store, RevenueCat for subscriptions.",
    stack: ["Lovable", "Supabase", "Capacitor", "RevenueCat", "Google Play"],
    url: "https://honsgarden.se",
    buildTime: "1 vecka",
    featured: false,
    order: 4,
    shortLabel: "KONSUMENT · MOBIL",
    problem:
      "Hobby-hönsägare har inget bra digitalt verktyg på svenska. Existerande appar är på engelska och saknar svensk regelefterlevnad.",
    solution:
      "Byggde svensk freemium-app med vaccinationsschema, flockhantering och premium-funktioner. Lanserade på Google Play via Capacitor utan separat native-bygge.",
    results: [{ label: "Premium-konvertering", labelEn: "Premium conversion", value: "67 % bland aktiva" }],
  },
  {
    slug: "odlingsdagboken",
    evidence: { month: "april 2026", fact: "Den första versionens byggtid var under 2 veckor enligt projektredovisningen." },
    name: "Odlingsdagboken",
    domain: "odlingsdagboken.com",
    category: "saas",
    type: "Byggd SaaS",
    status: "live",
    tagline: "Svensk odlings-SaaS med AI-coach.",
    taglineEn: "Swedish gardening SaaS with AI coach.",
    description:
      "Odlingsdagbok med AI-coach byggd på Claude. Råd anpassade per zon, gröda och årstid.",
    descriptionEn:
      "Gardening journal with Claude-powered AI coach. Advice tailored per zone, crop and season.",
    stack: ["Lovable", "Supabase", "Claude API", "Stripe"],
    url: "https://odlingsdagboken.com",
    buildTime: "Under 2 veckor",
    featured: false,
    order: 5,
    shortLabel: "KONSUMENT · AI",
    problem:
      "Svenska hobbyodlare har inget verktyg som kombinerar dagbok med personlig rådgivning baserad på just deras zon och grödor.",
    solution:
      "Kombinerade odlingsdagbok med Claude-baserad AI-coach. Användaren matar in zon + gröda, får specifika råd som anpassas över säsongen.",
    results: [{ label: "Status", labelEn: "Status", value: "Live, betalande" }],
  },
  {
    slug: "goglamping-sweden",
    evidence: { month: "maj 2026", fact: "Bokningssajten lanserades i maj. Den redovisade byggtiden för första versionen var 1 vecka." },
    name: "GoGlamping Sweden",
    domain: "goglampingsweden.se",
    category: "development",
    type: "Utvecklingsuppdrag",
    status: "live",
    tagline: "Bokningssajt för glamping vid Göta kanal.",
    taglineEn: "Booking site for glamping by Göta Canal.",
    description:
      "Så byggde Aurora Media bokningssajten för Bergs Slussar Glamping i Ljungsbro. Den första versionen lanserades i maj 2026 och lät gästen boka via Sirvoy.",
    descriptionEn:
      "How Aurora Media built the booking website for Bergs Slussar Glamping in Ljungsbro. The first version launched in May 2026 and let guests book through Sirvoy.",
    stack: ["React", "Vite", "Sirvoy API", "Tailwind"],
    url: "https://goglampingsweden.se",
    buildTime: "1 vecka",
    featured: false,
    order: 6,
    shortLabel: "BOKNING",
    problem:
      "Inför säsongen behövde vår glamping i Ljungsbro en webbplats där gästen kunde se tälten vid Göta kanal och gå vidare till bokning.",
    solution:
      "Vi byggde den första versionen i React och kopplade den till Sirvoy. På ett ställe kunde gästen se vad som ingick i boendet, var anläggningen låg och hur man bokade.",
    lessons:
      "När en gäst har valt tält och datum börjar nästa del av besöket. På vår anläggning använder vi StayBoost för bland annat tillval och digital incheckning.",
    lessonLinks: [
      { path: "/arbete/bergs-slussar-stayboost", label: "Så fungerar tillval och incheckning på Bergs Slussar Glamping" },
      { path: "/webbyra-linkoping", label: "Så arbetar vår webbyrå i Linköping med hemsidor och bokning" },
    ],
    results: [{ label: "Lansering", labelEn: "Launch", value: "Maj 2026" }],
  },
  {
    slug: "viriditas",
    evidence: { month: "april 2026", fact: "1 bokningsflöde från behandlingssidan till tidsbokning ingick i leveransen." },
    name: "Viriditas",
    domain: "viriditasmassage.se",
    category: "development",
    type: "Utvecklingsuppdrag",
    status: "live",
    tagline: "Bokningssajt för massagemottagning.",
    taglineEn: "Booking site for massage clinic.",
    description:
      "Snabbsajt med direkttidsbokning. Levererad på några dagar.",
    descriptionEn:
      "Fast site with direct booking. Delivered in a few days.",
    stack: ["React", "Vite", "Tailwind"],
    url: "https://viriditasmassage.se",
    buildTime: "Några dagar",
    featured: false,
    order: 7,
    shortLabel: "BOKNING",
    problem:
      "Massör behövde snabbt en professionell sajt med direkttidsbokning – inget krångel, ingen WordPress-administration.",
    solution:
      "Byggde lättviktssajt på React + Vite med direktintegration mot bokningssystem. Live på några dagar, betalande kund.",
    results: [{ label: "Leveranstid", labelEn: "Delivery", value: "Några dagar" }],
  },
  {
    slug: "yachting-sweden",
    evidence: { month: "april 2026", fact: "Uppdraget omfattade 5 delar: sökordsanalys, teknisk granskning, sidoptimering, strukturerade data och innehållsplan." },
    name: "Yachting Sweden",
    domain: "yachtingsweden.se",
    category: "seo",
    type: "SEO-uppdrag",
    status: "pågående",
    tagline: "SEO och content för svensk båtbransch.",
    taglineEn: "SEO and content for Swedish yachting industry.",
    description:
      "Technical SEO, keyword-strategi och löpande content-arbete för svensk båt- och yachting-marknadsplats.",
    descriptionEn:
      "Technical SEO, keyword strategy and ongoing content work for Swedish yachting marketplace.",
    stack: ["Technical SEO", "Content strategy", "Schema.org", "Local SEO"],
    url: "https://yachtingsweden.se",
    featured: false,
    order: 8,
    shortLabel: "SEO · BÅT",
    problem:
      "Marknadsplats för båtbranschen behövde tydligare SEO-strategi för att synas på relevanta söktermer kring båtköp och yachting i Sverige.",
    solution:
      "Pågående SEO-arbete: keyword-research, technical audit, on-page-optimering, schema-markup och content-roadmap.",
  },
  {
    slug: "solcellsofferter",
    evidence: { month: "november 2026", fact: "702 visningar av just denna casebeskrivning i Google Sök under rapportperioden maj–november, enligt Aurora Medias Search Console. Siffran gäller auroramedia.se." },
    name: "Solcellsofferter.se",
    domain: "solcellsofferter.se",
    category: "seo",
    type: "SEO-uppdrag",
    status: "live",
    tagline: "SEO för svensk solcellsmarknadsplats.",
    taglineEn: "SEO for Swedish solar panel marketplace.",
    description:
      "SEO-strategi och content för marknadsplats inom solcellsinstallationer i Sverige. Keyword research, on-page och technical SEO.",
    descriptionEn:
      "SEO strategy and content for Swedish solar panel installation marketplace. Keyword research, on-page and technical SEO.",
    stack: ["SEO", "Content", "Keyword research", "Link building"],
    url: "https://solcellsofferter.se",
    featured: false,
    order: 9,
    shortLabel: "SEO · ENERGI",
    problem:
      "Konkurrensutsatt marknad för solcellsofferter där toppositioner i Google avgör volymen kvalificerade leads.",
    solution:
      "Strukturerat SEO-arbete: keyword-mapping per region, on-page-optimering, technical SEO och länkstrategi.",
  },
  {
    slug: "minandel",
    evidence: { month: "april 2026", fact: "1 integration mot ATG för automatisk uppdatering av lopp och resultat ingick i leveransen." },
    name: "Minandel.se",
    domain: "minandel.se",
    category: "development",
    type: "Utvecklingsuppdrag",
    status: "live",
    tagline: "Travresultat och analyser i ett eget WordPress-tema.",
    taglineEn: "Harness racing results and analysis in a custom WordPress theme.",
    description:
      "Minandel samlar resultat, analyser och statistik om trav. Tidigare V85-omgångar finns kvar i arkivet.",
    descriptionEn:
      "Minandel brings together harness racing results, analysis and statistics, including an archive of past V85 races.",
    stack: ["WordPress", "Custom theme", "V85 API", "PHP", "Schema.org"],
    url: "https://minandel.se",
    featured: false,
    order: 10,
    shortLabel: "UTVECKLING · TRAV",
    problem:
      "Travtipsare behövde en plattform för att publicera V85-system, analyser och statistik – med automatisk hämtning av lopp och resultat från ATG.",
    solution:
      "Byggde custom WordPress-tema med API-integration mot ATG:s travbanor. Automatisk uppdatering av lopp, custom post types för spelsystem och statistik.",
  },
];

export const CATEGORY_LABEL: Record<PortfolioCategory, string> = {
  saas: "SaaS",
  seo: "SEO",
  development: "Utveckling",
  marketing: "Marknadsföring",
};

export const STATUS_LABEL: Record<PortfolioStatus, string> = {
  live: "Live",
  pågående: "Pågående",
  beta: "Beta",
  planerad: "Planerad",
};

/** HSL-tokens som mappar mot index.css. Färgerna är subtila men igenkännbara. */
export const CATEGORY_BADGE: Record<PortfolioCategory, string> = {
  saas: "bg-primary/10 text-primary border-primary/30",
  seo: "bg-[hsl(28_85%_55%)]/10 text-[hsl(28_70%_45%)] border-[hsl(28_70%_45%)]/30",
  development: "bg-[hsl(210_75%_55%)]/10 text-[hsl(210_70%_45%)] border-[hsl(210_70%_45%)]/30",
  marketing: "bg-[hsl(270_60%_60%)]/10 text-[hsl(270_55%_50%)] border-[hsl(270_55%_50%)]/30",
};

export const STATUS_DOT: Record<PortfolioStatus, string> = {
  live: "bg-[hsl(154_44%_45%)]",
  pågående: "bg-[hsl(45_90%_55%)]",
  beta: "bg-[hsl(210_75%_55%)]",
  planerad: "bg-muted-foreground/50",
};

export const isPortfolioDraft = (item: PortfolioItem) =>
  Boolean(item.draft || item.noindex);

export const getPublicPortfolio = () => PORTFOLIO.filter((p) => !isPortfolioDraft(p));

export const getPortfolioBySlug = (slug: string) =>
  PORTFOLIO.find((p) => p.slug === slug);

export const getLocalizedTagline = (item: PortfolioItem, lang: "sv" | "en") =>
  lang === "en" ? item.taglineEn : item.tagline;

export const getLocalizedDescription = (item: PortfolioItem, lang: "sv" | "en") =>
  lang === "en" ? item.descriptionEn : item.description;

export const getRelatedPortfolio = (slug: string, count = 3) => {
  const current = getPortfolioBySlug(slug);
  if (!current) return [];
  // Draft/noindex cases stay off related rails on public pages.
  const pool = PORTFOLIO.filter((p) => p.slug !== slug && !isPortfolioDraft(p));
  const preferred =
    slug === "bergs-slussar-stayboost"
      ? pool.filter((p) => p.slug === "goglamping-sweden")
      : [];
  const sameCat = pool.filter(
    (p) => p.category === current.category && !preferred.includes(p),
  );
  const others = pool.filter(
    (p) => p.category !== current.category && !preferred.includes(p),
  );
  return [...preferred, ...sameCat, ...others].slice(0, count);
};
