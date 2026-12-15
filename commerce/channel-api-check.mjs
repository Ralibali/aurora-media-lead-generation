// Real handler and Stripe signature verification. All transport is simulated;
// run with Deno --deny-net. Atomic SQL behavior is checked separately in PGlite/PG.
import assert from "node:assert/strict";
import {saveProduct,sites,channelNames} from "../supabase/functions/butik/rules.mjs";

const channels=Object.keys(sites),hook="matrix-"+crypto.randomUUID();
const base="https://shop-test.invalid",photoRoot=base+"/storage/v1/object/authenticated/am-products/";
const photoId="19ab7881-07a1-4545-91c3-66da7c6f7a43.jpg";
const adminId=crypto.randomUUID();
const token=btoa(JSON.stringify({alg:"HS256"}))+"."+btoa(JSON.stringify({sub:adminId,aal:"aal2",role:"authenticated"}))+".offline";
const states=new Map(),orders=new Map(),sessions=new Map(),drafts=new Map();
const queue=[],mailAttempts=[],stripeCalls=[],buckets=[];
const delivered=new Map();
let allowed=true,mailOutage=false,markFailure=false,signFailure=false,queueChannels=channels,serial=0,number=100,modeTotals="ok";
const totalsCalls=[];
for(const channel of channels){
  const catalog=saveProduct({products:[],settings:{opened:true,shipping:3900,free:49900,checkoutMode:"test",version:"v1",terms:"Frakt 39 kr. Fri frakt 499 kr.",notice:"Testinformation",reviewed:true,dataReviewed:true,
    phone:"+46700000000",returns:"Testadress",privacy:"https://"+sites[channel]+"/butik/integritet",seller:"Testbolag",address:"Testadress",reg:"Test",email:"test@example.org",delivery:"Testfrakt inom Sverige"}},
    {sku:"A-1",compliance:true,maker:"Testtillverkare",identifier:"TEST1",name:"Artikel för "+channel,description:"Testvara",category:"Test",images:[photoRoot+channel+"/"+photoId],
      edit:false,active:true,mode:"stock",stock:5,price_ore:21900,lead:"Två dagar",threshold:1,cost:5300,sort_order:0,vat:25});
  states.set(channel,{catalog,revision:0});
  drafts.set(channel,[{external_id:"draft-"+channel,title:"Utkast för "+channel,category:"Test",description:"Källtext",metadata:{channel,review_ref:"ITEM_42-A",publication_status:"draft_only",
    status:"pending_source_check",internal_source_url:"https://example.org/source",supplier:"Testgrossist",complements:[]}}]);
}
const key=(channel,id)=>channel+":"+id;
const json=data=>Response.json(data);
const filtered=(u,rows)=>rows.filter(row=>["channel","id","number","stamp","kind"].every(k=>!u.searchParams.has(k)||u.searchParams.get(k)==="eq."+row[k]));
const originalFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
  const req=new Request(input,init),u=new URL(req.url);
  if(u.hostname==="api.resend.com"){
    const body=await req.json(),id=req.headers.get("idempotency-key");
    mailAttempts.push({id,body});
    assert.deepEqual(body.to,["test@example.org"],"test recipient only");
    if(mailOutage)return new Response("offline",{status:503});
    if(!delivered.has(id))delivered.set(id,body);
    return json({id:"provider-"+id});
  }
  if(u.origin===base){
    if(u.pathname==="/auth/v1/user")return req.headers.get("authorization")==="Bearer "+token?
      json({id:adminId,app_metadata:{aurora_admin:true}}):new Response(null,{status:401});
    if(u.pathname==="/rest/v1/rpc/am_notice_channels")return queueChannels===null?Response.json({message:"missing migration"},{status:404}):json(queueChannels);
    if(u.pathname==="/rest/v1/rpc/am_limit"){buckets.push((await req.json()).p_bucket);return json(allowed);}
    if(u.pathname==="/rest/v1/am_channels")return json(states.get(u.searchParams.get("channel")?.slice(3)));
    if(u.pathname==="/rest/v1/am_orders"){
      const rows=filtered(u,[...orders.values()]);
      return json(req.headers.get("accept")?.includes("object")?rows[0]??null:rows);
    }
    if(u.pathname==="/rest/v1/am_mail"){
      const rows=filtered(u,queue).filter(r=>r.sent_at===null);
      if(req.method==="PATCH"){
        if(markFailure){markFailure=false;return Response.json({message:"simulated acknowledgment failure"},{status:503});}
        const change=await req.json();for(const r of rows)Object.assign(r,change);
        return new Response(null,{status:204});
      }
      return json(rows);
    }
    if(u.pathname==="/rest/v1/rpc/am_commit"){
      const b=await req.json(),s=states.get(b.p_channel);
      if(b.p_revision!==s.revision)return json(-1);
      if(b.p_order){
        const o=b.p_order;assert.equal(o.channel,b.p_channel);
        const old=orders.get(key(o.channel,o.id));
        if(old){
          const events=[!old.body.paidAt&&o.paidAt&&["paid",o.paidAt],!old.body.sentAt&&o.sentAt&&["sent",o.sentAt],
            old.body.request?.at!==o.request?.at&&o.request?.at&&["withdrawal",o.request.at]].filter(Boolean);
          for(const [kind,stamp] of events)if(!queue.some(q=>q.channel===o.channel&&q.id===o.id&&q.kind===kind&&q.stamp===stamp))queue.push({channel:o.channel,id:o.id,kind,stamp,sent_at:null});
        }
        orders.set(key(o.channel,o.id),{channel:o.channel,id:o.id,number:old?.number??++number,body:o});
      }
      if(b.p_catalog)s.catalog=b.p_catalog;
      return json(++s.revision);
    }
    if(u.pathname==="/rest/v1/am_log")return json([]);
    if(u.pathname==="/rest/v1/rpc/am_totals")return json({orders:0,gross:0,cost:0,refunds:0,extras:0,open:0});
    if(u.pathname==="/rest/v1/rpc/am_mode_totals"){
      totalsCalls.push(await req.json());
      if(modeTotals==="missing")return Response.json({code:"PGRST202",message:"Could not find the function public.am_mode_totals"},{status:404});
      if(modeTotals==="unknown")return Response.json({message:"Not found"},{status:404});
      if(modeTotals==="broken")return Response.json({code:"XX000",message:"simulated database failure"},{status:500});
      return json({orders:1,gross:21900,cost:5300,refunds:0,extras:0,open:1});
    }
    if(u.pathname==="/rest/v1/commerce_ops_stores"){
      const channel=channels.find(c=>u.searchParams.get("shop_domain")==="eq."+sites[c]);
      assert.equal(u.searchParams.get("active"),"eq.true");assert.equal(u.searchParams.get("platform"),"eq.manual");
      return json(channel?[{id:channel}]:[]);
    }
    if(u.pathname==="/rest/v1/commerce_ops_catalog"){
      const channel=u.searchParams.get("store_id")?.slice(3);
      assert.equal(u.searchParams.get("active"),"eq.false");
      assert.equal(JSON.parse(u.searchParams.get("metadata").slice(3)).channel,channel);
      return json(drafts.get(channel));
    }
    if(u.pathname==="/storage/v1/object/sign/am-products"){
      const b=await req.json();assert.ok([600,3600].includes(b.expiresIn));
      return json(b.paths.map(path=>({path,error:signFailure?"missing":null,signedURL:signFailure?null:"/object/sign/am-products/"+path+"?token=simulated"})));
    }
  }
  if(u.hostname==="api.stripe.com"){
    stripeCalls.push({path:u.pathname,method:req.method});
    if(u.pathname==="/v1/checkout/sessions"&&req.method==="POST"){
      const p=new URLSearchParams(await req.text()),channel=p.get("metadata[channel]"),id=p.get("metadata[order]");
      const o=orders.get(key(channel,id)).body;
      assert.equal(p.get("line_items[0][price_data][unit_amount]"),"21900");
      assert.equal(p.get("payment_intent_data[metadata][channel]"),channel);
      assert.equal(req.headers.get("idempotency-key"),"checkout-"+channel+"-"+id);
      assert.equal(p.get("success_url"),"https://"+sites[channel]+"/butik#order="+id);
      const session={id:"cs_test_"+sessions.size,object:"checkout.session",url:"https://checkout.stripe.com/cs_test_"+sessions.size,
        amount_total:o.total,currency:"sek",livemode:false,status:"open",payment_status:"unpaid",metadata:{app:"aurora-butik",channel,order:id}};
      sessions.set(session.id,session);return json(session);
    }
    if(u.pathname==="/v1/refunds"){
      const p=new URLSearchParams(await req.text());assert.ok(req.headers.get("idempotency-key").startsWith("refund-"+p.get("metadata[channel]")+"-"));
      return json({id:"re_test",status:"pending"});
    }
    const parts=u.pathname.split("/"),s=sessions.get(parts[4]);
    if(s){if(parts[5]==="expire")s.status="expired";return json(s);}
  }
  throw Error("Unexpected transport: "+u.origin+u.pathname);
};
async function handler(overrides={}){
  for(const [k,v] of Object.entries({SUPABASE_URL:base,SUPABASE_SERVICE_ROLE_KEY:"fake",SUPABASE_ANON_KEY:"fake",
    BUTIK_STRIPE_KEY:"sk_test_fake",BUTIK_WEBHOOK_SECRET:hook,BUTIK_LIVE:"",BUTIK_TEST_RECIPIENT:"test@example.org",BUTIK_RESEND_KEY:"fake",RESEND_API_KEY:"",
    BUTIK_CLIENT_READY_CHANNELS:channels.join(","),AURORA_ADMIN_MFA_ONLY:"true",ADMIN_SECRET:"",...overrides}))Deno.env.set(k,v);
  return (await import("../supabase/functions/butik/handler.ts?matrix="+(++serial))).handle;
}
let handle=await handler();
const call=(channel,action,body={},admin=false,origin)=>handle(new Request("https://example.invalid/butik",{
  method:"POST",headers:{origin:origin||(admin?"https://auroramedia.se":"https://"+sites[channel]),"content-type":"application/json",...(admin?{authorization:"Bearer "+token}:{})},
  body:JSON.stringify({channel,action,...body})
}));
const admin=async(channel,action,body={})=>(await call(channel,action,{revision:states.get(channel).revision,...body},true)).json();
const basket=(channel,id)=>({id,accepted:true,termsVersion:states.get(channel).catalog.settings.version,total:25800,lines:[{sku:"A-1",quantity:1,price:1}]});
async function event(type,object,{valid=true,live=false}={}){
  const payload=JSON.stringify({id:"evt_test",type,object:"event",livemode:live,data:{object}}),t=Math.floor(Date.now()/1000),bytes=new TextEncoder();
  const secret=await crypto.subtle.importKey("raw",bytes.encode(hook),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",secret,bytes.encode(t+"."+payload));
  const hex=[...new Uint8Array(signature)].map(n=>n.toString(16).padStart(2,"0")).join("");
  return handle(new Request("https://example.invalid/butik?stripe=1",{method:"POST",headers:{"stripe-signature":"t="+t+",v1="+(valid?hex:"invalid")},body:payload}));
}
const sharedId=crypto.randomUUID();
try{
  for(const channel of channels){
    const state=states.get(channel),other=channels.find(c=>c!==channel),root="https://"+sites[channel]+"/butik";
    state.catalog.settings.opened=false;
    assert.deepEqual(await (await call(channel,"catalog")).json(),{opened:false});
    assert.equal((await call(channel,"catalog",{},false,"https://"+sites[other])).status,403);
    assert.equal((await call(channel,"list",{},false,"https://auroramedia.se")).status,403);
    assert.ok((await admin(channel,"settings",{settings:{...state.catalog.settings,opened:true,dataReviewed:false}})).error);
    assert.ok((await admin(channel,"settings",{settings:{...state.catalog.settings,opened:true,cover:photoRoot+other+"/"+photoId}})).error);
    assert.deepEqual(await admin(channel,"settings",{settings:{...state.catalog.settings,opened:true}}),{ok:true});
    const p=state.catalog.products[0];
    assert.ok((await admin(channel,"product",{product:{...p,edit:true,images:[photoRoot+other+"/"+photoId]}})).error);
    assert.ok((await admin(channel,"product",{product:{...p,edit:true,images:["https://example.org/tracker"]}})).error);
    assert.ok((await admin(channel,"product",{product:{...p,edit:true,compliance:false}})).error);
    signFailure=true;assert.ok((await admin(channel,"product",{product:{...p,edit:true}})).error);signFailure=false;
    const draft=drafts.get(channel)[0],entry={external_id:draft.external_id,ref:draft.metadata.review_ref,produkt:draft.title,antal:2,kundpris_ore:15000};
    assert.ok((await admin(channel,"stage_inventory",{entries:[entry],confirmed:false})).error);
    draft.metadata.channel=other;assert.ok((await admin(channel,"stage_inventory",{entries:[entry],confirmed:true})).error);draft.metadata.channel=channel;
    assert.deepEqual(await admin(channel,"stage_inventory",{entries:[entry],confirmed:true}),{ok:true,staged:1});
    assert.ok((await admin(channel,"stage_inventory",{entries:[entry],confirmed:true})).error);
    assert.equal(state.catalog.products[1].active,false);assert.equal(state.catalog.products[1].cost,null);
    const view=await (await call(channel,"catalog")).json();
    assert.equal(view.products.length,1);assert.match(view.products[0].images[0],/token=simulated/);assert.equal(view.products[0].cost,undefined);
    assert.equal(view.products[0].draftRef,undefined);
    const active=state.catalog.products[0],validImage=active.images[0];active.images[0]=photoRoot+other+"/"+photoId;
    assert.equal((await call(channel,"catalog")).status,503);active.images[0]=validImage;
    const b=basket(channel,sharedId),before=state.revision;
    allowed=false;assert.equal((await call(channel,"checkout",b)).status,429);allowed=true;
    for(const bad of [{accepted:false},{termsVersion:"old"},{total:1}])assert.equal((await call(channel,"checkout",{...b,...bad})).status,409);
    assert.equal(state.revision,before);
    assert.equal((await call(channel,"checkout",b)).status,200);
    const row=orders.get(key(channel,sharedId)),s=sessions.get(row.body.session),stock=state.catalog.products[0].stock;
    assert.equal((await call(channel,"checkout",b)).status,200);assert.equal(state.catalog.products[0].stock,stock);
    const paid={...s,status:"complete",payment_status:"paid",payment_intent:"pi_"+channel,
      collected_information:{shipping_details:{address:{country:"SE"},name:"Testkund"}},customer_details:{email:"buyer-"+channel+"@example.org"}};
    const completed="checkout.session.completed";
    assert.equal((await event(completed,paid,{valid:false})).status,400);
    assert.equal((await event(completed,paid,{live:true})).status,400);
    assert.equal((await event(completed,{...paid,amount_total:1})).status,500);
    assert.equal((await event(completed,{...paid,metadata:{...paid.metadata,channel:other}})).status,500);
    queueChannels=null;assert.equal((await event(completed,paid)).status,500);queueChannels=channels;
    assert.equal(orders.get(key(channel,sharedId)).body.status,"reserved");
    mailOutage=true;assert.equal((await event(completed,paid)).status,500);mailOutage=false;
    assert.equal(orders.get(key(channel,sharedId)).body.status,"paid");
    markFailure=true;assert.equal((await event(completed,paid)).status,500);
    assert.equal((await event(completed,paid)).status,200);
    assert.equal((await event(completed,paid)).status,200);
    const messages=()=>[...delivered.entries()].filter(([id])=>id.startsWith(channel+"-"));
    assert.equal(messages().length,1);
    const notice=messages()[0][1];
    assert.equal(notice.from,channelNames[channel]+" <noreply@auroramedia.se>");
    assert.ok(notice.text.includes(root+"#order="+sharedId)&&notice.text.includes(root+"/angra"));
    assert.ok(!notice.text.includes("5300")&&!notice.text.includes("draft-"));
    for(const c of channels.filter(c=>c!==channel))assert.ok(!notice.text.includes(sites[c]));
    const receipt=await (await call(channel,"receipt",{id:sharedId})).json();assert.ok(receipt.paid&&!receipt.email&&!receipt.address);
    assert.deepEqual(await admin(channel,"fulfill",{id:sharedId,status:"packing"}),{ok:true});
    mailOutage=true;assert.deepEqual(await admin(channel,"fulfill",{id:sharedId,status:"sent",tracking:"https://example.org/track"}),{ok:true,sent:false});mailOutage=false;
    assert.deepEqual(await admin(channel,"retry_notice",{id:sharedId}),{ok:true});
    assert.equal(messages().length,2);assert.ok(messages()[1][1].text.includes("Testfrakt inom Sverige"));
    assert.ok(!messages()[1][1].text.includes("PostNord"));
    state.catalog.settings.opened=false;
    const legacy={id:sharedId,email:paid.customer_details.email,message:"En testvara"};
    const oldProof=await (await call(channel,"return",legacy)).json();assert.ok(oldProof.at&&oldProof.sent);
    assert.deepEqual(await (await call(channel,"return",legacy)).json(),oldProof);
    const withdrawal={confirmed:true,number:String(row.number),name:"Testkund",email:paid.customer_details.email,message:"Hela testköpet"};
    assert.equal((await call(channel,"withdraw",{...withdrawal,confirmed:false})).status,409);
    assert.equal((await call(channel,"withdraw",{...withdrawal,email:"wrong@example.org"})).status,409);
    assert.equal((await call(other,"withdraw",withdrawal)).status,409);
    mailOutage=true;const proof=await (await call(channel,"withdraw",withdrawal)).json();mailOutage=false;
    assert.ok(proof.at>oldProof.at&&!proof.sent);
    assert.deepEqual(await (await call(channel,"withdraw",withdrawal)).json(),{...proof,sent:true});
    assert.equal(messages().length,4);assert.equal(orders.get(key(channel,sharedId)).body.withdrawals.length,2);
    const paidOrder=orders.get(key(channel,sharedId)).body;
    paidOrder.checkoutMode="live";
    assert.ok((await admin(channel,"refund",{id:sharedId,confirm:sharedId,amount:25800})).error);
    assert.ok((await admin(channel,"retry_notice",{id:sharedId})).error);
    const refund={metadata:paid.metadata,payment_intent:paid.payment_intent,currency:"sek",amount_refunded:25800};
    assert.equal((await event("charge.refunded",refund)).status,500);
    paidOrder.checkoutMode="test";
    assert.equal((await admin(channel,"refund",{id:sharedId,confirm:sharedId,amount:25800})).refund,"pending");
    assert.equal((await event("charge.refunded",refund)).status,200);
    assert.equal((await event("charge.refunded",refund)).status,200);
    assert.equal(orders.get(key(channel,sharedId)).body.status,"refunded");assert.equal(state.catalog.products[0].stock,stock);
    state.catalog.settings.opened=true;
    const second=crypto.randomUUID();assert.equal((await call(channel,"checkout",basket(channel,second))).status,200);
    const reserved=orders.get(key(channel,second)).body;reserved.checkoutMode="live";
    assert.equal((await call(channel,"cancel",{id:second})).status,409);reserved.checkoutMode="test";
    assert.deepEqual(await (await call(channel,"cancel",{id:second})).json(),{cancelled:true});
    assert.equal((await event("checkout.session.expired",sessions.get(reserved.session))).status,200);
    assert.equal(state.catalog.products[0].stock,stock);
    console.log(channel+": checkout, signed payments, four branded notices, delivery retry, closed-catalog withdrawal, refund, cancel and inventory OK.");
  }
  // Sales figures follow the active Stripe mode, and say so while the database still mixes test and live orders.
  const scoped=await admin("hons","list",{});
  assert.equal(scoped.totalsScope,"test");assert.equal(scoped.totals.gross,21900);
  assert.deepEqual(totalsCalls.at(-1),{p_channel:"hons",p_mode:"test"});
  modeTotals="missing";
  const mixed=await admin("hons","list",{});
  assert.equal(mixed.totalsScope,"all");assert.equal(mixed.totals.gross,0);
  modeTotals="unknown";
  assert.equal((await admin("hons","list",{})).totalsScope,"all");
  modeTotals="broken";
  assert.ok((await admin("hons","list",{})).error);
  modeTotals="ok";
  handle=await handler({BUTIK_STRIPE_KEY:"sk_live_fake",BUTIK_LIVE:"enabled"});
  assert.equal((await admin("hons","list",{})).totalsScope,"live");
  assert.deepEqual(totalsCalls.at(-1),{p_channel:"hons",p_mode:"live"});
  handle=await handler();
  // Same visitor/action uses separate opaque rate buckets per channel.
  buckets.length=0;for(const c of channels)await call(c,"receipt",{id:sharedId});assert.equal(new Set(buckets).size,3);
  for(const config of [{BUTIK_CLIENT_READY_CHANNELS:""},{BUTIK_TEST_RECIPIENT:""},{BUTIK_RESEND_KEY:""},{BUTIK_WEBHOOK_SECRET:""},{BUTIK_STRIPE_KEY:"sk_live_fake",BUTIK_LIVE:""}]){
    handle=await handler(config);const previous=stripeCalls.length,mailCount=mailAttempts.length;
    for(const c of channels){
      assert.deepEqual(await (await call(c,"catalog")).json(),{opened:false});
      assert.equal((await call(c,"checkout",basket(c,crypto.randomUUID()))).status,409);
      assert.ok((await admin(c,"settings",{settings:states.get(c).catalog.settings})).error);
    }
    assert.equal(stripeCalls.length,previous);assert.equal(mailAttempts.length,mailCount);
  }
  handle=await handler();queueChannels=null;
  for(const c of channels){assert.deepEqual(await (await call(c,"catalog")).json(),{opened:false});assert.equal((await call(c,"checkout",basket(c,crypto.randomUUID()))).status,409);}
  queueChannels=channels;
  handle=await handler({BUTIK_CLIENT_READY_CHANNELS:"hons"});
  assert.equal((await (await call("hons","catalog")).json()).opened,true);
  for(const c of ["odling","agility"])assert.deepEqual(await (await call(c,"catalog")).json(),{opened:false});
  console.log("Channel API matrix OK. No network, real credentials, payment or email delivery used.");
}finally{globalThis.fetch=originalFetch;}
