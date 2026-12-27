import { SEO, buildBreadcrumbSchema, SITE_URL } from "@/components/SEO";
import NotFound from "./NotFound";
import { Link, useParams } from "react-router-dom";
import NordicLayout from "@/components/nordic/NordicLayout";
import {
  getPortfolioBySlug, getRelatedPortfolio, isPortfolioDraft,
  CATEGORY_LABEL, STATUS_LABEL,
} from "@/data/portfolio";
import { CASE_SERVICE_LINKS } from "@/data/serviceNotes";

const CasePage = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const project = getPortfolioBySlug(slug);



  if (!project) return <NotFound />;

  const path = "/arbete/" + project.slug;
  const related = getRelatedPortfolio(project.slug, 3);
  const service = CASE_SERVICE_LINKS[project.slug];

  return (
    <NordicLayout>
      <SEO title={project.name + " – Case | Aurora Media"} description={project.description} canonical={path} noindex={isPortfolioDraft(project)} ogType="article"
        jsonLd={isPortfolioDraft(project) ? [] : [
          { "@context": "https://schema.org", "@type": "CreativeWork", name: project.name, url: SITE_URL + path, description: project.description, creator: { "@id": SITE_URL + "/#organization" }, keywords: project.stack.join(", ") },
          buildBreadcrumbSchema([{ name: "Hem", url: "/" }, { name: "Arbete", url: "/arbete" }, { name: project.name, url: path }]),
        ]} />
      <div style={{ paddingTop: "clamp(110px,14vw,150px)" }}>
        {/* Back */}
        <div className="wrap" style={{ paddingBottom: 20 }}>
          <Link to="/arbete" className="mono" style={{ color: "var(--bone-mute)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>
            ← Tillbaka till arbete
          </Link>
        </div>

        {/* Hero */}
        <section className="wrap section-pad-sm" style={{ paddingTop: 0 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 22, flexWrap: "wrap" }}>
            {isPortfolioDraft(project) && (
              <span className="chip" style={{ color: "var(--moss)", borderColor: "var(--moss)" }}>UTKAST</span>
            )}
            <span className="chip">{CATEGORY_LABEL[project.category]}</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <span className={`dot ${project.status === "live" ? "live" : ""}`} />
              <span className="mono" style={{ color: "var(--bone-mute)" }}>{STATUS_LABEL[project.status]}</span>
            </span>
          </div>
          {isPortfolioDraft(project) && (
            <p className="mono" style={{ marginBottom: 18, color: "var(--moss)" }}>
              Utkast. Inte indexerat. Inte publicerat. Timmar sparade är inte mätta.
            </p>
          )}

          <h1 className="hero-line" style={{ maxWidth: 820, marginBottom: 18 }}>{project.name}</h1>
          <p className="lead" style={{ marginBottom: 28 }}>{project.tagline}</p>

          <a href={project.url} target="_blank" rel="noreferrer" className="btn btn-moss">
            Besök {project.domain} <span className="a">↗</span>
          </a>
        </section>

        {project.slug === "bergs-slussar-stayboost" ? (
          <section className="wrap section-pad-sm prose-section" aria-labelledby="tent-booking-title">
            <h2 id="tent-booking-title">Från tältval till lediga datum</h2>
            <p className="prose">I december 2026 testade vi att välja Naturkärnan på mobilen. Bilderna visar vad gästen såg direkt efter trycket på ”Se lediga datum”.</p>
            <div className="tent-booking-comparison">
              <figure>
                <figcaption><strong>Före</strong> Alla tre tält ledde till samma bokningssida.</figcaption>
                <img src="/portfolio/naturkarnan-fore.webp" alt="Bokningssidans inledning med knappen Se lediga datum." width="390" height="760" loading="lazy" />
              </figure>
              <figure>
                <figcaption><strong>Efter</strong> Naturkärnan följer med in i kalendern.</figcaption>
                <img src="/portfolio/naturkarnan-efter.webp" alt="Den inbäddade bokningen med Naturkärnan vald." width="390" height="760" loading="lazy" />
              </figure>
            </div>
          </section>
        ) : (
          <section className="wrap section-pad-sm" style={{ paddingTop: 0 }}>
            <div className="browser-frame">
              <div className="browser-bar">
                {[1, 2, 3].map((n) => <i key={n} />)}
                <span className="url">{project.domain}</span>
              </div>
              {project.screenshot ? (
                <img
                  src={project.screenshot}
                  alt={`Skärmavbild av ${project.name}`}
                  style={{ width: "100%", display: "block", aspectRatio: "16/10", objectFit: "cover" }}
                  loading="lazy"
                />
              ) : (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", aspectRatio: "16/10", background: "rgba(233,228,214,0.01)" }}>
                  <div style={{ textAlign: "center" }}>
                    <p className="eyebrow" style={{ marginBottom: 14 }}>preview</p>
                    <p style={{ fontFamily: "var(--font-display)", fontStyle: "italic", color: "var(--bone-mute)", fontSize: "clamp(28px,5vw,52px)" }}>
                      {project.domain}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Content */}
        <section className="wrap section-pad-sm">
          <div className="article-grid">
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                { label: "Problemet", content: project.problem },
                { label: "Vad vi byggde", content: project.solution },
                { label: "Lärdomar", content: project.lessons, links: project.lessonLinks },
              ].filter((s) => s.content).map((s) => (
                <div key={s.label} className="prose-section" style={{ paddingBottom: 28, borderBottom: "1px solid var(--hair)" }}>
                  <h2 className="kicker" style={{ marginBottom: 12 }}>{s.label}</h2>
                  <p className="prose">{s.content}</p>
                  {s.links?.map(link => (
                    <p key={link.path}><Link className="text-link" to={link.path}>{link.label}</Link></p>
                  ))}
                </div>
              ))}
              {project.slug === "bergs-slussar-stayboost" && (
                <div className="prose-section">
                  <h2 className="kicker" style={{ marginBottom: 12 }}>Vill ni automatisera ert gästflöde?</h2>
                  <p className="prose">I Aurora AI Ops börjar vi med ett arbetsmoment som ni sköter för hand, till exempel att sammanställa gästernas tillval före ankomst.</p>
                  <p><a className="text-link" href="/priser#aurora-ai-ops">Se vad som ingår i Aurora AI Ops</a></p>
                  <p><Link className="text-link" to="/oppna-siffror">Se mätunderlaget från vår glamping</Link></p>
                </div>
              )}
            </div>

            {/* Meta sidebar */}
            <aside style={{ alignSelf: "start" }}>
              <div className="case-meta" style={{ position: "sticky", top: 96 }}>
                {project.evidence && <div className="case-meta-block">
                  <h2 className="kicker">Underlag per {project.evidence.month}</h2>
                  <p className="body" style={{ marginTop: 12 }}>{project.evidence.fact}</p>
                </div>}
                {project.buildTime && (
                  <div className="case-meta-block">
                    <p className="kicker" style={{ marginBottom: 8 }}>leveranstid</p>
                    <p style={{ fontFamily: "var(--font-display)", fontStyle: "italic", color: "var(--bone)", fontSize: 24 }}>
                      {project.buildTime}
                    </p>
                  </div>
                )}

                {project.results && project.results.length > 0 && (
                  <div className="case-meta-block">
                    <p className="kicker" style={{ marginBottom: 12 }}>resultat</p>
                    {project.results.map((r) => (
                      <div key={r.label} style={{ marginBottom: 12 }}>
                        <span className="stat-num" style={{ fontSize: r.value.length <= 6 ? "1.8rem" : "1.4rem" }}>{r.value}</span>
                        <p className="mono" style={{ color: "var(--bone-mute)", marginTop: 4 }}>{r.label}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="case-meta-block">
                  <p className="kicker" style={{ marginBottom: 12 }}>teknisk stack</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {project.stack.map((t) => (
                      <span key={t} className="chip chip-mute">{t}</span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="kicker" style={{ marginBottom: 8 }}>live på</p>
                  <a href={project.url} target="_blank" rel="noreferrer" className="text-link mono">
                    {project.domain} ↗
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Related */}
        {related.length > 0 && (
          <section className="section-pad-sm divide-top">
            <div className="wrap">
              <p className="kicker" style={{ marginBottom: 22 }}>andra projekt</p>
              <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))" }}>
                {related.map((r) => (
                  <Link key={r.slug} to={`/arbete/${r.slug}`} className="surface surface-pad">
                    <span className="chip" style={{ marginBottom: 10 }}>{CATEGORY_LABEL[r.category]}</span>
                    <p style={{ fontFamily: "var(--font-mono)", fontSize: 17, color: "var(--bone)", lineHeight: 1.25, marginTop: 8 }}>{r.name}</p>
                    <p className="body" style={{ fontSize: 13, marginTop: 6 }}>{r.tagline}</p>
                    <p className="mono" style={{ color: "var(--moss)", marginTop: 16 }}>Läs caset ↗</p>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Footer CTA */}
        <section className="cta-band">
          <div className="wrap" style={{ position: "relative", zIndex: 1 }}>
            <p className="mono" style={{ marginBottom: 18 }}>nästa steg</p>
            <h2 className="h2" style={{ maxWidth: 760, marginBottom: 28 }}>
              Vill ni ha ett liknande projekt <span className="it">byggt?</span>
            </h2>
            <Link to="/kontakt" className="btn btn-moss">
              Begär offert <span className="a">→</span>
            </Link>
            {service && <p style={{ marginTop: 22 }}><Link to={service.to} className="text-link">{service.label}</Link></p>}
          </div>
        </section>
      </div>
    </NordicLayout>
  );
};

export default CasePage;
