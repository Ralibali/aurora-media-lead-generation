import {createClient} from "npm:@supabase/supabase-js@2";
import Stripe from "npm:stripe@22.6.0";
import {authorizeAdminToken} from "../_shared/adminAuthorization.ts";
import {formatNotice} from "./notice.ts";
import {launchCheck,sites,visible,check,Rule,stageInventory,saveProduct,settings,reserve,release,pay,manage,requestReturn,recordRefund} from "./rules.mjs";

const env = (name:string) => Deno.env.get(name) || "";
const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false,autoRefreshToken:false}});
const key=env("BUTIK_STRIPE_KEY");
const live=/^(?:sk|rk)_live_/.test(key);
const ready=!!env("BUTIK_WEBHOOK_SECRET") && (/^(?:sk|rk)_test_/.test(key) || (live&&env("BUTIK_LIVE")==="enabled"));
const checkoutMode=live?"live":"test";
const stripe=key?new Stripe(key,{maxNetworkRetries:1}):null;
const brands:Record<string,string>=sites;
const admins=["https://auroramedia.se","https://www.auroramedia.se"];
const allowed=(origin:string,site:string)=>origin==="https://"+site||origin==="https://www."+site;
const uuid=(x:unknown)=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
function result<T>(r:{data:T,error:unknown}){
  if(r.error)throw new Error("storage");return r.data;
}
const privateRoot=env("SUPABASE_URL").replace(/\/$/,"")+"/storage/v1/object/authenticated/am-products/";
function objectPath(channel:string,reference:string){
  const prefix=privateRoot+channel+"/";
  if(!reference.startsWith(prefix))return "";
  const name=reference.slice(prefix.length);
  const match=/^([0-9a-f-]{36})\.(?:png|webp|jpg)$/.exec(name);
  return match&&uuid(match[1])?channel+"/"+name:"";
}
type ViewPhotos={settings?:{cover?:string};products?:Array<{images:string[]}>};
async function photoLinks(channel:string,view:ViewPhotos,seconds:number){
  const references=[view.settings?.cover||"",...(view.products||[]).flatMap(p=>p.images)];
  const paths=[...new Set(references.map(x=>objectPath(channel,x)).filter(Boolean))];
  const links:Record<string,string>={};
  for(let offset=0;offset<paths.length;offset+=80){
    const chunk=paths.slice(offset,offset+80);
    const signed=result(await db.storage.from("am-products").createSignedUrls(chunk,seconds));
    for(const entry of signed||[]){
      if(entry.path&&chunk.includes(entry.path)&&entry.signedUrl&&!entry.error){
        links[privateRoot+entry.path]=entry.signedUrl;
      }
    }
  }
  return links;
}
async function publicCatalog(channel:string,catalog:Parameters<typeof visible>[0]){
  const view=visible(catalog);
  if(!view.opened||!view.products||!view.settings)return view;
  // Only public entries are allowed to reach the storage signing endpoint.
  const links=await photoLinks(channel,view,3600);
  const display=(url:string)=>{
    if(!url)return "";
    if(!links[url])throw Error("photo unavailable");
    return links[url];
  };
  return {...view,settings:{...view.settings,cover:display(view.settings.cover||"")},
    products:view.products.map((p:{images:string[]})=>({...p,images:p.images.map(display)}))};
}
async function state(channel:string){
  return result(await db.from("am_channels").select("revision,catalog").eq("channel",channel).single())!;
}
async function lookup(channel:string,id:string){
  check(uuid(id));
  return result(await db.from("am_orders").select("number,body").eq("channel",channel).eq("id",id).maybeSingle());
}
async function wholesaleDrafts(channel:string){
  const store=result(await db.from("commerce_ops_stores").select("id").eq("shop_domain",brands[channel])
    .eq("active",true).eq("platform","manual").maybeSingle());
  if(!store)return [];
  return result(await db.from("commerce_ops_catalog").select("external_id,title,category,description,metadata")
    .eq("store_id",store.id).eq("source","import").eq("active",false)
    .contains("metadata",{import_kind:"wholesale_draft_v1",publication_status:"draft_only",channel})
    .order("title").limit(1000))||[];
}
type Change={event:string,actor:string,entity:string,order?:object,catalog?:object};
async function commit(channel:string,version:number,c:Change) {
  const v=result(await db.rpc("am_commit",{p_channel:channel,p_revision:version,p_catalog:c.catalog??null,
    p_order:c.order??null,p_event:c.event,p_actor:c.actor,p_entity:c.entity}));
  check(v!==-1,"En annan ändring hann före. Uppdatera sidan och försök igen.");
}
const mailKey=env("BUTIK_RESEND_KEY")||env("RESEND_API_KEY");
const sandboxTo=env("BUTIK_TEST_RECIPIENT");
const mailReady=!!mailKey&&(live||!!sandboxTo);
// Set only after the deployed client accepts versioned terms and serves /butik/angra
// while the catalog is closed. An empty allowlist keeps every shop closed.
const clientChannels=new Set(env("BUTIK_CLIENT_READY_CHANNELS").split(",").map(x=>x.trim()).filter(x=>Object.hasOwn(sites,x)));
async function queueReady(channel:string){
  const {data,error}=await db.rpc("am_notice_channels");
  return !error&&Array.isArray(data)&&data.includes(channel);
}
async function channelReady(channel:string){
  return mailReady&&clientChannels.has(channel)&&await queueReady(channel);
}
// Sales figures count only orders paid in the active Stripe mode. Until the pending
// am_mode_totals migration is installed, fall back to every paid order and say so.
async function salesTotals(channel:string){
  const scoped=await db.rpc("am_mode_totals",{p_channel:channel,p_mode:checkoutMode});
  if(!scoped.error)return {figures:scoped.data,scope:checkoutMode};
  // PostgREST answers 404 (PGRST202) for a function it does not know. Any other error stops the list.
  if(scoped.status!==404&&scoped.error.code!=="PGRST202")throw new Error("storage");
  return {figures:result(await db.rpc("am_totals",{p_channel:channel})),scope:"all"};
}
async function deliver(channel:string,id:string){
  try{
    if(!await channelReady(channel))return false;
    const pending=result(await db.from("am_mail").select("kind,stamp").eq("channel",channel).eq("id",id).is("sent_at",null).order("stamp"));
    if(!pending?.length)return true;
    const row=await lookup(channel,id);
    if(!row||row.body.checkoutMode!==checkoutMode||!mailReady||!row.body.email||live&&!ready)return false;
    for(const n of pending){
      const mail=formatNotice(row.body,row.number,n.kind,Number(n.stamp));
      const response=await fetch("https://api.resend.com/emails",{
        method:"POST",signal:AbortSignal.timeout(6000),
        headers:{"Authorization":"Bearer "+mailKey,"Content-Type":"application/json","Idempotency-Key":channel+"-"+id+"-"+n.kind+"-"+n.stamp},
        body:JSON.stringify({to:[live?row.body.email:sandboxTo],reply_to:"info@auroramedia.se",...mail})
      });
      if(!response.ok||!(await response.json()).id)return false;
      result(await db.from("am_mail").update({sent_at:new Date().toISOString()}).eq("channel",channel).eq("id",id).eq("kind",n.kind).eq("stamp",n.stamp).is("sent_at",null));
    }
    return true;
  }catch{return false;}
}
async function allow(req:Request,channel:string,kind:string,limit:number){
  const addr=req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()||"shared";
  const bytes=new TextEncoder().encode(env("BUTIK_WEBHOOK_SECRET")+"|"+channel+"|"+kind+"|"+addr+"|"+Math.floor(Date.now()/86400000));
  const digest=await crypto.subtle.digest("SHA-256",bytes);
  const p_bucket=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("");
  return result(await db.rpc("am_limit",{p_bucket,p_limit:limit}))===true;
}
async function settle(channel:string,id:string,session:Stripe.Checkout.Session) {
  const {revision,catalog}=await state(channel);
  const old=(await lookup(channel,id))?.body;
  check(old&&old.checkoutMode===checkoutMode&&old.channel===channel&&session.metadata?.order===id&&session.metadata?.channel===channel&&
    (!old.session||old.session===session.id)&&session.livemode===live);
  if(session.status==="expired"&&old.status==="reserved") {
    await commit(channel,revision,{catalog:release(catalog,old),order:{...old,items:old.items.map((item:{text:string})=>({...item,text:""})),status:"expired"},event:"expired",actor:"stripe",entity:id});
  }else if(session.payment_status==="paid"){
    if(!await queueReady(channel))throw new Error("notice migration required");
    const order=pay(old,session,Date.now());
    if(order!==old)await commit(channel,revision,{order,event:"paid",actor:"stripe",entity:id});
    if(!await deliver(channel,id))throw new Error("pending notice");
  }
}
async function webhook(req:Request) {
  if(!stripe||!env("BUTIK_WEBHOOK_SECRET"))return new Response(null,{status:503});
  let e:Stripe.Event;
  try {
    e=await stripe.webhooks.constructEventAsync(await req.text(),req.headers.get("stripe-signature")||"",
      env("BUTIK_WEBHOOK_SECRET"),undefined,Stripe.createSubtleCryptoProvider());
  }catch{return new Response(null,{status:400});}
  if(e.livemode!==live)return new Response(null,{status:400});
  try {
    if(["checkout.session.completed","checkout.session.async_payment_succeeded","checkout.session.expired"].includes(e.type)){
      const s=e.data.object as Stripe.Checkout.Session;
      if(s.metadata?.app==="aurora-butik"&&Object.hasOwn(sites,s.metadata.channel)){
        await settle(s.metadata.channel,s.metadata.order,s);
      }
    }else if(e.type==="charge.refunded"){
      const charge=e.data.object as Stripe.Charge;
      const meta=charge.metadata;
      if(meta?.app==="aurora-butik"&&Object.hasOwn(sites,meta.channel)){
        const channel=meta.channel;
        const {revision}=await state(channel);
        const old=(await lookup(channel,meta.order))?.body;
        check(old?.payment&&old.checkoutMode===checkoutMode&&old.payment===charge.payment_intent&&charge.currency==="sek");
        const updated=recordRefund(old,charge.amount_refunded);
        if(updated!==old)await commit(channel,revision,{order:updated,event:"refund",actor:"stripe",entity:meta.order});
      }
    }
    return new Response("ok");
  }catch{return new Response("retry",{status:500});}
}

