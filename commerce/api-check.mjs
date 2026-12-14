// Run in a new Deno process with --deny-net. The real HTTP handler, Stripe signature
// verifier and SDK run in-process. No database or Stripe account is contacted.
import assert from "node:assert/strict";
import { saveProduct } from "../supabase/functions/butik/rules.mjs";

const origin="https://honsgarden.se";
const hook="test-webhook-"+crypto.randomUUID();
for (const [k,v] of Object.entries({
  SUPABASE_URL:"https://shop-test.invalid",
  SUPABASE_SERVICE_ROLE_KEY:"test-store",
  BUTIK_STRIPE_KEY:"sk_test_"+crypto.randomUUID(),
  BUTIK_WEBHOOK_SECRET:hook,
  BUTIK_LIVE:"", BUTIK_CLIENT_READY_CHANNELS:"hons", BUTIK_TEST_RECIPIENT:"test@example.org", BUTIK_RESEND_KEY:"fake-key"
})) Deno.env.set(k,v);
const photoPath="hons/19ab7881-07a1-4545-91c3-66da7c6f7a43.jpg";
const photoRoot="https://shop-test.invalid/storage/v1/object/authenticated/am-products/";
const signings=[];
const product={sku:"H-1",compliance:true,maker:"Exempel",identifier:"T-1",name:"Skylt",description:"Exemplar",category:"Skyltar",
  images:[photoRoot+photoPath],edit:false,active:true,mode:"stock",stock:2,
  price_ore:21900,lead:"Två dagar",threshold:1,cost:5300,sort_order:0,vat:25};
let catalog=saveProduct({products:[],settings:{opened:true,shipping:3900,free:49900,checkoutMode:"test",version:"v1",terms:"Frakt 39 kr. Fri frakt 499 kr.",notice:"Data",reviewed:true,dataReviewed:true,
  phone:"Test",returns:"Testadress",privacy:"https://example.org/policy",seller:"Test",address:"Testadress",reg:"Test",email:"butik@example.org",delivery:"SE"}},product);
