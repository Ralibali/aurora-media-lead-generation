import {useCallback,useEffect,useRef,useState, type ReactNode} from "react";
import {Copy,Download,Pencil,Plus,ArrowUpRight,Bell,Box,Check,Cog,FileClock,ListOrdered,PackagePlus,RefreshCw,Search,ShoppingBag,Truck} from "lucide-react";
import AdminShell,{adminFetch} from "./AdminShell";
import PurchaseCartPanel,{PurchaseChoice,PurchaseQuantity} from "./PurchaseCartPanel";
import {emptyPurchaseCart,purchaseItem,supplierProductUrl,type PurchaseCart} from "./purchasingCart";
import "./butiker.css";
import "./shopWorkspace.css";

const shops={hons:["Hönsgården","honsgarden.se"],odling:["Odlingsdagboken","odlingsdagboken.com"],agility:["AgilityManager","agilitymanager.se"]};
type Channel=keyof typeof shops;
type Settings={phone?:string;returns?:string;notice?:string;dataReviewed?:boolean;opened:boolean;shipping:number;free:number;email:string;seller:string;reg:string;address:string;delivery:string;terms:string;privacy:string;hero:string;cover:string;intro:string;reviewed:boolean};
type Product={maker?:string;responsible?:string;identifier?:string;safety?:string;compliance?:boolean;draftRef?:string;sku:string;group:string;variant:string;name:string;category:string;price_ore:number|null;stock:number|null;active:boolean;threshold:number;images:string[];cost:number|null;mode:string;lead:string;featured:boolean;related:string[];vat:number|null;description:string;production:string;prompt:string;supplier:string;sort_order:number};
type Order={withdrawals?:{at:number;name:string;message:string}[];checkoutMode?:string;id:string;customer?:string;name:string;email:string;address?:Record<string,string>;items:{name:string;quantity:number;variant:string;text:string;mode:string;price:number;sku:string;extra:boolean}[];status:string;total:number;refunded:number;note:string;tracking:string;shipping:number;paidAt:number;created:number;restocked:boolean;request?:{at:number;message:string}};
type Result={previews?:Record<string,string>;mailReady?:boolean;clientReady?:boolean;waiting?:{id:string;kind:string}[];drafts?:Draft[];revision:number;catalog:{products:Product[];settings:Settings};orders:{number:number;body:Order}[];count:number;log:{event:string;revision:number;actor:string;at:string;entity:string}[];totals:{orders:number;gross:number;cost:number;refunds:number;extras:number;open:number};totalsScope?:"test"|"live"|"all";mode:"off"|"test"|"live"};
const labels:Record<string,string>={reserved:"Reserverad",expired:"Utgången",paid:"Betald",making:"Tillverkas",packing:"Packas",sent:"Skickad",done:"Slutförd",return:"Retur",review:"Kontroll",refunded:"Återbetald",
  import_catalog:"Sortimentsimport",stage_inventory:"Lagerimport",product:"Produkt",checkout:"Kassa",reserve:"Reservation",note:"Anteckning",open:"Öppen",closed:"Stängd",refund:"Återbetalning",restock:"Återlagt"};
