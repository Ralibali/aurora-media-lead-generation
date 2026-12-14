// All amounts in öre. Functions never trust prices, order states or stock from the browser.
export const sites = {hons:"honsgarden.se",odling:"odlingsdagboken.com",agility:"agilitymanager.se"};
export const channelNames = {hons:"Hönsgården",odling:"Odlingsdagboken",agility:"AgilityManager"};
export class Rule extends Error {}
export function check(value,message="Kontrollera uppgifterna.") {
  if(!value) throw new Rule(message);
}
function str(input,max=150,required=false) {
  const value=typeof input==="string"?input.trim():"";
  check(value.length<=max && (!required||value.length>0),"Fyll i obligatoriska uppgifter och kontrollera textlängden.");
  return value;
}
function num(n,max=10000000,min=0) {
  check(Number.isSafeInteger(n)&&n>=min&&n<=max,"Kontrollera antal och belopp.");
  return n;
}
function link(raw,required=false) {
  const x=str(raw,1200,required);
  if(x) check(/^https:\/\/[a-z\d][a-z\d.-]+\.[a-z]{2,}(?:[/?][^\s]*)?$/i.test(x),"Använd en giltig https-adress.");
  return x;
}
export function settings(x) {
  const opened=x.opened===true;
  const s={opened,shipping:num(x.shipping),free:num(x.free),email:str(x.email,180,opened),
    seller:str(x.seller,180,opened),reg:str(x.reg,32,opened),address:str(x.address,300,opened),
    delivery:str(x.delivery,260,opened),terms:str(x.terms,16000,opened),privacy:link(x.privacy,opened),
    phone:str(x.phone,50),returns:str(x.returns,300),notice:str(x.notice,16000),dataReviewed:x.dataReviewed===true,
    hero:str(x.hero,85),cover:link(x.cover), intro:str(x.intro,200)};
  check(!s.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email),"Kontrollera e-postadressen.");
  check(!opened||x.reviewed===true,"Kontrollera villkoren före öppning.");
  return {...s,reviewed:x.reviewed===true};
}
export function saveProduct(catalog,x) {
  const sku=str(x.sku,48,true).toUpperCase();
  check(/^[A-Z0-9][A-Z0-9_-]*$/.test(sku),"Använd A–Z, 0–9 och bindestreck i artikelnummer.");
  const old=catalog.products.find(p=>p.sku===sku);
  check(x.edit===!!old,"Artikelnumret har ändrats eller används redan.");
  const active=x.active===true;
  check(["stock","supplier","print"].includes(x.mode));
  const images=[...new Set((x.images||[]).map(u=>link(u,true)))];
  check(images.length<=6&&(!active||images.length),"Lägg till 1–6 produktbilder innan du publicerar.");
  const related=[...new Set(x.related||[])];
  check(related.length<=8&&related.every(k=>k!==sku&&catalog.products.some(p=>p.sku===k)),"Kontrollera kompletterande artiklar.");
  const draftRef=old?.draftRef||(!old&&x.draftRef?str(x.draftRef,180,true):undefined);
  if(!old&&draftRef){
    check(!active,"Spara som utkast före publicering.");
    check(!catalog.products.some(y=>y.draftRef===draftRef),"Utkastet är redan kopplat till en artikel.");
  }
  const incomplete=!!old?.draftRef&&!old.active&&!active&&(old.mode==="stock"||old.mode==="supplier")&&(old.stock===null||old.price_ore===null);
  const p={sku,active,images,related,maker:str(x.maker,600),responsible:str(x.responsible,600),
    safety:str(x.safety,1800),identifier:str(x.identifier,130),compliance:x.compliance===true,...(draftRef?{draftRef}:{}),name:str(x.name,110,true),category:str(x.category,72,true),
    description:str(x.description,3200,active),variant:str(x.variant,72),group:str(x.group,64),
    price_ore:incomplete&&old.price_ore===null&&x.price_ore===null?null:num(x.price_ore,10000000,1),
    cost:!active&&draftRef&&x.cost===null?null:num(x.cost),mode:x.mode,
    stock:incomplete&&old.stock===null&&x.stock===null?null:num(x.stock,1000000),
    lead:str(x.lead,130,active),featured:!!x.featured,sort_order:num(x.sort_order,99999),
    prompt:str(x.prompt,90),vat:!active&&draftRef&&x.vat===null?null:num(x.vat,100),threshold:num(x.threshold,1000000),
    supplier:str(x.supplier,160),production:str(x.production,600)};
  check(!old||old.mode===p.mode,"Skapa nytt artikelnummer för en annan leveranstyp.");
  check(!p.group||p.variant,"Ange ett variantnamn.");
  check(!p.group||!catalog.products.some(y=>y.sku!==p.sku&&y.group===p.group&&y.variant===p.variant),"Varianten finns redan.");
  return {...catalog,products:[...catalog.products.filter(y=>y.sku!==sku),p]};
}
export function visible(catalog) {
  const s=catalog.settings;
  if(!s.opened)return {opened:false};
  const products=catalog.products.filter(p=>p.active).map(p=>({
    sku:p.sku,name:p.name,category:p.category,variant:p.variant,group:p.group,featured:p.featured,
    identifier:p.identifier,maker:p.maker,responsible:p.responsible,safety:p.safety,
    images:p.images,description:p.description,price_ore:p.price_ore,mode:p.mode,lead:p.lead,prompt:p.prompt,
    sort_order:p.sort_order,stock:p.stock,related:p.related.filter(k=>catalog.products.some(y=>y.sku===k&&y.active))
  }));
  return {opened:true,settings:s,products};
}
export function reserve(channel,catalog,body,now) {
  check(Object.hasOwn(sites,channel)&&catalog.settings.opened,"Butiken är stängd.");
  check(Array.isArray(body.lines)&&body.lines.length>0&&body.lines.length<=30);
  const updated=structuredClone(catalog);
  let subtotal=0,cost=0;
  const items=body.lines.map(l=>{
    const p=updated.products.find(x=>x.sku===l.sku&&x.active);
    check(p,"Varan är inte längre tillgänglig.");
    const quantity=num(l.quantity,50,1);
    check(p.stock>=quantity,"Antalet har ändrats för "+p.name+". Uppdatera varukorgen.");
    p.stock-=quantity; // stock for custom work represents available production slots
    const text=p.prompt?str(l.text,160,true):"";
    subtotal+=p.price_ore*quantity; cost+=p.cost*quantity;
    return {sku:p.sku,name:p.name,variant:p.variant,price:p.price_ore,vat:p.vat,quantity,mode:p.mode,
      lead:p.lead,text,prompt:p.prompt,extra:l.extra===true};
  });
  const s=catalog.settings;
  const shipping=s.free>0&&subtotal>=s.free?0:s.shipping;
  const total=num(subtotal+shipping,99999999,300);
  check(body.total===total,"Priset har ändrats. Ladda om sidan innan du fortsätter.");
  const order={channel,id:body.id,status:"reserved",items,total,shipping,subtotal,cost,refunded:0,created:now,checkoutMode:s.checkoutMode,
    expires:now+2100000,terms:s.terms,seller:s.seller,delivery:s.delivery,notice:s.notice,version:s.version,
    contact:[s.seller,s.reg,s.address,s.email,s.phone,"Returadress · "+(s.returns||s.address)].filter(Boolean).join("\n")};
  return {catalog:updated,order};
}
export function release(catalog,order) {
  const updated=structuredClone(catalog);
  for(const item of order.items) {
    const p=updated.products.find(x=>x.sku===item.sku);
    check(p,"Okänt artikelnummer.");
    p.stock+=item.quantity;
  }
  return updated;
}
export function pay(order,session,now) {
  check(session.metadata?.channel===order.channel&&session.metadata?.order===order.id&&
    (!order.session||session.id===order.session)&&session.currency==="sek"&&session.amount_total===order.total&&
    session.payment_status==="paid"&&session.payment_intent,"Betalningen stämmer inte med ordern.");
  if(order.paidAt){ check(session.payment_intent===order.payment); return order; }
  check(order.status==="reserved","Kontrollera betalningen manuellt.");
  const ship=session.collected_information?.shipping_details??session.shipping_details;
  return {...order,status:ship?.address?"paid":"review",paidAt:now,payment:session.payment_intent,session:session.id,
    email:session.customer_details?.email,name:ship?.name??session.customer_details?.name,address:ship?.address};
}
export const steps={paid:["making","packing","review"],making:["packing","review"],packing:["sent","review"],
  sent:["done","return","review"],done:["return"],return:["review","done"],review:["packing","making","return","done"]};