export async function handle(req:Request){
  const origin=req.headers.get("origin")||"";
  const url=new URL(req.url);
  if(req.method==="POST"&&url.searchParams.get("stripe")==="1")return webhook(req);
  const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin",
    "Access-Control-Allow-Headers":"authorization,content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
  if(admins.includes(origin)||Object.values(sites).some(site=>allowed(origin,site)))headers["Access-Control-Allow-Origin"]=origin;
  const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST"||!headers["Access-Control-Allow-Origin"])return reply({},403);
  try{
    const max=admins.includes(origin)?2900000:18000;
    check(Number(req.headers.get("content-length")||0)<=max);
    const raw=await req.text();check(raw.length<=max);
    const b=JSON.parse(raw);
    const channel:string=b.channel;
    check(Object.hasOwn(sites,channel));
    const admin=admins.includes(origin);
    let actor="guest";
    if(admin){
      const token=req.headers.get("authorization")?.replace(/^Bearer /,"")||"";
      if(!token.includes(".")||!await authorizeAdminToken(token))return reply({error:"Personlig administratörsinloggning med två steg krävs."},403);
      const {data:{user}}=await db.auth.getUser(token);
      if(!user||user.app_metadata?.aurora_admin!==true||!/^ey/.test(token))return reply({},403);
      const claims=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
      if(claims.aal!=="aal2"||claims.sub!==user.id)return reply({},403);
      actor=user.id;
    }else if(!allowed(origin,brands[channel]))return reply({},403);
    if(!admin&&["checkout","withdraw","return","cancel","receipt"].includes(b.action)){
      const permitted=await allow(req,channel,b.action,b.action==="receipt"?120:b.action==="checkout"?10:15);
      if(!permitted)return reply({error:"För många försök. Vänta en stund eller kontakta info@auroramedia.se."},429);
    }
    const {revision,catalog}=await state(channel);
    if(admin){
      if(b.action==="upload"){
        const extensions:Record<string,string>={"image/jpeg":"jpg","image/webp":"webp","image/png":"png"};
        check(typeof b.data==="string"&&Object.hasOwn(extensions,b.mime));
        const bytes=Uint8Array.from(atob(b.data),v=>v.charCodeAt(0));
        check(bytes.length>16&&bytes.length<=2097152);
        const magic=(start:number,n:number)=>String.fromCharCode(...bytes.slice(start,start+n));
        check((b.mime==="image/jpeg"&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
          (b.mime==="image/png"&&bytes[0]===137&&magic(1,3)==="PNG")||
          (b.mime==="image/webp"&&magic(0,4)==="RIFF"&&magic(8,4)==="WEBP"));
        const name=channel+"/"+crypto.randomUUID()+"."+extensions[b.mime];
        const bucket=db.storage.from("am-products");
        result(await bucket.upload(name,bytes,{contentType:b.mime,upsert:false}));
        const preview=result(await bucket.createSignedUrl(name,600));
        return reply({url:privateRoot+name,preview:preview?.signedUrl});
      }
      if(b.action==="list"){
        const page=Number.isSafeInteger(b.page)&&b.page>=0?b.page:0;
        let orders=db.from("am_orders").select("number,body",{count:"exact"}).eq("channel",channel);
        if(b.status==="retention"){
          const now=new Date(),date=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-38,1));
          orders=orders.in("body->>status",["done","refunded"]).lt("created_at",date.toISOString());
        }else if(b.status)orders=orders.eq("body->>status",b.status);
        if(b.email){
          check(typeof b.email==="string"&&b.email.length<=180&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email));
          orders=orders.eq("body->>email",b.email.trim());
        }
        if(b.number){check(/^\d{1,15}$/.test(b.number));orders=orders.eq("number",b.number);}
        const [rows,log,totals]=await Promise.all([
          b.withOrders===true?orders.order("number",{ascending:false}).range(page*50,page*50+49):{data:[],count:0,error:null},
          db.from("am_log").select("*").eq("channel",channel).order("revision",{ascending:false}).limit(75),
          salesTotals(channel)]);
        const drafts=b.drafts===true?await wholesaleDrafts(channel):undefined;
        const waiting=result(await db.from("am_mail").select("id,kind").eq("channel",channel).is("sent_at",null).limit(100));
        const previews=b.previews===true?await photoLinks(channel,catalog,600):{};
        return reply({revision,catalog,previews,drafts,waiting,mailReady:await channelReady(channel),clientReady:clientChannels.has(channel),orders:result(rows),count:rows.count,log:result(log),totals:totals.figures,totalsScope:totals.scope,mode:!ready?"off":live?"live":"test"});
      }
      check(b.revision===revision,"Uppdatera sidan. Lagret eller ordern har ändrats.");
      if(b.action==="stage_inventory"){
        check(b.confirmed===true,"Kontrollera urvalet innan du sparar.");
        const updated=stageInventory(channel,catalog,await wholesaleDrafts(channel),b.entries);
        await commit(channel,revision,{event:"stage_inventory",actor,entity:String(b.entries.length),catalog:updated});
        return reply({ok:true,staged:b.entries.length});
      }
      if(b.action==="product"){
        if(!b.product.edit&&b.product.draftRef){
          const rows=await wholesaleDrafts(channel);
          const draft=rows.find(row=>row.external_id===b.product.draftRef);
          check(draft?.metadata?.status==="pending_source_check"&&draft.metadata.internal_source_url,
            "Källan kan inte användas för en artikel i den här butiken.");
        }
        const updated=saveProduct(catalog,b.product);
        check(Array.isArray(b.product.images)&&b.product.images.every((url:string)=>!!objectPath(channel,url)),"Använd bildfiler uppladdade i denna butik.");
        if(b.product.active){
          const p=updated.products.find((x:{sku:string})=>x.sku===b.product.sku.trim().toUpperCase());
          check(p?.compliance&&p.maker&&p.identifier,"Kontrollera produktuppgifter, säkerhet och bildrättigheter före visning.");
          const signed=await photoLinks(channel,{products:[p]},600);
          check(p.images.every((url:string)=>!!signed[url]),"Bilden kunde inte läsas i den privata lagringen.");
        }
        await commit(channel,revision,{event:"product",actor,entity:b.product.sku,catalog:updated});
      }else if(b.action==="settings"){
        const s={...settings(b.settings),version:crypto.randomUUID(),checkoutMode};
        if(s.opened){
          check(await channelReady(channel),"Verifiera butikens kundflöde och anslut ordermejl före öppning.");
          check(!s.cover||!!objectPath(channel,s.cover),"Använd en godkänd omslagsbild i butikens lagring.");
          launchCheck({...catalog,settings:s},!live);
          await publicCatalog(channel,{...catalog,settings:s});
        }
        if(s.opened)check(ready&&catalog.products.some((p:{active:boolean,stock:number})=>p.active&&p.stock>0),"Verifiera kassan och lägg till minst en tillgänglig vara.");
        await commit(channel,revision,{event:s.opened?"open":"closed",entity:channel,actor,catalog:{...catalog,settings:s}});
      }else{
        const o=(await lookup(channel,b.id))?.body;check(o);
        if(["sync","refund","retry_notice","fulfill","restock"].includes(b.action))check(o.checkoutMode===checkoutMode,"Ordern tillhör en annan betalningsmiljö.");
        if(b.action==="retry_notice"){
          check(await deliver(channel,o.id),"Mejlet är fortfarande i kö. Kontrollera avsändare och anslutning.");
        }else if(b.action==="fulfill"){
          if(b.status==="sent")check(await queueReady(channel),"Ordermejl behöver anslutas före leverans.");
          await commit(channel,revision,{order:manage(o,b),event:b.status||"note",actor,entity:o.id});
          if(b.status==="sent")return reply({ok:true,sent:await deliver(channel,o.id)});
        }else if(b.action==="restock"){
          check(o.status==="refunded"&&!o.restocked&&b.confirm===o.id);
          await commit(channel,revision,{order:{...o,restocked:true},catalog:release(catalog,o),event:"restock",actor,entity:o.id});
        }else if(b.action==="sync"&&stripe&&o.status==="reserved"){
          if(o.session)await settle(channel,o.id,await stripe.checkout.sessions.retrieve(o.session));
          else {
            check(Date.now()>o.expires+60000,"Reservationen är fortfarande aktiv.");
            // A network timeout may have left a live session. Reconcile by idempotent retry or Stripe metadata before releasing.
            const sessions=stripe.checkout.sessions.list({created:{gte:Math.floor(o.created/1000)-60,lte:Math.ceil(o.expires/1000)},limit:100});
            for await(const session of sessions)if(session.metadata?.app==="aurora-butik"&&session.metadata?.channel===channel&&session.metadata?.order===o.id){
              await settle(channel,o.id,session);return reply({ok:true});
            }
            await commit(channel,revision,{catalog:release(catalog,o),order:{...o,items:o.items.map((item:{text:string})=>({...item,text:""})),status:"expired"},actor,entity:o.id,event:"expired"});
          }
        }else if(b.action==="refund"&&stripe&&ready){
          check(o.payment&&o.refunded<o.total&&b.confirm===o.id&&o.status!=="reserved");
          check(Number.isSafeInteger(b.amount)&&b.amount>0&&b.amount<=o.total-o.refunded);
          // Authorize one refund against this version. Never release physical stock automatically.
          const refund=await stripe.refunds.create({payment_intent:o.payment,amount:b.amount,
            metadata:{actor,channel,order:o.id}},{idempotencyKey:"refund-"+channel+"-"+o.id+"-"+o.refunded});
          return reply({ok:true,refund:refund.status});
        }else throw new Rule("Okänd åtgärd.");
      }
      return reply({ok:true});
    }
    if(b.action==="catalog"){
      if(!catalog.settings.opened||!ready||catalog.settings.checkoutMode!==checkoutMode||!await channelReady(channel))return reply({opened:false});
      launchCheck(catalog,!live);
      return reply({...await publicCatalog(channel,catalog),test:!live});
    }
    if(b.action==="withdraw"){
      check(b.confirmed===true&&typeof b.number==="string"&&/^[1-9][0-9]{0,14}$/.test(b.number),"Kontrollera orderuppgifterna.");
      const row=result(await db.from("am_orders").select("body").eq("channel",channel).eq("number",b.number).maybeSingle());
      const old=row?.body;
      check(old,"Kontrollera orderuppgifterna.");
      const order=requestReturn(old,b);
      check(await queueReady(channel),"Kunde inte registrera meddelandet. Försök igen eller kontakta kundservice.");
      if(order!==old)await commit(channel,revision,{actor,order,entity:old.id,event:"return"});
      const receipt=order.withdrawals.find((r:{message:string;name:string})=>r.message===b.message.trim()&&r.name===b.name.trim());
      return reply({ok:true,at:receipt.at,sent:await deliver(channel,old.id)});
    }
    if(b.action==="return"){
      const old=(await lookup(channel,b.id))?.body;
      check(old,"Kontrollera orderuppgifterna.");
      const order=requestReturn(old,b);
      check(await queueReady(channel),"Kunde inte registrera meddelandet. Försök igen eller kontakta kundservice.");
      if(old!==order)await commit(channel,revision,{actor,order,entity:old.id,event:"return"});
      return reply({ok:true,at:order.request.at,sent:await deliver(channel,old.id)});
    }
    if(b.action==="receipt"){
      const row=await lookup(channel,b.id);check(row);
      const o=row!.body;
      return reply({number:row!.number,paid:!!o.paidAt,status:o.status,total:o.total,tracking:o.tracking||"",requested:!!o.request,items:o.items.map((p:{name:string,quantity:number})=>({name:p.name,quantity:p.quantity}))});
    }
    if(b.action==="cancel"){
      const old=(await lookup(channel,b.id))?.body;
      check(old&&stripe&&old.checkoutMode===checkoutMode);
      if(old.status==="reserved"&&old.session){
        const snap=await stripe!.checkout.sessions.retrieve(old.session);
        const end=snap.status==="open"?await stripe!.checkout.sessions.expire(old.session):snap;
        await settle(channel,b.id,end);
        return reply({cancelled:end.status==="expired"});
      }
      return reply({cancelled:old.status==="expired"});
    }
    check(b.action==="checkout"&&ready&&stripe&&catalog.settings.opened&&uuid(b.id),"Kassan är stängd.");
    launchCheck(catalog,!live);
    check(catalog.settings.checkoutMode===checkoutMode&&await channelReady(channel)&&b.accepted===true&&catalog.settings.version===b.termsVersion,"Villkoren eller betalningen har ändrats. Ladda om sidan.");
    const existing=(await lookup(channel,b.id))?.body;
    const now=Date.now();
    if(existing)check(existing.checkoutMode===checkoutMode&&existing.status==="reserved"&&existing.expires>now&&existing.version===catalog.settings.version,"Reservationen har löpt ut. Uppdatera varukorgen.");
    const hold=reserve(channel,existing?release(catalog,existing):catalog,b,existing?.created||now);
    if(existing)check(existing.status==="reserved"&&existing.expires>now&&existing.total===hold.order.total&&
      JSON.stringify(existing.items.map((p:{sku:string,quantity:number,text:string})=>[p.sku,p.quantity,p.text]))===JSON.stringify(hold.order.items.map((p:{sku:string,quantity:number,text:string})=>[p.sku,p.quantity,p.text])),"Varukorgen har ändrats.");
    else await commit(channel,revision,{...hold,event:"reserve",actor,entity:b.id});
    const o=existing||hold.order;
    const metadata={app:"aurora-butik",channel,order:o.id};
    const base=origin+"/butik";
    const session=existing?.session?await stripe!.checkout.sessions.retrieve(existing.session):
      await stripe!.checkout.sessions.create({
        mode:"payment",locale:"sv",metadata,payment_intent_data:{metadata},
        payment_method_types:["card"],shipping_address_collection:{allowed_countries:["SE"]},
        shipping_options:[{shipping_rate_data:{type:"fixed_amount",fixed_amount:{amount:o.shipping,currency:"sek"},display_name:o.shipping?"Frakt":"Fri frakt"}}],
        line_items:o.items.map((p:{name:string,variant:string,quantity:number,price:number})=>({quantity:p.quantity,
          price_data:{currency:"sek",unit_amount:p.price,product_data:{name:[p.name,p.variant].filter(Boolean).join(" · ")}}})),
        expires_at:Math.floor(o.expires/1000),success_url:base+"#order="+o.id,cancel_url:base+"#avbruten="+o.id
      },{idempotencyKey:"checkout-"+channel+"-"+o.id});
    if(!existing?.session){
      // Never return a payment URL until the order is bound to this session.
      const current=await state(channel);
      const stored=(await lookup(channel,b.id))?.body;
      check(stored?.status==="reserved"&&(!stored.session||stored.session===session.id));
      if(!stored.session)await commit(channel,current.revision,{actor,entity:b.id,event:"checkout",order:{...stored,session:session.id}});
    }
    check(session.status==="open"&&session.url,"Kassan är inte längre öppen.");
    return reply({url:session.url});
  }catch(e){
    return e instanceof Rule?reply({error:e.message},admins.includes(origin)?200:409):reply({error:"Kunde inte slutföra. Försök igen."},503);
  }
}
