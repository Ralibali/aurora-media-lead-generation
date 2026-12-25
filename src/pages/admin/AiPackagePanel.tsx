import { useState } from "react";
import { aiPackages, packagePrice, type AiPackage } from "../../../supabase/functions/_shared/aiPackages";
import { adminFetch } from "@/lib/adminClient";
import { checkProductFile, checkReviewedFile } from "@/lib/productDelivery";

type Lead = { id: string; source: string; email: string; paket?: string; };
const action = "rounded-lg border border-slate-400 px-3 py-2 text-sm disabled:opacity-50";
const field = "mt-1 w-full rounded-md border border-slate-400 p-2 text-sm text-slate-900 bg-white";

function download(name: string, text: string) {
  const blob = new Blob(["\uFEFF", text], {type: name.endsWith(".csv") ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8"});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

export function AiPackagePanel({lead}: {lead: Lead}) {
  const item = aiPackages.find(p => lead.paket === "AI-paket / " + p.id);
  if (!item || lead.source !== "kontakt") return null;
  return <section className="my-6 rounded-xl border border-slate-300 bg-white p-4 text-slate-900" aria-label="Leverans av AI-paket">
    <h3 className="font-bold">{item.name} · {packagePrice(item)} exkl. moms</h3>
    <p className="my-2 text-sm">Förfrågan {lead.id.slice(0,8).toUpperCase()} · Kontrollera avtal och betalning separat. Kundens formulärtext är inte ett betalningskvitto.</p>
    <p className="my-2 text-sm">{item.review}</p>
    <details className="mt-4"><summary className="cursor-pointer font-semibold">Förbered leverans</summary>
      <p className="my-2 text-sm">Använd bara godkänt, avidentifierat material. Utkastet hålls i den här vyn och försvinner när den stängs. Inget skickas till kund.</p>
      {item.count ? <ProductSheet limit={item.count}/> : <WorkSheet item={item}/>}
    </details>
    {!item.monthly && /@example\.test$/i.test(lead.email) && <TestCheckout id={lead.id} item={item}/>}
  </section>;
}

function ProductSheet({limit}: {limit: number}) {
  const [source, setSource] = useState("");
  const [result, setResult] = useState("");
  const [approved, setApproved] = useState(false);
  const template = "artikelnummer;underlag;titel;beskrivning;metatext";
  const draft = checkProductFile(source,limit);
  const reviewed = checkReviewedFile(source,result,limit);
  return <div className="space-y-3">
    <button className={action} onClick={() => download("produktmall.csv", template+"\r\n")}>Hämta CSV-mall</button>
    <label className="block text-sm">Original från leverantören med artikelnummer och faktaunderlag
      <textarea className={field} rows={4} maxLength={500000} placeholder={template+"\nT101;Termos i stål, 500 ml;;;"}
        value={source} onChange={e=>{setSource(e.target.value); setApproved(false);}}/></label>
    {source && <p className="text-sm" role="status">{draft.prompt ? draft.count + " av " + limit + " artiklar" : draft.error}</p>}
    <button className={action} disabled={!draft.prompt} onClick={()=>download("skrivunderlag.txt", draft.prompt)}>Hämta skrivinstruktion och produktfakta</button>
    <label className="block text-sm">Färdig text i samma fem kolumner och ordning
      <textarea className={field} value={result} maxLength={500000} rows={5} onChange={e=>{setResult(e.target.value);setApproved(false);}}/></label>
    {result && <p className="text-sm" role="status">{reviewed.error || reviewed.count + " rader stämmer med originalet."}</p>}
    <label className="block text-sm"><input type="checkbox" checked={approved} disabled={!reviewed.csv} onChange={e=>setApproved(e.target.checked)}/> Jag har kontrollerat alla påståenden och formatet mot original och butik.</label>
    <button className={action} disabled={!approved || !reviewed.csv} onClick={()=>download("produkttexter.csv",reviewed.csv)}>Hämta granskad importfil</button>
  </div>;
}

function WorkSheet({item}: {item: AiPackage}) {
  const [rows,setRows] = useState(() => Array<string>(item.id === "seo" ? 5 : 1).fill(""));
  const [approved,setApproved] = useState(false);
  const complete = rows.every(row=>row.trim().length >= 30) && new Set(rows.map(r=>r.trim())).size === rows.length;
  return <div className="space-y-3">
    {rows.map((row,i)=><label key={i} className="block text-sm">{item.id === "seo" ? `Prioritet ${i+1} · URL, observation, åtgärd och nytt textförslag` : "Leverans med datum, källor och nästa steg"}
      <textarea className={field} rows={4} value={row} onChange={e=>{setRows(rows.map((s,k)=>k===i?e.target.value:s));setApproved(false);}}/></label>)}
    <p className="text-sm">Minst 30 tecken per fält. Varje punkt ska vara unik.</p>
    <label className="block text-sm"><input type="checkbox" checked={approved} disabled={!complete} onChange={e=>setApproved(e.target.checked)}/> Jag har kontrollerat fakta, källor och omfattning.</label>
    <button className={action} disabled={!complete || !approved} onClick={()=>download(item.id+".txt", [item.name,...rows.map((row,i)=>`${i+1}. ${row.trim()}`)].join("\n\n"))}>Hämta granskad text</button>
  </div>;
}

function TestCheckout({ id, item }: {id: string; item: AiPackage}) {
  const [session,setSession] = useState<{id:string;url:string}>();
  const [loading,setLoading] = useState(false);
  const [status,setStatus] = useState("");
  const request = async () => {
    if (loading) return;
    setLoading(true); setStatus("");
    try {
      const body = {action:session?"verify":"checkout",leadId:id,packageId:item.id,sessionId:session?.id};
      const data = await adminFetch("admin-ai-paket",{method:"POST",body:JSON.stringify(body)});
      if (data?.ok !== true) throw new Error();
      if (session) setStatus(data.paid === true ? "Testbetalning verifierad. Ingen riktig betalning." : "Ingen testbetalning verifierad.");
      else {
        const url = new URL(data.url);
        if (!/^cs_test_[a-z0-9]+$/i.test(data.sessionId) || url.origin !== "https://checkout.stripe.com" ||
          url.pathname !== "/c/pay/"+data.sessionId || url.username || url.password) throw new Error();
        setSession({id:data.sessionId,url:url.href});
      }
    } catch { setStatus("Testkassan kunde inte bekräftas. Kontrollera funktion och testnyckel."); }
    finally { setLoading(false); }
  };
  return <details className="mt-4 text-sm">
    <summary className="cursor-pointer">Stripe · endast testdata</summary>
    <p className="my-2">Använd endast för en fiktiv förfrågan. Testet ändrar ingen kundstatus.</p>
    <button className={action} disabled={loading} onClick={request}>{session?"Kontrollera testbetalning":"Skapa testlänk"}</button>
    {session && <a className="ml-3 underline" href={session.url} target="_blank" rel="noopener noreferrer">Öppna testkassa</a>}
    <p role="status">{status}</p>
  </details>;
}
