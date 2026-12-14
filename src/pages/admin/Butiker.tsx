import {useCallback,useEffect,useRef,useState, type ReactNode} from "react";
import {ArrowUpRight,Box,Check,Cog,FileClock,ListOrdered,PackagePlus,RefreshCw,Search,ShoppingBag,Truck} from "lucide-react";
import AdminShell,{adminFetch} from "./AdminShell";
import "./butiker.css";

const shops={hons:["Hönsgården","honsgarden.se"],odling:["Odlingsdagboken","odlingsdagboken.com"],agility:["AgilityManager","agilitymanager.se"]};
type Channel=keyof typeof shops;
type Settings={opened:boolean;shipping:number;free:number;email:string;seller:string;reg:string;address:string;delivery:string;terms:string;privacy:string;hero:string;cover:string;intro:string;reviewed:boolean};
type Product={sku:string;group:string;variant:string;name:string;category:string;price_ore:number;stock:number;active:boolean;threshold:number;images:string[];cost:number;mode:string;lead:string;featured:boolean;related:string[];vat:number;description:string;production:string;prompt:string;supplier:string;sort_order:number};
type Order={id:string;customer?:string;name:string;email:string;address?:Record<string,string>;items:{name:string;quantity:number;variant:string;text:string;mode:string;price:number;sku:string;extra:boolean}[];status:string;total:number;refunded:number;note:string;tracking:string;shipping:number;paidAt:number;created:number;restocked:boolean;request?:{at:number;message:string}};
type Result={revision:number;catalog:{products:Product[];settings:Settings};orders:{number:number;body:Order}[];count:number;log:{event:string;revision:number;actor:string;at:string;entity:string}[];totals:{orders:number;gross:number;cost:number;refunds:number;extras:number;open:number};mode:"off"|"test"|"live"};
const labels:Record<string,string>={reserved:"Reserverad",expired:"Utgången",paid:"Betald",making:"Tillverkas",packing:"Packas",sent:"Skickad",done:"Slutförd",return:"Retur",review:"Kontroll",refunded:"Återbetald",
  product:"Produkt",checkout:"Kassa",reserve:"Reservation",note:"Anteckning",open:"Öppen",closed:"Stängd",refund:"Återbetalning",restock:"Återlagt"};