export function manage(order,body) {
  const next=body.status;
  check(order.paidAt&&(!next||steps[order.status]?.includes(next)),"Ordern kan inte flyttas dit.");
  const tracking=link(body.tracking??order.tracking);
  return {...order,status:next||order.status,tracking,note:str(body.note??order.note,1200),
    ...(next==="sent"?{sentAt:Date.now()}:{})};
}
export function requestReturn(order,x) {
  check(order.paidAt&&order.status!=="refunded"&&order.email&&
    str(x.email,180,true).toLowerCase()===order.email.toLowerCase(),"Kontrollera orderuppgifterna.");
  const message=str(x.message,1200,true);
  const name=str(x.name,150,!!x.confirmed);
  const records=order.withdrawals||[];
  if(records.some(r=>r.message===message&&r.name===name)||order.request&&!x.confirmed)return order;
  const request={name,at:Math.max(Date.now(),(order.request?.at||0)+1),message,was:order.status};
  return {...order,status:"return",request,withdrawals:[...records,request]};
}
export function recordRefund(order,amount) {
  num(amount,order.total);
  if(amount<=order.refunded)return order;
  return {...order,status:amount===order.total?"refunded":"review",refunded:amount};
}

export function launchCheck(catalog,sandbox=false){
  const s=catalog.settings;
  check(sandbox||typeof s.phone==="string"&&/^\+?[\d ()-]+$/.test(s.phone)&&/^\d{7,15}$/.test(s.phone.replace(/\D/g,"")),"Ange företagets telefonnummer i köpinformationen före skarpa köp. Du kan fortsätta i testläge utan nummer.");
  check(s.reviewed&&s.dataReviewed&&s.returns&&s.notice&&s.terms&&s.version&&s.privacy&&s.email&&s.seller&&s.address&&s.reg&&s.delivery,"Granska säljaruppgifter, returadress, integritet och villkor.");
  check((s.shipping===0||s.terms.includes((s.shipping/100).toLocaleString("sv-SE")+" kr"))&&(s.free===0||s.terms.includes((s.free/100).toLocaleString("sv-SE")+" kr")),"Frakten måste stämma med de granskade villkoren.");
  for(const p of catalog.products.filter(p=>p.active)){
    check(p.compliance&&p.maker&&p.identifier&&p.images.length>0&&p.lead&&Number.isSafeInteger(p.stock)&&p.stock>=0&&p.price_ore>0&&Number.isSafeInteger(p.cost)&&Number.isSafeInteger(p.vat),
      "Verifiera bilder, produktidentitet, kontaktuppgifter och säkerhet för "+p.name+".");
  }
}

