import { Link } from "react-router-dom";
import { serviceCases, serviceGuides } from "@/data/serviceGuides";

type Props = { service: keyof typeof serviceGuides };

export default function ServiceDetails({ service }: Props) {
  const guide = serviceGuides[service];
  return <div className="wrap">
    <section><h2>{guide.heading}</h2>
      <div className="service-prose">{guide.paragraphs.map(text => <p key={text}>{text}</p>)}</div>
    </section>
    <section><h2>{guide.review}</h2>
      <ul className="service-prose">{guide.checks.map(text => <li key={text}>{text}</li>)}</ul>
    </section>
    <section><h2>Exempel från våra projekt</h2>
      <div className="service-prose">{guide.examples.map(key => {
        const project = serviceCases[key];
        return <div key={key}><h3><Link to={project.path}>{project.name}</Link></h3><p>{project.text}</p></div>;
      })}</div>
    </section>
    <section><h2>Pris och omfattning</h2><div className="service-prose">
      <p>{guide.pricing}</p>
      <p><Link to="/kontakt">Be om ett pris för ert uppdrag</Link></p>
    </div></section>
  </div>;
}
