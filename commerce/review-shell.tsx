// Standalone QA only. The generated artifact never imports the application's auth or API clients.
import {stageInventory,saveProduct,settings,manage,release,recordRefund,reserve,pay} from "./rules.mjs";
const names:Record<string,string>={hons:"Gårdsskylt",odling:"Växtskylt",agility:"Medaljhängare"};
function initial(channel:string){
  const created=Date.now();
  const catalog=saveProduct({products:[],settings:{opened:true,free:49900,shipping:4900}},{
    edit:false,sku:"PROV",name:names[channel],stock:6,price_ore:24900,threshold:2,vat:25,cost:7100,mode:"print",category:"Personligt",lead:"Exempel",description:"Provartikel",sort_order:0,prompt:"Text",active:true,images:["https://images.tryjuice.ai/assets/"+({hons:"gen_ThKn_5vcK__IIH-FuAhwNPfn/15.jpg",odling:"gen_V0X3YLCy28e0FGrTb1yZVfTP/10.jpg",agility:"gen_4zsBNSFq7Fe2tF-7vvzcuDmi/6.jpg"} as Record<string,string>)[channel]]
  });
  const held=reserve(channel,catalog,{id:"prov-"+channel,lines:[{sku:"PROV",quantity:1,text:"Exempel"}],total:29800},created);
  if(channel==="hons"&&location.hash.startsWith("#catalog-test")){
    held.catalog.products.push({...held.catalog.products[0],name:"Testartikel för Gårdsskylt",sku:"HG01",draftRef:"ex-1",mode:"stock",images:[],stock:null,price_ore:location.hash.endsWith("-priced")?19900:null,cost:null,vat:null,active:false});
  }
  const order=pay(held.order,{id:"prov",metadata:{channel,order:held.order.id},currency:"sek",payment_status:"paid",payment_intent:"simulerad",amount_total:29800,customer_details:{email:"test@example.org"},shipping_details:{name:"Testkund",address:{city:"Exempelstad"}}},created);
  // The sample order was paid with a Stripe test key.
  Object.assign(order,{checkoutMode:"test"});
  if(channel==="hons"&&location.hash==="#catalog-test-low"){
    const product=held.catalog.products.find((p:{sku:string})=>p.sku==="HG01");
    Object.assign(product,{active:true,stock:1,price_ore:19900,cost:3000,vat:25});
    Object.assign(order.items[0],{sku:"HG01",mode:"stock",name:"Testartikel för Gårdsskylt"});
  }
  if(channel==="hons"&&location.hash==="#purchase-cart"){
    held.catalog.settings.opened=false;
    held.catalog.products=["EUR","GROSS","DKK","UNKNOWN","CASE"].map((kind,index)=>({
      ...held.catalog.products[0],sku:"CART-"+kind,draftRef:"purchase-"+(index+1),name:"Provartikel "+kind,
      mode:"stock",prompt:"",images:[],stock:1,price_ore:19900,cost:3000,vat:25,active:false,
      supplier:kind==="UNKNOWN"?"=SUM(1)":"Provleverantör",variant:"Standard",
    }));
  }
  return {catalog:held.catalog,order,revision:0,log:[] as object[]};
}
const shops=new Map<string,ReturnType<typeof initial>>();
export async function adminFetch(_path:string,init:RequestInit):Promise<unknown>{
  const b=JSON.parse(String(init.body));
  const state=shops.get(b.channel)||initial(b.channel);shops.set(b.channel,state);
  const drafts=(b.drafts||b.action==="stage_inventory")?[false,true].map(research=>({
    external_id:research?"ex-2":"ex-1",category:"Exempel",title:research?"Utred provvara":"Testartikel för "+names[b.channel],
    description:"Påhittad vara för provadmin.",metadata:{
      channel:b.channel,publication_status:"draft_only",review_ref:research?"HG02":"HG01",status:research?"research":"pending_source_check",supplier:"Provleverantör",platform:"Faire",
      internal_source_url:research?null:location.hash.endsWith("-invalid")?"https://www.faire.com.invalid/sv/product/p_demo":"https://www.faire.com/sv/product/p_demo",variant:"Standard",
      wholesale_snapshot:{displayed_price:50,brand_order_minimum:null as number|null,sales_units_per_case_if_known:1 as number|null,observed_on:"Exempeldatum"},
      facts_to_verify:["Kontrollera säljenheten."]
    }
  })):[];
  if(drafts.length&&b.channel==="hons"&&location.hash==="#catalog-test-suppliers"){
    Object.assign(drafts[0].metadata,{platform:"HEKA",procurement_priority:1,assortment_recommendation:"1 Provorder",
      internal_source_url:"https://www.heka-brutgeraete.de/en/products/test-only?variant=123",
      internal_image_reference:"https://www.heka-brutgeraete.de/cdn/shop/files/example.jpg?v=1",
      wholesale_snapshot:{displayed_price:4.25,currency:"EUR",price_basis:"Publikt inkl. moms",ceiling_sek:48,room_sek:-2.75,observed_on:"Exempeldatum"}});
  }
  if(drafts.length&&b.channel==="hons"&&location.hash==="#catalog-test-dkk"){
    Object.assign(drafts[0].metadata,{platform:"America A/S",procurement_priority:2,assortment_recommendation:"2 Efter offert",
      internal_source_url:"https://america-thisted.dk/shop/123-test/123-exempel/",
      internal_image_reference:"https://shop85311.sfstatic.io.invalid/upload_dir/shop/_thumbs/test.jpg",
      wholesale_snapshot:{displayed_price:65,currency:"DKK",price_basis:"Publikt exkl. moms",ceiling_sek:150,room_sek:33,observed_on:"Exempeldatum"}});
  }
  if(drafts.length&&b.channel==="hons"&&location.hash==="#purchase-cart"){
    // Fictional supplier data for the isolated purchase-cart checks only.
    drafts.splice(0,drafts.length,...["EUR","GROSS","DKK","UNKNOWN","CASE"].map((kind,index)=>({
      external_id:"purchase-"+(index+1),category:"Exempel",title:"Provartikel "+kind,description:"Påhittad provvara.",
      metadata:{channel:b.channel,publication_status:"draft_only",review_ref:"CART-"+kind,status:"pending_source_check",
        supplier:kind==="UNKNOWN"?"=SUM(1)":"Provleverantör",platform:"Faire",brand:"Provmärke",supplier_sku:"SUP-"+kind,
        internal_source_url:kind==="UNKNOWN"?"https://www.faire.com.invalid/sv/product/p_fixture":"https://www.faire.com/sv/product/p_fixture"+index,
        variant:"Standard",facts_to_verify:["Kontrollera säljenheten."],
        wholesale_snapshot:{displayed_price:kind==="CASE"?30:10,currency:kind==="UNKNOWN"?undefined:kind==="DKK"?"DKK":"EUR",
          price_basis:kind==="GROSS"?"Publikt inkl. moms":"Publikt exkl. moms",brand_order_minimum:100,
          sales_units_per_case_if_known:kind==="UNKNOWN"?null:kind==="CASE"?4:6,observed_on:"2026-12-15"},
      },
    })));
  }
  if(location.hash==="#purchase-cart"&&b.action!=="list")throw new Error("Inköpskorgen får inte skriva till servern.");
  if(b.action==="stage_inventory"){
    if(!b.confirmed)throw Error("Kontrollera valda varor.");
    state.catalog=stageInventory(b.channel,state.catalog,drafts,b.entries);
  }
  if(b.action==="upload")throw new Error("Provvy utan filuppladdning");
  if(b.action==="product")state.catalog=saveProduct(state.catalog,b.product);
  if(b.action==="settings")state.catalog.settings=settings(b.settings);
  if(b.action==="fulfill")state.order=manage(state.order,b);
  if(b.action==="refund")state.order=recordRefund(state.order,state.order.refunded+b.amount);
  if(b.action==="restock"){
    state.catalog=release(state.catalog,state.order);state.order.restocked=true;
  }
  if(b.action!=="list"){
    state.log.unshift({at:Date.now(),actor:"Provkonto",entity:b.product?.sku||b.channel,event:b.action,revision:++state.revision});
    return b.action==="stage_inventory"?{staged:b.entries.length}:{};
  }
  const visible=b.withOrders&&(!b.email||b.email===state.order.email)&&(!b.status||state.order.status===b.status)&&(!b.number||b.number==="1");
  return structuredClone({catalog:state.catalog,drafts,revision:state.revision,mode:"off",totalsScope:"test",
    totals:{orders:1,gross:29800,refunds:state.order.refunded,extras:0,open:["done","refunded","sent"].includes(state.order.status)?0:1},
    orders:visible?[{body:state.order,number:1}]:[],count:visible?1:0,log:state.log});
}
export default function Shell({children}:{title:string;kicker:string;children:import("react").ReactNode}){
  return <main style={{maxWidth:1310,margin:"auto",padding:"16px",fontFamily:"system-ui"}}>
    <b>AURORA MEDIA · BUTIKER</b><p>Provadmin med en simulerad order per butik. Inga pengar flyttas. Ändringar försvinner vid omladdning. Produktbilder anges med länk.</p>{children}
  </main>;
}
