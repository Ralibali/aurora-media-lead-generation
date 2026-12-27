import { useState } from "react";
import { Check, Copy, Heart, RotateCw } from "lucide-react";
import { feelings, steps, type Choice, type Encouragement } from "./companion";
import { Sheet } from "./ui";

const sections = ["Lite pepp", "Landa", "Prata med någon"] as const;
const pause = [
  "När du är på en trygg plats och kan ta en paus, känn en stund hur fötterna vilar mot marken.",
  "Låt blicken vila på något nära dig. Lägg märke till en färg eller form du tycker om.",
  "Hur är det med dig nu? Du behöver inte känna på något särskilt sätt. Vill du vila lite till eller höra av dig till någon?",
];
const messages = [
  "Hej, jag har det lite tungt just nu. Har du tid att prata en stund? Det räcker fint att du lyssnar.",
  "Hej, jag skulle gärna ha lite sällskap. Vill du ta en kaffe eller en kort promenad någon dag?",
  "Hej, jag vet inte riktigt hur jag ska börja. Skulle du kunna ringa när du får en stund?",
];

function Contact() {
  const [index, setIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(messages[index]); setNotice("Kopierat. Klistra in och ändra som du vill innan du skickar."); }
    catch { setNotice("Markera texten och välj Kopiera."); }
  };
  return <>
    <p>Vem brukar det kännas tryggt att prata med? Om det är svårt att hitta orden kan du låna de här.</p>
    <p className="kind-note" aria-live="polite">{messages[index]}</p>
    <button type="button" className="primary" onClick={copy}><Copy size={18}/> Kopiera texten</button>
    <button type="button" className="quiet" onClick={() => { setNotice(""); setIndex((index + 1) % messages.length); }}>Annan formulering</button>
    <p role="status" className="hint">{notice || "Inget skickas från appen."}</p>
  </>;
}

/** Open day and night. The numbers can be called with one tap. */
export function HelpNote() {
  return <div className="notice help-note" role="alert">
    <p>Det du skriver låter väldigt tungt. Du behöver inte bära det själv.</p>
    <p>Är det fara för ditt liv, ring <a href="tel:112">112</a>. Självmordslinjen svarar dygnet runt på <a href="tel:90101">90101</a>. På <a href="tel:1177">1177</a> får du hjälp att hitta vård.</p>
  </div>;
}

export function Support({ guide, choice, day, save, close }: {
  guide: Encouragement; choice: Choice | null; day: string; save: (c: Choice | null) => void; close: () => void;
}) {
  const [section, setSection] = useState<typeof sections[number]>("Lite pepp");
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(0);
  const [feeling, setFeeling] = useState<typeof feelings[number] | null>(null);
  const choices = (feeling?.ideas ?? guide.suggestions).filter(s => s !== choice?.step);
  const step = choices[index % choices.length];
  const finish = (c: Choice | null) => { save(c); close(); };
  return <Sheet title="En stund för mig" onClose={close}>
    <div className="meal-chips care-tabs">{sections.map(s =>
      <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)}>{s}</button>)}</div>
    <div className="care-body">
      {section === "Lite pepp" && <>
        <div className="care-feelings">
          <p>Vad tar mest plats just nu?</p>
          <div className="meal-chips care-tabs">{feelings.map(f =>
            <button type="button" key={f.name} aria-pressed={feeling === f} onClick={() => {
              setFeeling(feeling === f ? null : f); setIndex(0);
            }}>{f.name}</button>)}</div>
          <small>Frivilligt. Känslan sparas inte.</small>
        </div>
        <p className="care-greeting" aria-live="polite">{feeling?.words ?? guide.words}</p>
        <div className="kind-note" aria-live="polite">
          <strong><Heart size={17}/> {choice ? "Ett annat förslag" : "Ett litet steg, om du vill"}</strong>
          <p>{steps[step]}</p>
          <button type="button" className="quiet" onClick={() => setIndex(index + 1)}><RotateCw size={15}/> Annat förslag</button>
        </div>
        <button type="button" className="primary" onClick={() => finish({ day, step, done: false })}>
          <Check size={18}/> {choice ? "Byt mitt steg" : "Det vill jag göra"}</button>
        <button type="button" className="quiet" onClick={() => finish(null)}>{choice ? "Ta bort mitt steg" : "Bara pepp räcker"}</button>
      </>}
      {section === "Landa" && <>
        <p className="care-greeting" aria-live="polite">{pause[count]}</p>
        <p className="hint">Ta den tid du vill. Du kan avsluta när som helst.</p>
        {count < pause.length - 1
          ? <button type="button" className="primary" onClick={() => setCount(count + 1)}>Nästa när jag vill</button>
          : <button type="button" className="primary" onClick={() => setSection("Prata med någon")}>Hjälp mig hitta orden</button>}
        <button type="button" className="quiet" onClick={close}>Det räcker så här</button>
      </>}
      {section === "Prata med någon" && <Contact/>}
    </div>
    <aside className="care-help">
      {(guide.low || section === "Prata med någon") && <p>{guide.repeated ?
        "När flera dagar känns tunga kan du också få stöd på vårdcentralen. Du behöver inte vänta tills det blir värre." :
        "Om du mår dåligt kan du få stöd på vårdcentralen."}</p>}
      <a href={feeling?.name === "Oro" ? "https://www.1177.se/liv--halsa/psykisk-halsa/att-vara-orolig/" :
        "https://www.1177.se/liv--halsa/psykisk-halsa/att-ma-daligt/"} target="_blank" rel="noreferrer">Fler råd och vägar till stöd hos 1177</a>
    </aside>
  </Sheet>;
}