// Inventory files contain quantities and retail prices only. Source content is
// fetched by the server, so a file cannot supply an image, supplier or active flag.
export function stageInventory(channel, catalog, drafts, entries) {
  check(Object.hasOwn(sites,channel));
  check(Array.isArray(entries)&&entries.length>=1&&entries.length<=100,"Välj mellan 1 och 100 rader.");
  const byRef=new Map(drafts.map(d=>[d.external_id,d]));
  // A linked inactive stock draft accepts one initial inventory count. Keep any existing retail price.
  const awaitsCount=p=>p.active===false&&p.mode==="stock"&&!!p.draftRef&&p.stock===null;
  const taken=new Set(catalog.products.filter(p=>!awaitsCount(p)).map(p=>p.draftRef).filter(Boolean));
  const pending=new Map();
  let next=catalog;
  for(const entry of entries){
    check(entry&&typeof entry==="object"&&!Array.isArray(entry));
    const {external_id,ref,antal,kundpris_ore,produkt}=entry;
    const d=byRef.get(external_id);
    const m=d?.metadata;
    check(typeof ref==="string"&&/^[A-Z0-9][A-Z0-9_-]{1,47}$/.test(ref)&&m?.review_ref===ref&&
      d.title===produkt&&m.channel===channel&&m.status==="pending_source_check"&&
      m.publication_status==="draft_only"&&m.internal_source_url,
      "Underlaget matchar inte ett granskningsbart utkast för "+channelNames[channel]+".");
    check(!taken.has(external_id)&&!m.possible_cross_listing?.candidate_refs?.some(other=>taken.has(other)),
      ref+" är redan kopplad eller kan vara samma vara som en annan rad.");
    const existing=catalog.products.find(p=>p.sku===ref||p.draftRef===external_id);
    check(!existing||(existing.sku===ref&&existing.draftRef===external_id&&awaitsCount(existing)),
      "Artikelnummer "+ref+" används redan.");
    check(![...taken].some(id=>byRef.get(id)?.metadata.possible_cross_listing?.candidate_refs?.includes(external_id)),
      ref+" kan vara en dubblett av en annan rad.");
    taken.add(external_id);
    num(antal,1000000);
    num(kundpris_ore,10000000,1);
    if(existing){
      check(existing.price_ore===null||existing.price_ore===kundpris_ore,ref+" har ett annat kundpris i butiken. Jämför priserna före import.");
      next={...next,products:next.products.map(p=>p.sku===ref?{...p,stock:antal,price_ore:kundpris_ore}:p)};
      continue;
    }
    pending.set(external_id,ref);
    next=saveProduct(next,{edit:false,active:false,compliance:false,sku:ref,draftRef:external_id,
      name:d.title,category:d.category,description:d.description,variant:m.variant||"",supplier:m.supplier,
      identifier:m.ean||m.supplier_sku||"",price_ore:kundpris_ore,stock:antal,vat:null,cost:null,
      images:[],mode:"stock",lead:catalog.settings.delivery?.length<=130?catalog.settings.delivery:"",sort_order:0,threshold:3});
  }
  // Resolve both directions after allocation, independent of file order.
  const sourceToSku=new Map(next.products.filter(p=>p.draftRef).map(p=>[p.draftRef,p.sku]));
  return {...next,products:next.products.map(p=>{
    if(!pending.has(p.draftRef))return p;
    const refs=byRef.get(p.draftRef).metadata.complements||[];
    const related=[...new Set(refs.map(source=>sourceToSku.get(source)).filter(sku=>sku&&sku!==p.sku))].slice(0,8);
    return {...p,related};
  })};
}