let revision=0,permitted=true,mailOutage=false;
const queue=[],notices=[];
const orders=new Map(),events=[],sessions=new Map();
const json=(data)=>Response.json(data);
const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,init)=>{
  const req=new Request(input,init);
  const u=new URL(req.url);
  if(u.hostname==="api.resend.com"){
    if(mailOutage)return new Response("unavailable",{status:503});
    const payload=await req.json();
    assert.deepEqual(payload.to,["test@example.org"]);
    assert.ok(req.headers.get("idempotency-key").startsWith("hons-"));
    notices.push(payload);
    return json({id:"mock"});
  }
  if(u.hostname==="shop-test.invalid"){
    if(u.pathname==="/rest/v1/rpc/am_notice_channels")return json(["hons","odling","agility"]);
    if(u.pathname==="/rest/v1/rpc/am_limit")return json(permitted);
    if(u.pathname==="/rest/v1/am_mail"){
      const match=n=>["id","stamp","kind"].every(k=>!u.searchParams.has(k)||u.searchParams.get(k)==="eq."+n[k]);
      if(req.method==="PATCH"){
        const index=queue.findIndex(match);
        assert.ok(index>=0);
        queue.splice(index,1);
        return new Response(null,{status:204});
      }
      return json(queue.filter(match));
    }
    if(u.pathname==="/storage/v1/object/sign/am-products"){
      const body=await req.json();
      signings.push(body.paths);
      assert.equal(body.expiresIn,3600);
      assert.deepEqual(body.paths,[photoPath]);
      return json([{path:photoPath,error:null,signedURL:"/object/sign/am-products/"+photoPath+"?token=simulated"}]);
    }
    if(u.pathname==="/rest/v1/am_channels")return json({catalog,revision});
    if(u.pathname==="/rest/v1/am_orders"){
      const id=u.searchParams.get("number")==="eq.1"?orders.keys().next().value:u.searchParams.get("id")?.slice(3);
      const body=orders.get(id);
      const row=body?{number:1,body}:null;
      return json(req.headers.get("accept")?.includes("object")?row:(row?[row]:[]));
    }
    if(u.pathname==="/rest/v1/rpc/am_commit"){
      const b=await req.json();
      assert.equal(b.p_channel,"hons");
      if(b.p_revision!==revision)return json(-1);
      events.push(b.p_event);
      if(b.p_event==="paid")queue.push({id:b.p_order.id,kind:"paid",stamp:b.p_order.paidAt});
      if(b.p_event==="return")queue.push({id:b.p_order.id,kind:"withdrawal",stamp:b.p_order.request.at});
      if(b.p_catalog)catalog=b.p_catalog;
      if(b.p_order)orders.set(b.p_order.id,b.p_order);
      return json(++revision);
    }
  }
  if(u.hostname==="api.stripe.com"){
    if(u.pathname==="/v1/checkout/sessions"&&req.method==="POST"){
      const params=new URLSearchParams(await req.text());
      const order=params.get("metadata[order]");
      assert.equal(params.get("line_items[0][price_data][unit_amount]"),"21900");
      assert.equal(params.get("shipping_options[0][shipping_rate_data][fixed_amount][amount]"),"3900");
      assert.equal(req.headers.get("idempotency-key"),"checkout-hons-"+order);
      const id="cs_test_"+sessions.size;
      const session={id,object:"checkout.session",url:"https://checkout.stripe.com/"+id,
        amount_total:25800,currency:"sek",livemode:false,status:"open",payment_status:"unpaid",
        metadata:{app:"aurora-butik",channel:"hons",order}};
      sessions.set(id,session);
      return json(session);
    }
    const parts=u.pathname.split("/");
    const session=sessions.get(parts[4]);
    if(session){
      if(parts[5]==="expire")session.status="expired";
      return json(session);
    }
  }
  throw Error("Unexpected request to "+u.hostname+u.pathname);
};

const {handle}=await import("../supabase/functions/butik/handler.ts");
const call=(action,body={},site=origin)=>handle(new Request("https://example.invalid/butik",{
  method:"POST",headers:{origin:site,"content-type":"application/json"},
  body:JSON.stringify({action,channel:"hons",...body})
}));
async function event(type,object,valid=true){
  const payload=JSON.stringify({id:"evt_simulated",type,object:"event",livemode:false,data:{object}});
  const t=Math.floor(Date.now()/1000);
  const bytes=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",bytes.encode(hook),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const sig=await crypto.subtle.sign("HMAC",key,bytes.encode(t+"."+payload));
  const hex=Array.from(new Uint8Array(sig),n=>n.toString(16).padStart(2,"0")).join("");
  return handle(new Request("https://example.invalid/butik?stripe=1",{method:"POST",
    headers:{"stripe-signature":"t="+t+",v1="+(valid?hex:"invalid")},body:payload}));
}