const stages:Record<string,string[]>={paid:["making","packing","review"],making:["packing","review"],packing:["sent","review"],sent:["done","return","review"],done:["return"],return:["review","done"],review:["packing","making","return","done"]};
const methods:Record<string,string>={stock:"Lagervara",supplier:"Beställningsvara",print:"Egen tillverkning / 3D"};
const tabs=[["Sortiment",ShoppingBag],["Lager",Box],["Order",ListOrdered],["Produktion",Truck],["Returer",RefreshCw],["Inställningar",Cog],["Historik",FileClock],["Produktutkast",PackagePlus],["Inköp",Bell]] as const;
const sek=(n:number)=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:2,minimumFractionDigits:0}).format(n/100);
const date=(v:number|string)=>new Date(v).toLocaleString("sv-SE",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Stockholm"});
const kr=(s:FormDataEntryValue|null)=>Math.round(Number(s)*100);
const blank:Product={sku:"",group:"",variant:"",name:"",category:"",price_ore:0,cost:0,vat:25,stock:0,threshold:3,mode:"stock",lead:"",images:[],featured:false,active:false,related:[],description:"",prompt:"",production:"",supplier:"",sort_order:0};
function Field({label,children}:{label:string;children:ReactNode}){return <label className="am-field">{label}{children}</label>;}
type Draft = {
  title:string; category:string; description:string; external_id:string;
  metadata:{
    channel?:Channel;publication_status?:string;review_ref?:string;complements?:string[];ean?:string;supplier:string; platform:string; internal_source_url:string|null; variant?:string; supplier_sku?:string;
    status:"research"|"pending_source_check"; pack_contents?:string; facts_to_verify:string[];
    assortment_recommendation:string; possible_cross_listing?:{id:string;candidate_refs:string[]};
    internal_image_reference?:string;exact_variant_confirmed?:boolean;image_rights_confirmed?:boolean;proposed_alt_sv?:string;
    procurement_priority?:number; supplier_status?:string; brand?:string|null;
    wholesale_snapshot:{currency?:"DKK"|"EUR"|"SEK";price_basis?:string;ceiling_sek?:number;room_sek?:number;reference_sek?:number;displayed_price:number|null;brand_order_minimum:number|null;observed_on:string;
      sales_units_per_case_if_known:number|null;note_sv:string|null};
  };
};

function buyingUrl(d?:Draft){
  return supplierProductUrl(d);
}
type Snapshot=Draft["metadata"]["wholesale_snapshot"];
function referencePrice(w:Snapshot,amount:number|null){
  if(amount==null)return "Saknas";
  if(!w.currency)return new Intl.NumberFormat("sv-SE",{maximumFractionDigits:2}).format(amount)+" · valuta saknas";
  if(w.currency==="SEK")return sek(Math.round(amount*100));
  if(!["DKK","EUR"].includes(w.currency))return "Kontrollera valuta";
  return new Intl.NumberFormat("sv-SE",{minimumFractionDigits:2,maximumFractionDigits:2}).format(amount)+" "+w.currency;
}
const isOver=(w?:Snapshot)=>w?.room_sek!=null&&w.room_sek<0;
function PurchaseInfo({d}:{d:Draft}){
  const m=d.metadata,w=m.wholesale_snapshot;
  if(!m.procurement_priority)return null;
  const u=m.internal_image_reference;
  const image=u&&((m.platform==="America A/S"&&/^https:\/\/shop85311\.sfstatic\.io\/upload_dir\/shop\/(?:fjerkrae\/)?_thumbs\/[a-z0-9._-]+\.(?:png|webp|jpe?g)$/i.test(u))||
    (m.platform==="HEKA"&&/^https:\/\/www\.heka-brutgeraete\.de\/cdn\/shop\/(?:products|files)\/[a-z0-9._-]+\.(?:png|webp|jpe?g)\?v=\d+$/i.test(u)))?u:"";
  return <div className="am-buy-info">
    <strong>{m.assortment_recommendation}{m.brand?" · "+m.brand:""}</strong>
    {m.procurement_priority===4&&<small className="am-red">Avvakta · slut hos leverantören vid kontrollen</small>}
    {m.platform==="America A/S"&&<small>Sverigeorder via mejl. Begär fraktoffert.</small>}
    {w.ceiling_sek!=null&&<small>Inköpstak inkl. inleverans {sek(Math.round(100*w.ceiling_sek))}</small>}
    {w.room_sek!=null&&<small className={isOver(w)?"am-red":""}>{isOver(w)?"Över tak före frakt med ":"Kvar till tak före frakt "}{sek(Math.round(100*Math.abs(w.room_sek)))}</small>}
    {image&&<a href={image} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Granska bildreferens <ArrowUpRight size={14}/></a>}
    {(!m.image_rights_confirmed||!m.exact_variant_confirmed)&&<small>Bildrätt och exakt variant behöver bekräftas.</small>}
  </div>;
}
const needsStock=(p:Product)=>p.mode==="stock"&&p.active&&p.stock!==null&&p.stock<=p.threshold;
const waitingForCount=(p:Product)=>p.mode==="stock"&&p.stock===null;
function Supplier({p,d,full=false}:{p?:Product;d?:Draft;full?:boolean}){
  if(!p||p.mode==="print")return null;
  const m=d?.metadata;
  const url=buyingUrl(d);
  const attention=m?.status==="research"||m?.possible_cross_listing||m?.procurement_priority;
  const vendor=m?.supplier||p.supplier;
  const pack=m?.wholesale_snapshot.sales_units_per_case_if_known;
  const minimum=m?.wholesale_snapshot.brand_order_minimum;
  const label=attention?"Granska hos ":"Beställ hos ";
  return <div className="am-source">
    {full&&<small>{[vendor,m?.supplier_sku&&"Art.nr "+m.supplier_sku,m?.ean&&"EAN "+m.ean].filter(Boolean).join(" · ")}</small>}
    {full&&<small>{[pack&&pack+" per kolli",minimum&&"Minimiorder för märket "+referencePrice(m!.wholesale_snapshot,minimum)].filter(Boolean).join(" · ")}</small>}
    {full&&d&&<PurchaseInfo d={d}/>}
    {m?.status==="research"&&<small className="am-red">Begär besked om villkor och frakt före inköp.</small>}
    {m?.possible_cross_listing&&<small className="am-red">Möjlig dubblett. Jämför variant och säljenhet.</small>}
    {url&&m?<a href={url} aria-label={label+m.platform+" · "+p.sku} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
      {label}{m.platform} <ArrowUpRight size={15}/></a>:<small>{vendor||p.sku} · Inköpslänk saknas</small>}
  </div>;
}
function Purchasing({products,sources,start,channel,cart,onCart}:{products:Product[];sources:Map<string,Draft>;start:(product:Product)=>void;channel:Channel;cart:PurchaseCart;onCart:(cart:PurchaseCart)=>void}){
  const [query,search]=useState(""),[view,choose]=useState("all"),[currency,setCurrency]=useState("");
  const pool=products.filter(p=>p.mode!=="print");
  const purchaseItems=pool.map(p=>purchaseItem(p,sources.get(p.draftRef||""),channel));
  const purchaseBySku=new Map(purchaseItems.map(item=>[item.sku,item]));
  const options:[string,string,(p:Product)=>boolean][]=[
    ["all","Alla",()=>true],["low","Fyll på",needsStock],["unknown","Saldo saknas",waitingForCount],
    ["review","Granska först",p=>{const m=sources.get(p.draftRef||"")?.metadata;return m?.status==="research"||!!m?.possible_cross_listing;}],
    ["sample","Provorder",p=>sources.get(p.draftRef||"")?.metadata.procurement_priority===1],
    ["quote","Efter offert",p=>sources.get(p.draftRef||"")?.metadata.procurement_priority===2],
    ["special","Beställningsvaror",p=>p.mode==="supplier"],
    ["hold","Avvakta",p=>sources.get(p.draftRef||"")?.metadata.procurement_priority===4],
    ["over","Över inköpstaket",p=>isOver(sources.get(p.draftRef||"")?.metadata.wholesale_snapshot)],
    ["missing","Utan länk",p=>!buyingUrl(sources.get(p.draftRef||""))]
  ];
  const rank=(p:Product)=>needsStock(p)?p.stock===0?0:1:waitingForCount(p)?2:3;
  const selected=options.find(([id])=>id===view)??options[0];
  const rows=pool.filter(selected[2]).filter(p=>!currency||(purchaseBySku.get(p.sku)?.currency||"unknown")===currency).filter(p=>{
    const m=sources.get(p.draftRef||"")?.metadata;
    return [p.sku,p.name,p.variant,p.supplier,m?.supplier,m?.brand,m?.platform,m?.ean,m?.supplier_sku].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  }).sort((a,b)=>rank(a)-rank(b)||a.supplier.localeCompare(b.supplier,"sv")||a.sku.localeCompare(b.sku,"sv"));
  return <section aria-label="Inköpslista" className="am-purchasing">
    <div className="am-purchase-heading"><h2>Inköp</h2>
      <button type="button" aria-controls="am-purchase-cart" onClick={()=>{
        const basket=document.getElementById("am-purchase-cart");basket?.focus({preventScroll:true});basket?.scrollIntoView({block:"start"});
      }}>Visa korgen ({Object.keys(cart.entries).length})</button>
    </div>
    <p>Välj artiklar och önskat antal. Kontrollera variant, prisgrund, kolli och frakt hos grossisten innan du beställer.</p>
    <div className="am-purchase-workspace"><div className="am-purchase-card">
    <header className="am-purchase-card-head"><h3>Artikelval</h3><span>{rows.length} artiklar</span></header>
    <div className="am-purchase-toolbar">
      <input className="am-grow" type="search" aria-label="Sök inköp" placeholder="Vara, leverantör eller EAN" value={query} onChange={e=>search(e.target.value)}/>
      <select aria-label="Filtrera inköp" value={view} onChange={e=>choose(e.target.value)}>
        {options.map(([id,label,test])=><option key={id} value={id}>{label} ({pool.filter(test).length})</option>)}
      </select>
      <select aria-label="Inköpsvaluta" value={currency} onChange={e=>setCurrency(e.target.value)}>
        <option value="">Alla valutor</option><option value="SEK">SEK</option><option value="EUR">EUR</option><option value="DKK">DKK</option><option value="unknown">Valuta saknas</option>
      </select>
    </div>
    {!rows.length&&<p>Inga varor i urvalet.</p>}
    {rows.map(p=>{
      const d=sources.get(p.draftRef||"");
      const w=d?.metadata.wholesale_snapshot;
      const item=purchaseBySku.get(p.sku)!;
      return <article className={"am-purchase-article"+(cart.entries[p.sku]?" am-purchase-selected":"")} key={p.sku}>
        <PurchaseChoice item={item} cart={cart} onChange={onCart}/>
        <div className="am-purchase-article-main">
          <small>{p.sku} · {p.active?"Aktiv":"Utkast"}{p.variant?" · "+p.variant:""}</small>
          <strong>{p.name}</strong>
          <div className="am-purchase-specs">
            <div><small>Varumärke · valuta</small><span>{item.brand||"Varumärke saknas"} · {item.currency||"Valuta saknas"}</span></div>
            <div><small>Lagersaldo</small><span className={needsStock(p)?"am-red":""}>{p.stock===null?(p.mode==="supplier"?"Beställningskapacitet saknas":"Saldo saknas"):p.mode==="stock"?(needsStock(p)?"Fyll på · ":"")+p.stock+" kvar · varning vid "+p.threshold:"Beställningsvara"}</span></div>
            <div><small>Säljenheter per kolli enligt underlag</small><span>{item.caseUnits??"Behöver kontrolleras"}</span></div>
            <div><small>Listpris enligt underlag</small><span>{w&&w.displayed_price!=null?<>Listpris {referencePrice(w,w.displayed_price)} {w.price_basis||"· momsgrund saknas"}</>:"Behöver kontrolleras"}</span></div>
          </div>
          <small>Källdatum: {item.observedOn||"saknas"}</small>
          <Supplier p={p} d={d} full/>
          <div className="am-purchase-article-foot"><button type="button" onClick={()=>start(p)}>Öppna artikel</button>
            <PurchaseQuantity item={item} cart={cart} onChange={onCart}/>
          </div>
        </div>
      </article>;
    })}
    </div><PurchaseCartPanel channel={channel} items={purchaseItems} cart={cart} onChange={onCart}/></div>
  </section>;
}

function awaitsCount(p:Product){
  return p.active===false&&p.mode==="stock"&&!!p.draftRef&&p.stock===null;
}
type StockLine={ref:string;external_id:string;produkt:string;antal:number;kundpris_ore:number;bilder?:string};
type CheckedLine={line:StockLine;problem:string;pair:string[]};
function readStock(text:string,rows:Draft[],products:Product[],channel:Channel):CheckedLine[]{
  let file:unknown;
  try {file=JSON.parse(text);}catch{throw new Error("Filen måste vara en lagerlista i JSON-format.");}
  if(!Array.isArray(file)||!file.length||file.length>100)throw new Error("Välj en lagerlista med 1–100 rader.");
  const seen=new Set<string>();
  const seenCodes=new Set<string>();
  return file.map((raw:unknown)=>{
    if(!raw||typeof raw!=="object")throw new Error("En rad saknar artikeluppgifter.");
    const {ref,external_id,produkt,antal,kundpris_ore,bilder}=raw as StockLine;
    if(typeof ref!=="string"||!/^[A-Z0-9][A-Z0-9_-]{1,47}$/.test(ref)||typeof external_id!=="string"||typeof produkt!=="string"
      ||seen.has(external_id)||seenCodes.has(ref))throw new Error("Kontrollera referenser och dubbla rader i filen.");
    seen.add(external_id);seenCodes.add(ref);
    const d=rows.find(r=>r.external_id===external_id);
    const m=d?.metadata;
    const pair=m?.possible_cross_listing?.candidate_refs||[];
    const existing=products.find(p=>p.sku===ref||p.draftRef===external_id);
    const problem=!d||m?.review_ref!==ref||d.title!==produkt||m.channel!==channel||m.publication_status!=="draft_only"?"Fel butik, källa eller ändrad titel":
      existing&&(!awaitsCount(existing)||existing.sku!==ref||existing.draftRef!==external_id)?"Redan inlagd":
      products.some(p=>p.draftRef&&!awaitsCount(p)&&pair.includes(p.draftRef))?"Möjlig dubblett har redan fått saldo":
      m.status!=="pending_source_check"||!m.internal_source_url?"Utred först":
      (antal==null&&(kundpris_ore==null||kundpris_ore===existing?.price_ore))?"Ej ifylld":
      existing&&existing.price_ore!==null&&existing.price_ore!==kundpris_ore?"Kundpriset skiljer sig från butikens pris":
      !Number.isSafeInteger(antal)||antal<0||antal>1000000?"Kontrollera antal":
      !Number.isSafeInteger(kundpris_ore)||kundpris_ore<1||kundpris_ore>10000000?"Kontrollera pris":"";
    return {line:{ref,external_id,produkt,antal,kundpris_ore,bilder:typeof bilder==="string"?bilder.slice(0,400):""},problem,pair};
  });
}
function StockImport({rows,products,submit,channel}:{channel:Channel;rows:Draft[];products:Product[];submit:(v:object)=>void}){
  const [lines,read]=useState<CheckedLine[]>([]),[picked,choose]=useState<string[]>([]),[message,report]=useState("");
  const [confirmed,confirm]=useState(false);
  const source=useRef(0);
  const ready=lines.filter(x=>!x.problem);
  const included=ready.filter(x=>picked.includes(x.line.external_id));
  const blocked=lines.filter(x=>x.problem&&x.problem!=="Ej ifylld");
  const duplicate=included.some(x=>x.pair.some(ref=>picked.includes(ref)));
  const update=(ids:string[])=>{choose(ids);confirm(false);};
  async function handleFile(file?:File){
    const attempt=++source.current;
    read([]);update([]);report("");
    if(!file)return;
    try{
      if(file.size>512000)throw new Error("Lagerlistan får vara högst 500 kB.");
      const data=readStock(await file.text(),rows,products,channel);
      if(source.current===attempt){read(data);update(data.filter(x=>!x.problem&&!x.pair.length).map(x=>x.line.external_id));}
    }catch(error){if(source.current===attempt)report(error instanceof Error?error.message:"Listan kunde inte läsas.");}
  }
  return <details className="am-box am-import">
    <summary>Importera lager och kundpriser</summary>
    <p>Läs in lagerlistan för {shops[channel][0]} från sortimentsöversikten. Ingen artikel ändras förrän du sparar. Importen fyller i saknade saldon i kopplade utkast. Ett sparat pris måste stämma med filen och ändras aldrig. Nya rader sparas som dolda artiklar.</p>
    <Field label="Lagerlista i JSON-format"><input type="file" accept=".json,application/json" onChange={e=>void handleFile(e.target.files?.[0])}/></Field>
    {message&&<p role="alert">{message}</p>}
    {!!lines.length&&<>
      <p role="status">{lines.length} {lines.length===1?"rad":"rader"} · {ready.length} {ready.length===1?"valbar":"valbara"} · {lines.length-ready.length-blocked.length} {lines.length-ready.length-blocked.length===1?"tom":"tomma"} · {blocked.length} {blocked.length===1?"stoppad":"stoppade"}</p>
      {!!blocked.length&&<details><summary>Kontrollera stoppade rader</summary>
        {blocked.map(x=><p key={x.line.ref}>{x.line.ref} · {x.line.produkt} · {x.problem}</p>)}</details>}
      {ready.map(({line:l,pair})=><label key={l.ref} className="am-choose">
        <input type="checkbox" checked={picked.includes(l.external_id)} onChange={e=>update(e.target.checked?[...picked,l.external_id]:picked.filter(k=>k!==l.external_id))}/>
        <span><b>{l.ref} · {l.produkt}</b><small>{l.antal} st · {sek(l.kundpris_ore)} per säljenhet inkl. moms</small>
          {l.bilder&&<small>Bildnamn · {l.bilder}</small>}
          {!!pair.length&&<small className="am-red">Möjlig dubblett. Jämför före val.</small>}</span>
      </label>)}
      {!!ready.length&&<>
        {duplicate&&<p role="alert">Två av de valda raderna kan vara samma artikel. Välj högst en.</p>}
        <p><b>{included.length} valda · {included.reduce((n,x)=>n+x.line.antal,0)} säljenheter</b><br/>
          Lagervärde till kundpris inkl. moms {sek(included.reduce((n,x)=>n+x.line.antal*x.line.kundpris_ore,0))}</p>
        <p>Bildnamn visas bara för jämförelse. Lägg in godkända bilder, kostnad, momssats och produktmärkning på varje dold artikel innan du gör den synlig.</p>
        <label className="am-choose"><input type="checkbox" checked={confirmed} onChange={e=>confirm(e.target.checked)}/>Jag har kontrollerat valda varor, säljenheter, kundpriser och lagersaldon</label>
        <button className="am-save" disabled={!confirmed||duplicate||!included.length}
          onClick={()=>submit({action:"stage_inventory",confirmed:true,entries:included.map(({line:l})=>({external_id:l.external_id,ref:l.ref,produkt:l.produkt,antal:l.antal,kundpris_ore:l.kundpris_ore}))})}>
          Spara som dolda artiklar ({included.length})</button>
      </>}
    </>}
  </details>;
}

function Wholesale({rows,products,start}:{rows:Draft[];products:Product[];start:(product:Product)=>void}){
  const [query,search]=useState(""),[scope,filter]=useState("pending_source_check"),[category,choose]=useState("");
  const [confirmed,mark]=useState("");
  const count=rows.filter(d=>d.metadata.status==="research").length;
  const unpack=(draft:Draft)=>{
    const m=draft.metadata;
    start({...blank,name:draft.title,description:draft.description,category:draft.category,
      supplier:m.supplier,variant:m.variant||"",draftRef:draft.external_id,identifier:m.ean||m.supplier_sku||"",related:products.filter(p=>p.draftRef&&m.complements?.includes(p.draftRef)).map(p=>p.sku).slice(0,8)});
  };
  const subset=rows.filter(d=>{
    const m=d.metadata;
    return (scope==="match"?!!m.possible_cross_listing:scope===""||scope===m.status)&&
      (!category||category===d.category)&&
      [d.title,d.external_id,d.category,m.platform,m.supplier,m.supplier_sku,m.ean,m.review_ref,m.variant,m.possible_cross_listing?.id].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });

  return <>
    <h2>Produktutkast</h2>
    <div className="am-row">
      <select aria-label="Urval av utkast" value={scope} onChange={e=>filter(e.target.value)}>
        <option value="pending_source_check">Att granska ({rows.length-count})</option>
        <option value="research">Att utreda ({count})</option>
        <option value="match">Möjliga dubbletter ({rows.filter(d=>d.metadata.possible_cross_listing).length})</option>
        <option value="">Alla ({rows.length})</option>
      </select>
      <select aria-label="Utkastens kategori" value={category} onChange={e=>choose(e.target.value)}>
        <option value="">Alla kategorier</option>
        {[...new Set(rows.map(d=>d.category))].sort((a,b)=>a.localeCompare(b,"sv")).map(k=><option key={k}>{k}</option>)}
      </select>
      <input className="am-grow" aria-label="Sök utkast" type="search" placeholder="Namn, leverantör, artikelnummer" value={query} onChange={e=>search(e.target.value)}/>
    </div>
    <small role="status">{subset.length} träffar · Dolda för kunder. Alla belopp här är grossistuppgifter.</small>
    {subset.map(d=>{
      const m=d.metadata, w=m.wholesale_snapshot, ref=d.external_id;
      const used=products.find(p=>p.draftRef===ref);
      const link=buyingUrl(d);
      const valid=!!link;
      const other=m.possible_cross_listing?.candidate_refs.map(id=>rows.find(r=>r.external_id===id)).filter((r):r is Draft=>!!r)||[];
      return <details key={ref} className="am-box">
        <summary><strong>{m.review_ref&&m.review_ref+" · "}{d.title}</strong>
          <small>{m.supplier} · {m.platform} · {d.category} · {used?"Kopplad till "+used.sku:m.status==="research"?"Att utreda":"Källkontroll kvar"}{other.length?" · Möjlig dubblett":""}</small>
        </summary>
        <p>{d.description}</p>
        <small>{[m.variant,m.pack_contents,m.supplier_sku,m.ean,ref].filter(Boolean).join(" · ")}</small>
        <div className="am-row">
          {valid&&link?<a href={link} target="_blank" rel="noopener noreferrer">Öppna hos {m.platform} <ArrowUpRight size={15}/></a>:<b>Direktlänk saknas</b>}
          {other.map(o=><button key={o.external_id} onClick={()=>{choose("");filter("match");search(m.possible_cross_listing?.id||"");}}>Jämför med {o.metadata.platform}</button>)}
        </div>
        <div className="am-grid">
          <div><small>Visat pris · {w.observed_on}</small>{referencePrice(w,w.displayed_price)} {w.price_basis||""}</div>
          <div><small>Minimiorder för varumärket</small>{referencePrice(w,w.brand_order_minimum)}</div>
          <div><small>Säljenheter per kolli</small>{w.sales_units_per_case_if_known??"Okänt"}</div>
        </div>
        <PurchaseInfo d={d}/>
        {m.proposed_alt_sv&&<p>Föreslagen bildtext · {m.proposed_alt_sv}</p>}
        {w.note_sv&&<p>{w.note_sv}</p>}
        <ul>{m.facts_to_verify.map(f=><li key={f}>{f}</li>)}</ul>
        {used&&<button onClick={()=>start(used)}>Redigera {used.sku}</button>}
        {valid&&!used&&m.status==="pending_source_check"&&<>
          <label><input type="checkbox" checked={confirmed===ref} onChange={e=>mark(e.target.checked?ref:"")}/> Jag har kontrollerat källan, säljenheten och eventuella dubbletter</label>
          <div className="am-row"><button className="am-save" disabled={confirmed!==ref} onClick={()=>unpack(d)}>Förbered artikel</button></div>
        </>}
      </details>;
    })}
  </>;
}

function imageSource(src:string,previews:Record<string,string>){
  return src.includes("/storage/v1/object/authenticated/am-products/")?previews[src]:src;
}
async function stripPhotoMetadata(file:File){
  const bitmap=await createImageBitmap(file);
  try{
    if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>50000000)throw Error("size");
    const scale=Math.min(1,2048/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const ctx=canvas.getContext("2d");if(!ctx)throw Error("image");
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.91,.82,.7]){
      const url=canvas.toDataURL("image/webp",quality);
      if(url.startsWith("data:image/")&&url.length<2795900)return {data:url.split(",")[1],mime:url.slice(5,url.indexOf(";"))};
    }
    throw Error("size");
  }finally{bitmap.close();}
}
function ProductForm({channel,item,products,edit,submit,cancel,previews,source}:{source?:Draft;previews:Record<string,string>;channel:Channel;item:Product;products:Product[];edit:boolean;submit:(v:object)=>void;cancel:()=>void}){
  const [relatedQuery,setRelatedQuery]=useState("");
  const [temporary,show]=useState<Record<string,string>>(previews);
  const [images,setImages]=useState(item.images.join("\n"));
  const [mode,setMode]=useState(item.mode);
  const fromDraft=!!item.draftRef&&!edit;
  const partial=!!item.draftRef&&edit&&!item.active;
  const research=source?.metadata.status==="research";
  const [price,setPrice]=useState((item.price_ore??0)/100),[cost,setCost]=useState<number|"">(fromDraft||item.cost===null?"":item.cost/100),[vat,setVat]=useState<number|"">(item.vat??"");
  const [upload,setUpload]=useState("");
  const net=price/(1+Number(vat)/100);
  async function addFile(file?:File){
    if(!file)return;
    if(file.size>12*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type)){setUpload("Välj JPG, PNG eller WebP, max 12 MB.");return;}
    if(images.split("\n").filter(x=>x.trim()).length>=6){setUpload("Du har redan sex bilder.");return;}
    setUpload("Laddar upp …");
    try{
      const photo=await stripPhotoMetadata(file);
      const v=await adminFetch("butik",{method:"POST",body:JSON.stringify({action:"upload",channel,...photo})}) as {url:string;preview:string};
      show(x=>({...x,[v.url]:v.preview}));
      setImages(x=>[x,v.url].filter(Boolean).join("\n"));setUpload("");
    }catch{setUpload("Uppladdningen misslyckades. Kontrollera bildlagringen.");}
  }
  return <form className="am-box" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    const value=(key:string,convert:(entry:FormDataEntryValue|null)=>number)=>f.get(key)===""?null:convert(f.get(key));
    submit({action:"product",product:{...Object.fromEntries(f),edit,mode,draftRef:item.draftRef,compliance:f.has("compliance"),active:!fromDraft&&!research&&f.has("active"),featured:f.has("featured"),price_ore:value("price",kr),cost:value("cost",kr),stock:value("stock",Number),threshold:Number(f.get("threshold")),vat:value("vat",Number),sort_order:Number(f.get("sort_order")),related:f.getAll("related"),images:images.split("\n").map(x=>x.trim()).filter(Boolean)}});
  }}>
    <div className="am-row"><h2>{edit?item.name:"Ny artikel"}</h2><button type="button" onClick={e=>{const dialog=e.currentTarget.closest("dialog");if(dialog)dialog.dispatchEvent(new Event("cancel",{cancelable:true}));else cancel();}}>Stäng</button></div>
    {source&&<aside>
      {research&&<p><b>Att utreda</b> · Granska grossistens villkor innan den här artikeln kan bli synlig.</p>}
      <PurchaseInfo d={source}/>
      {source.metadata.possible_cross_listing&&<p>Kontrollera eventuell dubblett och säljenhet innan du publicerar.</p>}
      {buyingUrl(source)&&
        <a href={buyingUrl(source)} target="_blank" rel="noopener noreferrer">Öppna hos {source.metadata.platform} <ArrowUpRight size={15}/></a>}
    </aside>}
    <div className="am-grid">
      <Field label="Produktnamn"><input name="name" required maxLength={110} defaultValue={item.name}/></Field>
      <Field label="Artikelnummer"><input name="sku" required pattern="[A-Za-z0-9][A-Za-z0-9_\-]*" maxLength={48} readOnly={edit} defaultValue={item.sku}/></Field>
      <Field label="Kategori"><input name="category" required defaultValue={item.category}/></Field>
      <Field label="Variantgrupp"><input name="group" defaultValue={item.group} placeholder="Samma kod för alla färger"/></Field>
      <Field label="Variant"><input name="variant" defaultValue={item.variant} placeholder="T.ex. salvia, 10-pack"/></Field>
      <Field label="Placering"><input name="sort_order" min="0" type="number" defaultValue={item.sort_order}/></Field>
    </div>
    <Field label="Produktbeskrivning"><textarea name="description" rows={4} maxLength={3200} defaultValue={item.description}/></Field>
    <Field label="Bildlänkar · en per rad, första bilden visas i butiken"><textarea name="images" rows={3} value={images} onChange={e=>setImages(e.target.value)}/></Field>
    <small>Välj JPG, PNG eller WebP. Bilden skalas ned vid behov och platsdata tas bort före uppladdning. Privata förhandsvisningar gäller i tio minuter. Uppdatera sidan för nya länkar.</small>
    <input type="file" disabled={upload==="Laddar upp …"} aria-label="Ladda upp produktbild" accept="image/jpeg,image/png,image/webp" onChange={e=>void addFile(e.target.files?.[0])}/>
    <small role="status">{upload}</small>
    <div className="am-row">{images.split("\n").filter(x=>x.startsWith("https://")).slice(0,6).map((src,i)=><img key={i} alt={"Produktbild "+(i+1)} src={imageSource(src,temporary)} referrerPolicy="no-referrer"/>)}</div>
    <>
      <h3>Produktinformation och säkerhet</h3>
      <Field label="Modell, tillverkarens artikelnummer eller EAN"><input name="identifier" maxLength={130} defaultValue={item.identifier}/></Field>
      <Field label="Tillverkarens namn, postadress och e-post eller kontaktlänk"><textarea name="maker" rows={3} maxLength={600} defaultValue={item.maker}/></Field>
      <Field label="Om tillverkaren finns utanför EU, ange EU-ansvarig med postadress och elektronisk adress"><textarea name="responsible" rows={3} maxLength={600} defaultValue={item.responsible}/></Field>
      <Field label="Varningar och säkerhetsinformation på svenska"><textarea name="safety" maxLength={1800} defaultValue={item.safety}/></Field>
      <label><input name="compliance" type="checkbox" defaultChecked={item.compliance}/> Jag har kontrollerat märkning, kontaktuppgifter, eventuell EU-ansvarig, bildrätt och säljenhet för den här varianten</label>
    </>
    <h3>Pris och marginal</h3>
    <div className="am-grid">
      <Field label="Pris inkl. moms, kr"><input name="price" type="number" step=".01" min=".01" required={!partial||item.price_ore!==null} value={price||""} onChange={e=>setPrice(Number(e.target.value))}/></Field>
      <Field label="Inköp eller tillverkning exkl. moms, kr"><input name="cost" type="number" step=".01" min="0" required={!partial||item.cost!==null} value={cost} onChange={e=>setCost(e.target.value===""?"":Number(e.target.value))}/></Field>
      <Field label="Moms i procent"><input name="vat" type="number" min="0" max="100" required={!partial||item.vat!==null} value={vat} onChange={e=>setVat(e.target.value===""?"":Number(e.target.value))}/></Field>
    </div>
    {price>0&&cost!==""&&vat!==""&&<p>Bruttovinst per vara <b>{sek(Math.round((net-cost)*100))}</b> · {net?Math.round((net-cost)/net*100):0} % före frakt och betalavgift</p>}
    <h3>Leverans och tillverkning</h3>
    <div className="am-grid">
      <Field label="Leveranstyp"><select name="mode" value={mode} disabled={edit} onChange={e=>setMode(e.target.value)}>{Object.entries(methods).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></Field>
      <Field label={mode==="stock"?"Disponibelt antal":"Lediga beställningsplatser"}><input name="stock" type="number" min="0" required={!partial||item.stock!==null} defaultValue={fromDraft?"":item.stock??""}/></Field>
      <Field label="Varna vid antal"><input name="threshold" type="number" min="0" defaultValue={item.threshold}/></Field>
      <Field label="Leveranstid i butiken"><input name="lead" defaultValue={item.lead}/></Field>
      <Field label="Leverantör eller material"><input name="supplier" defaultValue={item.supplier}/></Field>
      <Field label="Personlig text · lämna tomt för standardvara"><input name="prompt" defaultValue={item.prompt} placeholder="T.ex. hundens namn"/></Field>
    </div>
    <Field label="Intern instruktion för inköp eller tillverkning"><textarea name="production" defaultValue={item.production}/></Field>
    <h3>Föreslå som komplement</h3>
    <input type="search" aria-label="Sök komplement" placeholder="Sök komplement" value={relatedQuery} onChange={e=>setRelatedQuery(e.target.value)}/>
    <div className="am-related">{products.filter(x=>x.sku!==item.sku).map(p=><label key={p.sku} hidden={![p.sku,p.name,p.variant].join(" ").toLocaleLowerCase("sv").includes(relatedQuery.toLocaleLowerCase("sv"))}><input type="checkbox" name="related" value={p.sku} defaultChecked={item.related.includes(p.sku)}/> {p.name} {p.variant}</label>)}{products.length<2&&<small>Fler produkter kan kopplas ihop när de sparats.</small>}</div>
    <div className="am-row">
      <label><input type="checkbox" name="featured" defaultChecked={item.featured}/> Visa först</label>
      {fromDraft||research?<b>Sparas som dold artikel</b>:<label><input type="checkbox" name="active" defaultChecked={item.active}/> Synlig när butiken är öppen</label>}
      <button className="am-save" disabled={upload==="Laddar upp …"}>Spara artikel</button>
    </div>
  </form>;
}
function SettingsForm({s,submit}:{s:Settings;submit:(v:object)=>void}){
  return <form className="am-box" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    if(f.has("opened")&&!s.opened&&!confirm("Öppna försäljning för den valda butiken?"))return;
    submit({action:"settings",settings:{...Object.fromEntries(f),shipping:kr(f.get("shipping")),free:kr(f.get("free")),dataReviewed:f.has("dataReviewed"),reviewed:f.has("reviewed"),opened:f.has("opened")}});
  }}>
    <h2>Butik och leverans</h2>
    <div className="am-grid">{([["hero","Huvudrubrik"],["intro","Ingress"],["cover","Omslagsbild, https"],["seller","Säljande bolag"],["reg","Organisationsnummer"],["address","Företagsadress"],["email","Kundservice"],["delivery","Fraktsätt och leveranstid"],["privacy","Länk till integritetspolicy"]] as const).map(([k,t])=><Field key={k} label={t}><input name={k} defaultValue={s[k]||""}/></Field>)}
      <Field label="Frakt, kr"><input required type="number" name="shipping" min="0" step=".01" defaultValue={(s.shipping||0)/100}/></Field>
      <Field label="Fri frakt från, kr · 0 avaktiverar"><input required type="number" name="free" min="0" step=".01" defaultValue={(s.free||0)/100}/></Field>
    </div>
    <Field label="Köpvillkor och returinformation"><textarea name="terms" rows={10} defaultValue={s.terms||""}/></Field>
    <>
      <Field label="Företagets telefonnummer i köpinformationen · behövs inför skarp försäljning"><input name="phone" type="tel" defaultValue={s.phone}/></Field>
      <Field label="Returadress"><input name="returns" defaultValue={s.returns}/></Field>
      <Field label="Integritetsinformation inklusive mottagare, lagring och eventuella överföringar"><textarea name="notice" rows={10} defaultValue={s.notice}/></Field>
      <label><input type="checkbox" name="dataReviewed" defaultChecked={s.dataReviewed}/> Jag har granskat avtal, datalagring, biträden, tredjelandsöverföringar och gallring</label>
    </>
    <div className="am-row"><label><input type="checkbox" name="reviewed" defaultChecked={s.reviewed}/> Jag har kontrollerat villkoren</label>
    <label><input type="checkbox" name="opened" defaultChecked={s.opened}/> Öppen för köp</label>
    <button className="am-save">Spara inställningar</button></div>
  </form>;
}
function exportInventory(channel:Channel,items:Product[]){
  // Quote delimiters, and keep text beginning with a formula marker inert in spreadsheets.
  const cell=(value:number|string)=>{
    const text=String(value);
    const safe=typeof value==="string"&&/^[\s\uFEFF]*[=+@-]/.test(text)?"'"+text:text;
    return '"'+safe.replace(/"/g,'""')+'"';
  };
  const krText=(ore:number)=>(ore/100).toFixed(2).replace(".",",");
  const rows=[
    ["Artikelnummer","Namn","Variant","Kategori","Leverantör","Typ","Synlig","Antal eller platser","Varningsgräns","Lågt saldo","Inköp exkl. moms (kr)","Pris inkl. moms (kr)","Moms (%)"],
    ...items.map(p=>[p.sku,p.name,p.variant,p.category,p.supplier,methods[p.mode],p.active?"Ja":"Nej",
      p.stock??"",p.threshold,p.stock===null?"":p.stock<=p.threshold?"Ja":"Nej",p.cost===null?"":krText(p.cost),p.price_ore===null?"":krText(p.price_ore),p.vat??""])
  ];
  const blob=new Blob(["\uFEFF",rows.map(r=>r.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(blob);
  link.download="lager-"+channel+"-"+new Date().toISOString().slice(0,10)+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function packingSlip(row:Result["orders"][number],channel:Channel,settings:Settings){
  const w=window.open("","_blank");
  if(!w){alert("Tillåt popupfönster för att skriva ut följesedeln.");return;}
  w.opener=null;
  const doc=w.document;
  doc.documentElement.lang="sv";
  doc.title="Följesedel "+row.number;
  const style=doc.createElement("style");
  style.textContent="body{font:16px/1.5 system-ui;max-width:760px;margin:6%;overflow-wrap:anywhere}p{white-space:pre-line}article{padding:14px 0;border-top:1px solid #ccc;break-inside:avoid}button{padding:10px 24px;cursor:pointer}@media print{button{display:none}body{margin:0}}";
  doc.head.append(style);
  function line(tag:string,text:string){
    const el=doc.createElement(tag);el.textContent=text;doc.body.append(el);return el;
  }
  const o=row.body;
  line("button","Skriv ut").onclick=()=>w.print();
  line("h1",(o.checkoutMode==="test"?"TESTKÖP · skicka inte · ":"")+shops[channel][0]+" · Följesedel #"+row.number);
  line("p",[o.name,o.address?.line1,o.address?.line2,[o.address?.postal_code,o.address?.city].filter(Boolean).join(" ")].filter(Boolean).join("\n"));
  for(const p of o.items){
    line("article",[p.quantity+" × "+p.name,p.variant,p.sku,p.text].filter(Boolean).join(" · "));
  }
  line("p",[settings.seller,settings.address,settings.email].filter(Boolean).join("\n"));
}
function orderData({number,body:o}:Result["orders"][number]){
  if(!confirm("Hämta personuppgifter för order #"+number+"? Kontrollera identiteten, skydda filen och granska materialet innan det lämnas ut."))return;
  const record={order:number,skapad:new Date(o.created).toISOString(),betald:new Date(o.paidAt).toISOString(),
    namn:o.name,epost:o.email,leveransadress:o.address,status:labels[o.status],belopp_ore:o.total,frakt_ore:o.shipping,
    aterbetalt_ore:o.refunded,varor:o.items.map(i=>({produkt:i.name,variant:i.variant,antal:i.quantity,pris_ore:i.price,egen_text:i.text})),
    anger:o.withdrawals||[o.request].filter(Boolean)};
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:"application/json"}));
  link.download="Order-"+number+".json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
}
function OrderCard({row,submit,products,channel,settings,sources}:{sources:Map<string,Draft>;channel:Channel;settings:Settings;row:Result["orders"][number];submit:(v:object)=>void;products:Product[]}){
  const {number,body:o}=row;
  const [show,expand]=useState(false);
  return <details className="am-box" open={show} onToggle={e=>expand(e.currentTarget.open)}>
    <summary>#{number} · {labels[o.status]}{o.checkoutMode==="test"?" · Testköp":""} · {date(o.created)} · {sek(o.total)} · {o.name||"Gäst"}</summary>
    {show&&<>
    <p>{o.email} · {o.name} · {[o.address?.line1,o.address?.line2,o.address?.postal_code,o.address?.city].filter(Boolean).join(", ")}</p>
    {o.items.map((p,i)=><div className="am-item" key={i}><strong>{p.quantity} × {p.name} {p.variant} · {sek(p.price*p.quantity)}</strong>
      <small>{p.sku} · {methods[p.mode]} {p.extra?" · Tillval":""}</small>
      {p.text&&<pre>{p.text}</pre>}
      {products.filter(x=>x.sku===p.sku).map(item=><div key={item.sku}>
        {item.production&&<p>{item.production}</p>}
        {o.paidAt&&["paid","making","packing"].includes(o.status)&&<Supplier p={item} d={sources.get(item.draftRef||"")} full/>}
      </div>)}</div>)}
    <p>Frakt {sek(o.shipping)} · Återbetalt {sek(o.refunded)}</p>
    {o.withdrawals?.map(w=><p key={w.at}><b>Ånger {date(w.at)}</b> · {w.name} · {w.message}</p>)}
    {!o.withdrawals?.length&&o.request&&<p><b>Returbegäran {date(o.request.at)}</b> · {o.request.message}</p>}
    {o.status==="reserved"&&<button onClick={()=>submit({action:"sync",id:o.id})}>Kontrollera reservation hos Stripe</button>}
    {o.paidAt&&<>
      <details><summary>Personuppgifter</summary>
        <p>Utdraget gäller den här ordern. Kontrollera även andra order, eventuell korrespondens, anteckningar och uppgifter hos leverantörer när en kund begär tillgång.</p>
        <button onClick={()=>orderData(row)}>Hämta orderuppgifter</button>
      </details>
      {o.status!=="refunded"&&<button onClick={()=>packingSlip(row,channel,settings)}>Öppna följesedel</button>}
      <form onSubmit={e=>{e.preventDefault();submit({...Object.fromEntries(new FormData(e.currentTarget)),action:"fulfill",id:o.id});}}>
        <Field label="Intern anteckning"><textarea name="note" defaultValue={o.note}/></Field>
        <div className="am-grid"><Field label="Spårningslänk"><input name="tracking" type="url" defaultValue={o.tracking}/></Field>
        <Field label="Nästa steg"><select name="status"><option value="">Behåll {labels[o.status].toLowerCase()}</option>{stages[o.status]?.map(s=><option key={s} value={s}>{labels[s]}</option>)}</select></Field>
        <button className="am-save">Uppdatera order</button></div>
      </form>
      {o.refunded<o.total&&<form className="am-row" onSubmit={e=>{e.preventDefault();const amount=kr(new FormData(e.currentTarget).get("amount"));if(confirm("Återbetala "+sek(amount)+" via Stripe på order #"+number+"? Det går inte att ångra."))submit({action:"refund",id:o.id,amount,confirm:o.id});}}>
        <Field label="Belopp att återbetala i kr"><input name="amount" type="number" step=".01" min=".01" required max={(o.total-o.refunded)/100}/></Field>
        <button className="am-red">Återbetala via Stripe</button>
      </form>}
      {o.status==="refunded"&&!o.restocked&&<button onClick={()=>{if(confirm("Är alla varor och platser tillgängliga igen?"))submit({action:"restock",id:o.id,confirm:o.id});}}>Lägg tillbaka hela ordern i lager</button>}
    </>}
    </>}
  </details>;
}

export default function Butiker(){
  return <AdminShell title="Butiker" kicker="Aurora Media · Handel"><Console/></AdminShell>;
}
function ProductDrawer({children,cancel,busy,error}:{children:ReactNode;cancel:()=>void;busy:boolean;error:string}){
  const element=useRef<HTMLDialogElement>(null);
  const dirty=useRef(false);
  useEffect(()=>{
    const dialog=element.current!;
    const previous=document.body.style.overflow;
    document.body.style.overflow="hidden";
    dialog.showModal();
    return ()=>{dialog.close();document.body.style.overflow=previous;};
  },[]);
  return <dialog onChangeCapture={e=>{if((e.target as HTMLInputElement).type!=="search")dirty.current=true;}} className="am-drawer" aria-label="Artikel" ref={element} onCancel={e=>{e.preventDefault();if(!busy&&(!dirty.current||confirm("Stäng artikeln utan att spara ändringarna?")))cancel();}}>
    {error&&<p role="alert">{error}</p>}{children}
  </dialog>;
}
function Console(){
  const [scope,setScope]=useState(0),[group,setGroup]=useState(""),[order,setOrder]=useState("");
  const [marked,setMarked]=useState<string[]>([]),[visible,setVisible]=useState(25);
  const [channel,select]=useState<Channel>("hons");
  const [purchaseCarts,setPurchaseCarts]=useState<Record<Channel,PurchaseCart>>(()=>({hons:emptyPurchaseCart(),odling:emptyPurchaseCart(),agility:emptyPurchaseCart()}));
  const [tab,view]=useState(0),[filter,setFilter]=useState(""),[page,paginate]=useState(0),[number,find]=useState(""),[email,setEmail]=useState("");
  const [query,search]=useState(""),[editing,edit]=useState<Product|null>(null);
  const [data,set]=useState<Result|null>(null),[busy,wait]=useState(false),[error,fail]=useState(""),[notice,announce]=useState("");
  const [reload,refresh]=useState(0);
  const serial=useRef(0);
  const status=tab===3?"making":tab===4?"return":tab===2?filter:"";
  const list=useCallback(async()=>{
    const ticket=++serial.current;
    wait(true);fail("");
    try{
      const res=await adminFetch("butik",{method:"POST",body:JSON.stringify({action:"list",channel,page,status,drafts:tab<3||tab===7||tab===8,withOrders:tab>=2&&tab<=4,previews:tab<2||tab===7||tab===8,email:tab===2?email:"",number:tab===2?number:""})}) as Result;
      if(ticket===serial.current)set(res);
    }catch(e){if(ticket===serial.current){set(null);fail(e instanceof Error?e.message:"Butiken kunde inte hämtas.");}}
    finally{if(ticket===serial.current)wait(false);}
  },[channel,page,status,tab,number,email]);
  useEffect(()=>{void list();return ()=>{serial.current++;};},[list,reload]);
  function next(index:number){edit(null);view(index);paginate(0);setFilter("");find("");setEmail("");search("");announce("");set(null);}
  async function submit(v:object){
    if(busy||!data)return;
    wait(true);fail("");announce("");
    try{
      const out=await adminFetch("butik",{method:"POST",body:JSON.stringify({...v,channel,revision:data.revision})}) as {refund?:string;staged?:number;sent?:boolean};
      edit(null);announce(out.staged?(out.staged===1?"1 dold artikel sparad.":out.staged+" dolda artiklar sparade.")+" Fortsätt under Sortiment.":out.refund?"Begäran mottagen av Stripe. Kontrollera återbetalningsstatus efter uppdatering.":out.sent===false?"Ändringen är sparad. Leveransmejlet väntar i kön.":"Ändringen är sparad.");
      await list();
    }catch(e){fail(e instanceof Error?e.message:"Kunde inte spara.");wait(false);}
  }
  const products=data?.catalog.products||[];
  const sources=new Map((data?.drafts||[]).map(d=>[d.external_id,d]));
  const t=data?.totals;
  const low=products.filter(needsStock).length;
  const noCount=products.filter(waitingForCount).length;
  const storefront="https://"+shops[channel][1]+"/butik";
  const categories=[...new Set(products.map(p=>p.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"sv"));
  const matching=products.filter(p=>(!group||p.category===group)&&
    [p.sku,p.name,p.category,p.variant,p.supplier,p.identifier].join(" ").toLocaleLowerCase("sv").includes(query.trim().toLocaleLowerCase("sv")));
  const filters=[
    ["Alla",matching],
    ["Aktiva",matching.filter(p=>p.active)],
    ["Utkast",matching.filter(p=>!p.active)],
    ["Fyll på",matching.filter(needsStock)],
    ["Saldo saknas",matching.filter(waitingForCount)]
  ] as const;
  const items=[...filters[scope][1]].sort((a,b)=>{
    if(order==="name")return a.name.localeCompare(b.name,"sv",{numeric:true});
    if(order==="price")return (a.price_ore??Infinity)-(b.price_ore??Infinity);
    if(order==="expensive")return (b.price_ore??-1)-(a.price_ore??-1);
    if(order==="stock"||(!order&&tab===1))return (a.stock??-1)-(b.stock??-1);
    return a.sort_order-b.sort_order;
  });
  const selected=items.filter(p=>marked.includes(p.sku));
  const checked=items.length>0&&selected.length===items.length;
  const shown=items.slice(0,visible);
  function resetTable(){setScope(0);setGroup("");setOrder("");search("");setVisible(25);setMarked([]);}
  function changeView(index:number){if(index!==tab){resetTable();next(index);window.scrollTo(0,0);}}
  const opened=data?.catalog.settings.opened;
  return <div className="am-shops am-studio">
    <aside className="am-sidebar">
      <div className="am-store">
        <select id="am-channel" aria-label="Butik" value={channel} disabled={busy} onChange={e=>{select(e.target.value as Channel);resetTable();next(0);}}>
          {(Object.keys(shops) as Channel[]).map(k=><option key={k} value={k}>{shops[k][0]}</option>)}
        </select>
        {data&&<small className={opened?"is-open":""}>{opened?"Butiken är öppen":"Butiken är stängd"}</small>}
      </div>
      <nav aria-label="Butiksadministration">{[0,1,2,3,4,8,7,6,5].map(i=>{
        const [name,Icon]=tabs[i];
        return <button key={i} disabled={busy} aria-pressed={tab===i} onClick={()=>changeView(i)}><Icon size={17}/>{name}{i===8&&low>0&&<b className="am-badge">{low}</b>}</button>;
      })}</nav>
      <select aria-label="Avdelning" value={tab} disabled={busy} onChange={e=>changeView(Number(e.target.value))}>
        {tabs.map(([name],i)=><option value={i} key={i}>{name}</option>)}
      </select>
    </aside>
    <div className="am-workspace">
      <div className="am-context">
        <div>{data&&<strong>{opened?"Öppen":"Stängd"} · {{off:"Kassan ej ansluten",test:"Stripe test",live:"Stripe live"}[data.mode]}</strong>}</div>
        <a target="_blank" rel="noreferrer" href={storefront}>Öppna butikssidan <ArrowUpRight size={15}/></a>
        <button aria-label="Uppdatera" title="Uppdatera" disabled={busy} onClick={()=>{edit(null);refresh(n=>n+1);}}><RefreshCw size={16}/></button>
      </div>
      <div className="am-title">
        <h1>{tabs[tab][0]}</h1>
        {data&&tab<2&&<><small role="status">{items.length} av {products.length} artiklar</small>
          <button className="am-save" disabled={busy} onClick={()=>edit(blank)}><Plus size={17}/>Ny artikel</button></>}
      </div>
    {t&&<details className="am-numbers"><summary>Försäljning och order · {t.open} att hantera</summary><div className="am-stats">
      {[["Försäljning inkl. moms",sek(t.gross-t.refunds)],["Betalda order",t.orders],["Snitt före retur",t.orders?sek(t.gross/t.orders):"–"],["Med tillval",t.extras],["Att hantera",t.open],["Lågt lager",low]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}
    </div></details>}
    {t&&data?.totalsScope==="test"&&<small>Siffrorna gäller köp i Stripes testläge.</small>}
    {t&&data?.totalsScope==="all"&&<small className="am-red">Siffrorna räknar även testköp. Installera databasändringen 20261215_mode_totals i Lovable.</small>}
    {error&&!editing&&<p role="alert">{error}</p>}
    <div role="status">{busy?"Arbetar …":notice&&<span><Check size={16}/> {notice}</span>}</div>
    {data&&<fieldset disabled={busy}>
      <><small>{data.mailReady?"Ordermejl konfigurerade":"Ordermejl behöver anslutas"}</small>
        {data.clientReady===false&&<small>Kundflödet behöver verifieras före öppning.</small>}
        {data.mode==="test"&&<small>Testläge · Testköp drar från samma lagersaldo som skarpa köp. Återbetala testköpen och lägg tillbaka dem i lagret innan du byter till skarpa nycklar.</small>}
        {!!data.waiting?.length&&<aside className="am-box"><h3>Väntande ordermejl</h3>
          {[...new Set(data.waiting.map(n=>n.id))].map(id=><button key={id} onClick={()=>submit({action:"retry_notice",id})}>Försök igen · {id.slice(0,8)}</button>)}</aside>}</>
      {data&&tab<2&&(low>0||noCount>0)&&<div className="am-row am-reminder" role="status">
        <Bell size={20} aria-hidden="true"/>
        <div className="am-grow"><strong>{low>0?(low===1?"1 vara behöver fyllas på":low+" varor behöver fyllas på"):"Kontrollera lagret inför öppning"}</strong>
          {noCount>0&&<small>{noCount} {noCount===1?"artikel saknar":"artiklar saknar"} lagersaldo. Kontrollera vad som finns hemma innan du beställer.</small>}
        </div>
        {products.some(awaitsCount)&&<button onClick={()=>changeView(7)}>Läs in saldon</button>}
        <button onClick={()=>changeView(8)}>Visa inköpslistan</button>
      </div>}
      {tab===8&&!editing&&<Purchasing channel={channel} cart={purchaseCarts[channel]} onCart={cart=>setPurchaseCarts(current=>({...current,[channel]:cart}))} products={products} sources={sources} start={p=>{edit(p);window.scrollTo(0,0);}}/>}
      {tab===7&&!editing&&<StockImport channel={channel} key={channel+data.revision} rows={data.drafts||[]} products={products} submit={submit}/>}
      {tab===7&&!editing&&<Wholesale rows={data.drafts||[]} products={products} start={p=>{edit(p);window.scrollTo(0,0);}}/>}
      {(tab<2||tab===7||tab===8)&&editing&&<ProductDrawer busy={busy} error={error} cancel={()=>edit(null)}><ProductForm key={channel+editing.sku} previews={data.previews||{}} channel={channel} source={sources.get(editing.draftRef||"")} item={editing} products={products} edit={!!editing.sku} cancel={()=>edit(null)} submit={submit}/></ProductDrawer>}
      {tab<2&&<>
        <div className="am-toolbar">
          <label><Search size={17}/><input aria-label="Sök produkt" type="search" value={query} onChange={e=>{search(e.target.value);setVisible(25);setMarked([]);}} placeholder="Namn, artikelnummer eller leverantör"/></label>
          <select aria-label="Kategori" value={group} onChange={e=>{setGroup(e.target.value);setVisible(25);setMarked([]);}}>
            <option value="">Alla kategorier</option>{categories.map(c=><option key={c}>{c}</option>)}
          </select>
          <select aria-label="Sortera artiklar" value={order} onChange={e=>setOrder(e.target.value)}>
            <option value="">{tab===1?"Lägst saldo":"Butikens ordning"}</option>
            <option value="name">Namn A–Ö</option><option value="price">Lägst pris</option>
            <option value="expensive">Högst pris</option>{tab!==1&&<option value="stock">Lägst saldo</option>}
          </select>
        </div>
        <div className="am-segments">
          {filters.map(([label,rows],i)=><button key={label} aria-pressed={scope===i} onClick={()=>{setScope(i);setVisible(25);setMarked([]);}}>{label} ({rows.length})</button>)}
          <button className="am-export" disabled={!items.length} onClick={()=>exportInventory(channel,selected.length?selected:items)}>
            <Download size={15}/>{selected.length?"Exportera valda ("+selected.length+")":"Hämta lagerlista ("+items.length+")"}
          </button>
          {marked.length>0&&<button onClick={()=>setMarked([])}>Avmarkera alla</button>}
        </div>
        {!products.length?<div className="am-box">
          <h2>Sortimentet är tomt</h2>
          <button onClick={()=>changeView(7)}>Visa produktutkast ({data.drafts?.length??0})</button>
        </div>:!items.length?<div className="am-box">Inga träffar. <button onClick={resetTable}>Rensa sökning och filter</button></div>:
        <div className="am-table">
          <table aria-label={tabs[tab][0]}>
            <thead><tr>
              <th><input type="checkbox" aria-label={"Välj alla "+items.length+" träffar"} checked={checked} ref={el=>{if(el)el.indeterminate=selected.length>0&&!checked;}}
                onChange={()=>setMarked(checked?[]:items.map(p=>p.sku))}/></th>
              <th>Namn</th><th>Status</th><th>Pris</th><th>Lager</th><th>Åtgärder</th>
            </tr></thead>
            <tbody>{shown.map(p=><tr key={p.sku} className={marked.includes(p.sku)?"is-selected":""}>
              <td><input type="checkbox" aria-label={"Välj "+p.sku} checked={marked.includes(p.sku)}
                onChange={()=>setMarked(current=>current.includes(p.sku)?current.filter(id=>id!==p.sku):[...current,p.sku])}/></td>
              <th scope="row">
                <button className="am-name" onClick={()=>edit(p)}>
                  {p.images[0]&&imageSource(p.images[0],data.previews||{})?<img src={imageSource(p.images[0],data.previews||{})} loading="lazy" alt="" referrerPolicy="no-referrer"/>:<Box size={28}/>}
                  <span>{p.name}{p.variant?" · "+p.variant:""}<small>{p.sku} · {p.category}</small></span>
                </button>
                {p.draftRef&&<Supplier p={p} d={sources.get(p.draftRef)}/>}
              </th>
              <td><span className={p.active?"am-state live":"am-state"}>{p.active?"Aktiv":"Utkast"}</span>
                {sources.get(p.draftRef||"")?.metadata.status==="research"&&<small>Att utreda</small>}
                {sources.get(p.draftRef||"")?.metadata.possible_cross_listing&&<small>Möjlig dubblett</small>}
              </td>
              <td><b>{p.price_ore===null?"Pris saknas":sek(p.price_ore)}</b><small>{p.cost===null?"Inköpspris saknas":"Inköp "+sek(p.cost)}</small></td>
              <td>
                <span className={needsStock(p)?"am-red":""}>{p.stock===null?(p.mode==="stock"?"Saldo saknas":"Kapacitet saknas"):p.stock+(p.mode==="stock"?" st":" platser")}</span>
                {tab===1?<form key={p.stock??"empty"} onSubmit={e=>{e.preventDefault();submit({action:"product",product:{...p,edit:true,stock:Number(new FormData(e.currentTarget).get("stock"))}});}}>
                  <input name="stock" aria-label={"Antal "+p.name} type="number" min="0" required defaultValue={p.stock??""}/><button aria-label={"Spara antal för "+p.name} title="Spara antal"><Check size={16}/></button>
                </form>:<small>{methods[p.mode]}</small>}
              </td>
              <td><button onClick={()=>edit(p)} aria-label={"Redigera "+p.sku} title="Redigera"><Pencil size={16}/></button>
                <button aria-label={"Kopiera "+p.sku} title="Kopiera" onClick={()=>edit({...p,draftRef:undefined,sku:"",active:false,stock:0,variant:"",compliance:false,identifier:""})}><Copy size={16}/></button>
              </td>
            </tr>)}</tbody>
          </table>
          {items.length>shown.length&&<button className="am-more" onClick={()=>setVisible(v=>v+25)}>Visa fler · {items.length-shown.length} kvar</button>}
        </div>}
      </>}
      {tab>=2&&tab<=4&&<>
        {tab===2&&<div className="am-row"><select aria-label="Orderstatus" value={filter} onChange={e=>{setFilter(e.target.value);paginate(0);}}>
          <option value="">Alla statusar</option><option value="retention">Gallringskontroll · avslutade order över 38 månader</option>{Object.keys(labels).slice(0,10).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
          <form className="am-row" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);find(String(form.get("number")||""));setEmail(String(form.get("email")||"").trim());paginate(0);}}>
          <input type="search" placeholder="Ordernummer" name="number" aria-label="Ordernummer" pattern="[0-9]*"/><input name="email" aria-label="Exakt e-postadress" type="email" placeholder="Exakt e-postadress" autoComplete="off"/><button>Sök</button></form></div>}
        {tab===2&&filter==="retention"&&<p>Kontrollera avslutsdatum, anspråk, anteckningar och vad som måste sparas för bokföringen innan du gallrar. Åldern mäts från orderdatum, räknat i hela kalendermånader.</p>}
        {tab===3&&<p>Flytta betalda beställningar till Tillverkas under Order. Här visas arbetskön med artikelnummer, antal och kundens text.</p>}
        {data.orders.length===0&&<p>Inga order i den här vyn.</p>}
        {data.orders.map(row=><OrderCard key={row.body.id+"-"+data.revision} row={row} products={products} sources={sources} submit={submit} channel={channel} settings={data.catalog.settings}/>)}
        {data.count>50&&<div className="am-row"><button disabled={page===0} onClick={()=>paginate(page-1)}>Föregående</button>{page+1} / {Math.ceil(data.count/50)}<button disabled={(page+1)*50>=data.count} onClick={()=>paginate(page+1)}>Nästa</button></div>}
      </>}
      {tab===5&&<SettingsForm key={data.revision} s={data.catalog.settings} submit={submit}/>}
      {tab===6&&<><h2>Senaste ändringar</h2>{data.log.map(l=><div className="am-item" key={l.revision}><b>{labels[l.event]||l.event} · {l.entity}</b><small>{date(l.at)} · {l.actor}</small></div>)}</>}
    </fieldset>}
    </div>
  </div>;
}
