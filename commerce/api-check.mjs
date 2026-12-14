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
  BUTIK_LIVE:""
})) Deno.env.set(k,v);
const product={sku:"H-1",name:"Skylt",description:"Exemplar",category:"Skyltar",
  images:["https://example.org/a.jpg"],edit:false,active:true,mode:"stock",stock:2,
  price_ore:21900,lead:"Två dagar",threshold:1,cost:5300,sort_order:0,vat:25};
let catalog=saveProduct({products:[],settings:{opened:true,shipping:3900,free:49900}},product);
let revision=0;
const orders=new Map(),events=[],sessions=new Map();
const json=(data)=>Response.json(data);
const originalFetch=globalThis.fetch;
globalThis.fetch=async (input,init)=>{
  const req=new Request(input,init);
  const u=new URL(req.url);
  if(u.hostname==="shop-test.invalid"){
    if(u.pathname==="/rest/v1/am_channels")return json({catalog,revision});
    if(u.pathname==="/rest/v1/am_orders"){
      const id=u.searchParams.get("id").slice(3);
      const body=orders.get(id);
      const row=body?{number:1,body}:null;
      return json(req.headers.get("accept")?.includes("object")?row:(row?[row]:[]));
    }
    if(u.pathname==="/rest/v1/rpc/am_commit"){
      const b=await req.json();
      assert.equal(b.p_channel,"hons");
      if(b.p_revision!==revision)return json(-1);
      events.push(b.p_event);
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
  const publicView=await (await call("catalog")).json();
  assert.equal(publicView.products[0].cost,undefined);
  const id=crypto.randomUUID();
  const basket={id,total:25800,lines:[{sku:"H-1",quantity:1,price:1}]};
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
  assert.equal((await event(completed,paid)).status,200);
  assert.equal((await event(completed,paid)).status,200);
  assert.deepEqual(events,["reserve","checkout","paid"]);
  const receipt=await (await call("receipt",{id})).json();
  assert.ok(receipt.paid&&!receipt.email&&!receipt.address);
  assert.equal((await call("return",{id,email:"demo@example.org",message:"Exemplar"})).status,200);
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