try{
  assert.equal((await call("list",{},"https://www.auroramedia.se")).status,403);
  assert.equal((await call("catalog",{},"https://agilitymanager.se")).status,403);
  catalog.products.push({...catalog.products[0],active:false,sku:"H-2",images:[photoRoot+"hons/4077f077-187a-483b-9730-153cec5057fe.jpg"]});
  catalog.settings.opened=false;
  assert.equal((await (await call("catalog")).json()).opened,false);
  assert.equal(signings.length,0);
  catalog.settings.opened=true;
  const publicView=await (await call("catalog")).json();
  assert.equal(publicView.products.length,1);
  assert.match(publicView.products[0].images[0],/token=simulated/);
  assert.equal(catalog.products[0].images[0],photoRoot+photoPath);
  catalog.products[0].images=[photoRoot+photoPath.replace("hons/","agility/")];
  assert.equal((await call("catalog")).status,503);
  assert.equal(signings.length,1);
  catalog.products[0].images=[photoRoot+photoPath];
  assert.equal(publicView.products[0].cost,undefined);
  const id=crypto.randomUUID();
  const basket={id,accepted:true,termsVersion:"v1",total:25800,lines:[{sku:"H-1",quantity:1,price:1}]};
  catalog.settings.checkoutMode="live";
  assert.deepEqual(await (await call("catalog")).json(),{opened:false});
  assert.equal((await call("checkout",basket)).status,409);
  catalog.settings.checkoutMode="test";
  permitted=false;
  assert.equal((await call("checkout",basket)).status,429);
  permitted=true;
  assert.equal((await call("checkout",{...basket,accepted:false})).status,409);
  assert.equal((await call("checkout",{...basket,termsVersion:"stale"})).status,409);
  assert.equal((await call("checkout",{...basket,total:1})).status,409);
  assert.deepEqual(events,[]);
  const start=await call("checkout",basket);
  assert.equal(start.status,200,"checkout after "+events.join(","));
  const link=await start.json();
  assert.equal(link.url,"https://checkout.stripe.com/cs_test_0");
  assert.deepEqual(await (await call("checkout",basket)).json(),link);
  assert.equal(sessions.size,1);
  assert.equal(catalog.products[0].stock,1);
  const paid={...sessions.get("cs_test_0"),status:"complete",payment_status:"paid",
    payment_intent:"pi_simulated",collected_information:{shipping_details:{address:{country:"SE"}}},
    customer_details:{email:"demo@example.org"}};
  const completed="checkout.session.completed";
  assert.equal((await event(completed,paid,false)).status,400);
  assert.equal(orders.get(id).status,"reserved");
  mailOutage=true;
  assert.equal((await event(completed,paid)).status,500);
  assert.equal(orders.get(id).status,"paid");
  assert.equal(queue.length,1);
  mailOutage=false;
  assert.equal((await event(completed,paid)).status,200);
  assert.equal((await event(completed,paid)).status,200);
  assert.deepEqual(events,["reserve","checkout","paid"]);
  const receipt=await (await call("receipt",{id})).json();
  assert.ok(receipt.paid&&!receipt.email&&!receipt.address);
  assert.equal(notices.length,1);
  assert.match(notices[0].text,/Skylt/);
  assert.match(notices[0].text,/258,00/);
  assert.match(notices[0].text,/Fri frakt 499 kr/);
  assert.ok(!notices[0].text.includes("5300"));
  const request={confirmed:true,number:"1",name:"Testkund",email:"demo@example.org",message:"Exemplar"};
  assert.equal((await call("withdraw",{...request,confirmed:false})).status,409);
  assert.equal((await call("withdraw",{...request,email:"another@example.org"})).status,409);
  const proof=await (await call("withdraw",request)).json();
  assert.ok(proof.sent&&proof.at);
  assert.deepEqual(await (await call("withdraw",request)).json(),proof);
  assert.equal(notices.length,2);
  assert.match(notices[1].text,/Testkund/);
  assert.match(notices[1].text,/Exemplar/);
  assert.equal(queue.length,0);
  const refund={metadata:paid.metadata,payment_intent:paid.payment_intent,currency:"sek",amount_refunded:25800};
  assert.equal((await event("charge.refunded",refund)).status,200);
  assert.equal(orders.get(id).status,"refunded");
  assert.equal(catalog.products[0].stock,1);
  const second=crypto.randomUUID();
  assert.equal((await call("checkout",{...basket,id:second})).status,200);
  assert.equal(catalog.products[0].stock,0);
  assert.deepEqual(await (await call("cancel",{id:second})).json(),{cancelled:true});
  assert.equal((await event("checkout.session.expired",sessions.get("cs_test_1"))).status,200);
  assert.equal(catalog.products[0].stock,1);
  assert.deepEqual(events,["reserve","checkout","paid","return","refund","reserve","checkout","expired"]);
  console.log("Store API OK. Signed payment, retry, return, refund and cancellation confirmed offline.");
} finally {
  globalThis.fetch=originalFetch;
}
