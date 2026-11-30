import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import NordicLayout from "@/components/nordic/NordicLayout";
import { SEO, buildBreadcrumbSchema, faqSchema, type Question, SITE_URL } from "@/components/SEO";

interface Guide {
  path: string;
  title: string;
  description: string;
  intro: string;
  sections: { title: string; body: ReactNode }[];
  questions: Question[];
}

export default function ServiceGuide({ path, title, description, intro, sections, questions }: Guide) {
  return <NordicLayout>
    <SEO title={title} description={description} canonical={path} jsonLd={[
      { "@context": "https://schema.org", "@type": "Service", name: title, url: SITE_URL + path, provider: { "@id": SITE_URL + "/#organization" } },
      buildBreadcrumbSchema([{ name: "Hem", url: "/" }, { name: "Tjänster", url: "/tjanster" }, { name: title, url: path }]),
      faqSchema(questions),
    ]} />
    <section className="page-hero"><div className="wrap">
      <h1 className="hero-line">{title}</h1>
      <p className="lead" style={{ maxWidth: "64ch", marginBlock: 24 }}>{intro}</p>
      <Link className="btn btn-moss" to="/kontakt">Beskriv ert projekt</Link>
    </div></section>
    {sections.map(section => <section key={section.title} className="section"><div className="wrap">
      <h2 className="h2">{section.title}</h2>
      <div className="service-prose">{section.body}</div>
    </div></section>)}
    <section className="section"><div className="wrap">
      <h2 className="h2">Vanliga frågor</h2>
      <dl className="service-prose">{questions.map(({ q, a }) => <div key={q}><dt><strong>{q}</strong></dt><dd>{a}</dd></div>)}</dl>
      <Link className="btn btn-ghost" to="/kontakt">Kontakta Aurora Media</Link>
    </div></section>
  </NordicLayout>;
}