const stages:Record<string,string[]>={paid:["making","packing","review"],making:["packing","review"],packing:["sent","review"],sent:["done","return","review"],done:["return"],return:["review","done"],review:["packing","making","return","done"]};
const methods:Record<string,string>={stock:"Lagervara",supplier:"Beställningsvara",print:"Egen tillverkning / 3D"};
const tabs=[["Sortiment",ShoppingBag],["Lager",Box],["Order",ListOrdered],["Produktion",Truck],["Returer",RefreshCw],["Inställningar",Cog],["Historik",FileClock]] as const;
const sek=(n:number)=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK",maximumFractionDigits:2,minimumFractionDigits:0}).format(n/100);
const date=(v:number|string)=>new Date(v).toLocaleString("sv-SE",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Stockholm"});
const kr=(s:FormDataEntryValue|null)=>Math.round(Number(s)*100);
const blank:Product={sku:"",group:"",variant:"",name:"",category:"",price_ore:0,cost:0,vat:25,stock:0,threshold:3,mode:"stock",lead:"",images:[],featured:false,active:false,related:[],description:"",prompt:"",production:"",supplier:"",sort_order:0};
function Field({label,children}:{label:string;children:ReactNode}){return <label className="am-field">{label}{children}</label>;}
function ProductForm({channel,item,products,edit,submit,cancel}:{channel:Channel;item:Product;products:Product[];edit:boolean;submit:(v:object)=>void;cancel:()=>void}){
  const [images,setImages]=useState(item.images.join("\n"));
  const [mode,setMode]=useState(item.mode);
  const [price,setPrice]=useState(item.price_ore/100),[cost,setCost]=useState(item.cost/100),[vat,setVat]=useState(item.vat);
  const [upload,setUpload]=useState("");
  const net=price/(1+vat/100);
  async function addFile(file?:File){
    if(!file)return;
    if(file.size>2*1024*1024||!["image/png","image/jpeg","image/webp"].includes(file.type)){setUpload("Välj JPG, PNG eller WebP, max 2 MB.");return;}
    setUpload("Laddar upp …");
    try{
      const data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});
      const v=await adminFetch("butik",{method:"POST",body:JSON.stringify({action:"upload",channel,mime:file.type,data})}) as {url:string};
      setImages(x=>[x,v.url].filter(Boolean).join("\n"));setUpload("");
    }catch{setUpload("Uppladdningen misslyckades. Kontrollera bildlagringen.");}
  }
  return <form className="am-box" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    submit({action:"product",product:{...Object.fromEntries(f),edit,mode,active:f.has("active"),featured:f.has("featured"),price_ore:kr(f.get("price")),cost:kr(f.get("cost")),stock:Number(f.get("stock")),threshold:Number(f.get("threshold")),vat:Number(f.get("vat")),sort_order:Number(f.get("sort_order")),related:f.getAll("related"),images:images.split("\n").map(x=>x.trim()).filter(Boolean)}});
  }}>
    <div className="am-row"><h2>{edit?item.name:"Ny artikel"}</h2><button type="button" onClick={cancel}>Stäng</button></div>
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
    <input type="file" aria-label="Ladda upp produktbild" accept="image/jpeg,image/png,image/webp" onChange={e=>void addFile(e.target.files?.[0])}/>
    <small role="status">{upload}</small>
    <div className="am-row">{images.split("\n").filter(x=>x.startsWith("https://")).slice(0,6).map((src,i)=><img key={i} alt={"Produktbild "+(i+1)} src={src} referrerPolicy="no-referrer"/>)}</div>
    <h3>Pris och marginal</h3>
    <div className="am-grid">
      <Field label="Pris inkl. moms, kr"><input name="price" type="number" step=".01" min=".01" required value={price||""} onChange={e=>setPrice(Number(e.target.value))}/></Field>
      <Field label="Inköp eller tillverkning exkl. moms, kr"><input name="cost" type="number" step=".01" min="0" required value={cost} onChange={e=>setCost(Number(e.target.value))}/></Field>
      <Field label="Moms i procent"><input name="vat" type="number" min="0" max="100" required value={vat} onChange={e=>setVat(Number(e.target.value))}/></Field>
    </div>
    <p>Bruttovinst per vara <b>{sek(Math.round((net-cost)*100))}</b> · {net?Math.round((net-cost)/net*100):0} % före frakt och betalavgift</p>
    <h3>Leverans och tillverkning</h3>
    <div className="am-grid">
      <Field label="Leveranstyp"><select name="mode" value={mode} disabled={edit} onChange={e=>setMode(e.target.value)}>{Object.entries(methods).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></Field>
      <Field label={mode==="stock"?"Disponibelt antal":"Lediga beställningsplatser"}><input name="stock" type="number" min="0" required defaultValue={item.stock}/></Field>
      <Field label="Varna vid antal"><input name="threshold" type="number" min="0" defaultValue={item.threshold}/></Field>
      <Field label="Leveranstid i butiken"><input name="lead" defaultValue={item.lead}/></Field>
      <Field label="Leverantör eller material"><input name="supplier" defaultValue={item.supplier}/></Field>
      <Field label="Personlig text · lämna tomt för standardvara"><input name="prompt" defaultValue={item.prompt} placeholder="T.ex. hundens namn"/></Field>
    </div>
    <Field label="Intern instruktion för inköp eller tillverkning"><textarea name="production" defaultValue={item.production}/></Field>
    <h3>Föreslå som komplement</h3>
    <div className="am-row">{products.filter(x=>x.sku!==item.sku).map(p=><label key={p.sku}><input type="checkbox" name="related" value={p.sku} defaultChecked={item.related.includes(p.sku)}/> {p.name} {p.variant}</label>)}{products.length<2&&<small>Fler produkter kan kopplas ihop när de sparats.</small>}</div>
    <div className="am-row">
      <label><input type="checkbox" name="featured" defaultChecked={item.featured}/> Visa först</label>
      <label><input type="checkbox" name="active" defaultChecked={item.active}/> Synlig när butiken är öppen</label>
      <button className="am-save" disabled={upload==="Laddar upp …"}>Spara artikel</button>
    </div>
  </form>;
}
function SettingsForm({s,submit}:{s:Settings;submit:(v:object)=>void}){
  return <form className="am-box" onSubmit={e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);
    if(f.has("opened")&&!s.opened&&!confirm("Öppna försäljning för den valda butiken?"))return;
    submit({action:"settings",settings:{...Object.fromEntries(f),shipping:kr(f.get("shipping")),free:kr(f.get("free")),reviewed:f.has("reviewed"),opened:f.has("opened")}});
  }}>
    <h2>Butik och leverans</h2>
    <div className="am-grid">{([["hero","Huvudrubrik"],["intro","Ingress"],["cover","Omslagsbild, https"],["seller","Säljande bolag"],["reg","Organisationsnummer"],["address","Kontakt- och returadress"],["email","Kundservice"],["delivery","Fraktsätt och leveranstid"],["privacy","Länk till integritetspolicy"]] as const).map(([k,t])=><Field key={k} label={t}><input name={k} defaultValue={s[k]||""}/></Field>)}
      <Field label="Frakt, kr"><input required type="number" name="shipping" min="0" step=".01" defaultValue={(s.shipping||0)/100}/></Field>
      <Field label="Fri frakt från, kr · 0 avaktiverar"><input required type="number" name="free" min="0" step=".01" defaultValue={(s.free||0)/100}/></Field>
    </div>
    <Field label="Köpvillkor och returinformation"><textarea name="terms" rows={10} defaultValue={s.terms||""}/></Field>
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
    return '"'+safe.replaceAll('"','""')+'"';
  };
  const krText=(ore:number)=>(ore/100).toFixed(2).replace(".",",");
  const rows=[
    ["Artikelnummer","Namn","Variant","Kategori","Leverantör","Typ","Synlig","Antal eller platser","Varningsgräns","Lågt saldo","Inköp exkl. moms (kr)","Pris inkl. moms (kr)","Moms (%)"],
    ...items.map(p=>[p.sku,p.name,p.variant,p.category,p.supplier,methods[p.mode],p.active?"Ja":"Nej",
      p.stock,p.threshold,p.stock<=p.threshold?"Ja":"Nej",krText(p.cost),krText(p.price_ore),p.vat])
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
  line("h1",shops[channel][0]+" · Följesedel #"+row.number);
  line("p",[o.name,o.address?.line1,o.address?.line2,[o.address?.postal_code,o.address?.city].filter(Boolean).join(" ")].filter(Boolean).join("\n"));
  for(const p of o.items){
    line("article",[p.quantity+" × "+p.name,p.variant,p.sku,p.text].filter(Boolean).join(" · "));
  }
  line("p",[settings.seller,settings.address,settings.email].filter(Boolean).join("\n"));
}
function OrderCard({row,submit,products,channel,settings}:{channel:Channel;settings:Settings;row:Result["orders"][number];submit:(v:object)=>void;products:Product[]}){
  const {number,body:o}=row;
  const [show,expand]=useState(false);
  return <details className="am-box" open={show} onToggle={e=>expand(e.currentTarget.open)}>
    <summary>#{number} · {labels[o.status]} · {date(o.created)} · {sek(o.total)} · {o.name||"Gäst"}</summary>
    {show&&<>
    <p>{o.email} · {o.name} · {[o.address?.line1,o.address?.line2,o.address?.postal_code,o.address?.city].filter(Boolean).join(", ")}</p>
    {o.items.map((p,i)=><div className="am-item" key={i}><strong>{p.quantity} × {p.name} {p.variant} · {sek(p.price*p.quantity)}</strong>
      <small>{p.sku} · {methods[p.mode]} {p.extra?" · Tillval":""}</small>
      {p.text&&<pre>{p.text}</pre>}
      <p>{products.find(x=>x.sku===p.sku)?.production}</p></div>)}
    <p>Frakt {sek(o.shipping)} · Återbetalt {sek(o.refunded)}</p>
    {o.request&&<p><b>Returbegäran {date(o.request.at)}</b> · {o.request.message}</p>}
    {o.status==="reserved"&&<button onClick={()=>submit({action:"sync",id:o.id})}>Kontrollera reservation hos Stripe</button>}
    {o.paidAt&&<>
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
function Console(){
  const [channel,select]=useState<Channel>("hons");
  const [tab,view]=useState(0),[filter,setFilter]=useState(""),[page,paginate]=useState(0),[number,find]=useState("");
  const [query,search]=useState(""),[editing,edit]=useState<Product|null>(null);
  const [data,set]=useState<Result|null>(null),[busy,wait]=useState(false),[error,fail]=useState(""),[notice,announce]=useState("");
  const [reload,refresh]=useState(0);
  const serial=useRef(0);
  const status=tab===3?"making":tab===4?"return":tab===2?filter:"";
  const list=useCallback(async()=>{
    const ticket=++serial.current;
    wait(true);fail("");
    try{
      const res=await adminFetch("butik",{method:"POST",body:JSON.stringify({action:"list",channel,page,status,number:tab===2?number:""})}) as Result;
      if(ticket===serial.current)set(res);
    }catch(e){if(ticket===serial.current){set(null);fail(e instanceof Error?e.message:"Butiken kunde inte hämtas.");}}
    finally{if(ticket===serial.current)wait(false);}
  },[channel,page,status,tab,number]);
  useEffect(()=>{void list();return ()=>{serial.current++;};},[list,reload]);
  function next(index:number){edit(null);view(index);paginate(0);setFilter("");find("");search("");announce("");set(null);}
  async function submit(v:object){
    if(busy||!data)return;
    wait(true);fail("");announce("");
    try{
      const out=await adminFetch("butik",{method:"POST",body:JSON.stringify({...v,channel,revision:data.revision})}) as {refund?:string};
      edit(null);announce(out.refund?"Begäran mottagen av Stripe. Kontrollera återbetalningsstatus efter uppdatering.":"Ändringen är sparad.");
      await list();
    }catch(e){fail(e instanceof Error?e.message:"Kunde inte spara.");wait(false);}
  }
  const products=data?.catalog.products||[];
  const items=products.filter(p=>[p.sku,p.name,p.category,p.variant,p.supplier].join(" ").toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>tab===1?a.stock-b.stock:a.sort_order-b.sort_order);
  const t=data?.totals;
  const low=products.filter(p=>p.active&&p.stock<=p.threshold).length;
  return <div className="am-shops">
    <div className="am-row">
      <select id="am-channel" aria-label="Butik" value={channel} disabled={busy} onChange={e=>{select(e.target.value as Channel);next(0);}}>
        {(Object.keys(shops) as Channel[]).map(k=><option key={k} value={k}>{shops[k][0]}</option>)}
      </select>
      <a target="_blank" rel="noreferrer" href={"https://"+shops[channel][1]+"/butik?forhandsvisa=1"}>Exempelsortiment <ArrowUpRight size={16}/></a>
      {data&&<b>{data.catalog.settings.opened?"Öppen":"Stängd"} · {{off:"Kassan ej ansluten",test:"Stripe test",live:"Stripe live"}[data.mode]}</b>}
      <button disabled={busy} onClick={()=>{edit(null);refresh(n=>n+1);}}><RefreshCw size={15}/> Uppdatera</button>
    </div>
    {t&&<div className="am-stats">
      {[["Försäljning inkl. moms",sek(t.gross-t.refunds)],["Betalda order",t.orders],["Snitt före retur",t.orders?sek(t.gross/t.orders):"–"],["Med tillval",t.extras],["Att hantera",t.open],["Lågt lager",low]].map(([k,v])=><div key={k}><small>{k}</small><strong>{v}</strong></div>)}
    </div>}
    <nav aria-label="Butiksadministration">{tabs.map(([name,Icon],i)=><button key={i} disabled={busy} aria-pressed={tab===i} onClick={()=>{if(i!==tab)next(i);}}><Icon size={16}/>{name}</button>)}</nav>
    {error&&<p role="alert">{error}</p>}
    <div role="status">{busy?"Arbetar …":notice&&<span><Check size={16}/> {notice}</span>}</div>
    {data&&<fieldset disabled={busy}>
      {tab<2&&editing&&<ProductForm key={channel+editing.sku} channel={channel} item={editing} products={products} edit={!!editing.sku} cancel={()=>edit(null)} submit={submit}/>}
      {tab<2&&!editing&&<>
        <div className="am-row"><Search size={16}/><input aria-label="Sök produkt" type="search" value={query} onChange={e=>search(e.target.value)} placeholder="Produkt, artikelnummer, leverantör"/>
        <button className="am-save" onClick={()=>edit(blank)}><PackagePlus size={16}/> Ny artikel</button>
        {tab===1&&<button disabled={!items.length} onClick={()=>exportInventory(channel,items)}>Hämta lagerlista ({items.length})</button>}</div>
        {!items.length&&<p>{query?"Inga träffar.":"Sortimentet är tomt. Nya artiklar sparas som utkast tills du gör dem synliga."}</p>}
        {items.map(p=><div key={p.sku} className="am-box am-row">
          {p.images[0]&&<img alt="" src={p.images[0]} referrerPolicy="no-referrer"/>}
          <div className="am-grow"><strong>{p.name} {p.variant}</strong><small>{p.sku} · {methods[p.mode]} · {p.active?"Aktiv":"Utkast"}</small></div>
          <div>{sek(p.price_ore)}<small>Inköp {sek(p.cost)}</small></div>
          <b className={p.stock<=p.threshold?"am-red":""}>{p.stock} {p.mode==="stock"?"st":"platser"}</b>
          {tab===1&&<form className="am-row" key={p.stock} onSubmit={e=>{e.preventDefault();submit({action:"product",product:{...p,edit:true,stock:Number(new FormData(e.currentTarget).get("stock"))}});}}>
            <input name="stock" aria-label={"Antal "+p.name} type="number" min="0" required defaultValue={p.stock}/><button>Spara antal</button></form>}
          <button onClick={()=>edit(p)}>Redigera</button>
          <button onClick={()=>edit({...p,sku:"",active:false,stock:0,variant:""})}>Kopiera</button>
        </div>)}
      </>}
      {tab>=2&&tab<=4&&<>
        {tab===2&&<div className="am-row"><select aria-label="Orderstatus" value={filter} onChange={e=>{setFilter(e.target.value);paginate(0);}}>
          <option value="">Alla statusar</option>{Object.keys(labels).slice(0,10).map(k=><option key={k} value={k}>{labels[k]}</option>)}</select>
          <form className="am-row" onSubmit={e=>{e.preventDefault();find(String(new FormData(e.currentTarget).get("number")||""));paginate(0);}}>
          <input type="search" placeholder="Ordernummer" name="number" aria-label="Ordernummer" pattern="[0-9]*"/><button>Sök</button></form></div>}
        {tab===3&&<p>Flytta betalda beställningar till Tillverkas under Order. Här visas arbetskön med artikelnummer, antal och kundens text.</p>}
        {data.orders.length===0&&<p>Inga order i den här vyn.</p>}
        {data.orders.map(row=><OrderCard key={row.body.id+"-"+data.revision} row={row} products={products} submit={submit} channel={channel} settings={data.catalog.settings}/>)}
        {data.count>50&&<div className="am-row"><button disabled={page===0} onClick={()=>paginate(page-1)}>Föregående</button>{page+1} / {Math.ceil(data.count/50)}<button disabled={(page+1)*50>=data.count} onClick={()=>paginate(page+1)}>Nästa</button></div>}
      </>}
      {tab===5&&<SettingsForm key={data.revision} s={data.catalog.settings} submit={submit}/>}
      {tab===6&&<><h2>Senaste ändringar</h2>{data.log.map(l=><div className="am-item" key={l.revision}><b>{labels[l.event]||l.event} · {l.entity}</b><small>{date(l.at)} · {l.actor}</small></div>)}</>}
    </fieldset>}
  </div>;
}
