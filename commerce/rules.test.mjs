import {stageInventory,launchCheck,check,visible,settings,saveProduct,reserve,pay,release,manage,recordRefund,requestReturn,Rule} from "../supabase/functions/butik/rules.mjs";
let passed=0;
function ok(x,msg){if(!x)throw Error(msg);passed++;}
function reject(fn,msg){try{fn();}catch(e){if(e instanceof Rule){passed++;return;}throw e;}throw Error(msg);}
const config={shipping:5900,free:49900,email:"butik@example.org",seller:"Test",reg:"TEST",address:"Test",terms:"Test",delivery:"SE",reviewed:true,privacy:"https://example.org/privacy",opened:true};
const x={name:"Skylt",sku:"AA",description:"Prov",price_ore:24900,vat:25,category:"Test",stock:2,cost:5000,mode:"print",threshold:1,lead:"Tillverkas",active:true,edit:false,images:["https://example.org/a.jpg"],prompt:"Namn",supplier:"Private",sort_order:0};
const c=saveProduct({settings:settings(config),products:[]},x);
const body={id:"test-id",lines:[{sku:"AA",quantity:1,text:"Saga",price:1}],total:30800};
const run=(o)=>reserve("hons",c,{...body,...o},100);
const held=run({});
ok(held.order.subtotal===24900&&held.order.shipping===5900,"server prices");
ok(held.catalog.products[0].stock===1&&c.products[0].stock===2,"reserve");
ok(held.order.items[0].text==="Saga","custom text");
ok(release(held.catalog,held.order).products[0].stock===2,"restore");
reject(()=>run({total:1}),"tampering");
reject(()=>run({lines:[]}),"empty");
reject(()=>run({lines:[...body.lines,...body.lines,...body.lines],total:74700}),"duplicate oversell");
reject(()=>run({lines:[{sku:"AA",quantity:1}]}),"missing personalization");
reject(()=>run({lines:[{sku:"AA",quantity:-1}]}),"negative");
reject(()=>run({lines:[{sku:"B",quantity:1}]}),"unknown sku");
reject(()=>reserve("other",c,body,100),"unknown channel");
reject(()=>reserve("hons",{...c,settings:{...config,opened:false}},body,100),"closed");
reject(()=>settings({...config,reviewed:false}),"review");
reject(()=>settings({...config,email:""}),"email");
reject(()=>saveProduct(c,x),"duplicate");
reject(()=>saveProduct(c,{...x,edit:true,images:["javascript:void(0)"]}),"image");
reject(()=>saveProduct(c,{...x,edit:true,related:["AA"]}),"self");
reject(()=>saveProduct(c,{...x,edit:true,mode:"stock"}),"immutable inventory kind");
const c2=saveProduct(c,{...x,sku:"AB",price_ore:25000,active:true,related:["AA"]});
const free=reserve("hons",c2,{...body,lines:[...body.lines,{sku:"AB",quantity:1,extra:true,text:"A"}],total:49900},100);
ok(free.order.shipping===0&&free.order.items[1].extra,"shipping threshold & add-on");
ok(!("cost" in visible(c).products[0])&&!JSON.stringify(visible(c)).includes("Private"),"public fields");
ok(!visible({settings:{opened:false}}).products,"closed catalog");
ok(!visible(saveProduct(c,{...x,edit:true,active:false})).products.length,"archived");
const session={id:"session",metadata:{channel:"hons",order:"test-id"},currency:"sek",amount_total:30800,payment_status:"paid",payment_intent:"intent",customer_details:{email:"demo@example.org"},collected_information:{shipping_details:{address:{country:"SE"}}}};
const paid=pay(held.order,session,200);
ok(paid.status==="paid"&&pay(paid,session,300)===paid,"retry payment");
reject(()=>pay(held.order,{...session,metadata:{...session.metadata,channel:"odling"}},200),"cross-brand");
reject(()=>pay(held.order,{...session,amount_total:1},200),"payment amount");
reject(()=>pay(held.order,{...session,payment_status:"unpaid"},200),"unpaid");
reject(()=>pay({...held.order,status:"expired"},session,200),"expired");
reject(()=>manage(held.order,{status:"sent"}),"no unpaid dispatch");
ok(manage(manage(paid,{status:"making"}),{status:"packing"}).status==="packing","production");
reject(()=>requestReturn(paid,{email:"wrong@example.org",message:"test"}),"wrong return");
const ret=requestReturn(paid,{email:"demo@example.org",message:"Alla"});
ok(ret.status==="return"&&requestReturn(ret,{email:"demo@example.org",message:"Alla"})===ret,"return once");
const refunded=recordRefund(ret,30800);
ok(refunded.status==="refunded"&&recordRefund(refunded,3000)===refunded,"refund order");
reject(()=>recordRefund(ret,50000),"refund size");
const staged=saveProduct({products:[],settings:config},{...x,active:false,draftRef:"candidate-1"});
reject(()=>saveProduct(c,{...x,sku:"CC",draftRef:"candidate-1"}),"no direct publication");
reject(()=>saveProduct(staged,{...x,active:false,sku:"CC",draftRef:"candidate-1"}),"draft reuse");
const listed=saveProduct(staged,{...x,edit:true,draftRef:"different"});
ok(listed.products[0].draftRef==="candidate-1","source is immutable");
ok(!("draftRef" in visible(listed).products[0]),"private source");
const ready={settings:{...config,version:"v1",notice:"Policy",terms:"59 kr, 499 kr",phone:"+46 8 000 00 00",returns:"Test",dataReviewed:true},products:[{...x,maker:"Test",identifier:"X",compliance:true}]};
launchCheck(ready);
for(const field of ["reviewed","dataReviewed","phone","returns","notice","version","terms","privacy","seller","delivery"])
  reject(()=>launchCheck({...ready,settings:{...ready.settings,[field]:null}}),field);
for(const field of ["maker","identifier","compliance","lead"])
  reject(()=>launchCheck({...ready,products:[{...ready.products[0],[field]:null}]}),field);
reject(()=>launchCheck({...ready,settings:{...ready.settings,shipping:7900}}),"delivery mismatch");
const w={name:"Test",email:"demo@example.org",message:"Del 1",confirmed:true};
const first=requestReturn(paid,w);
ok(requestReturn(first,w)===first,"duplicate withdrawal");
const second=requestReturn(first,{...w,message:"Del 2"});
ok(second.withdrawals.length===2&&second.request.at>first.request.at,"separate withdrawals");
const trialDrafts=["HG01","HG02","HG03"].map((ref,i)=>({
  title:"Test "+ref,description:"Intern källa",external_id:"test-"+ref,category:"Kök",
  metadata:{review_ref:ref,channel:"hons",publication_status:"draft_only",supplier:"Test",
  status:i===2?"research":"pending_source_check",internal_source_url:"https://example.org/item",
  complements:[i?"test-HG01":"test-HG02"],ean:"demo-"+ref}
}));
const input=trialDrafts.map(d=>({ref:d.metadata.review_ref,produkt:d.title,external_id:d.external_id,antal:3,kundpris_ore:12500}));
const file=[{...input[0],active:true,images:["https://example.org/pixel"],maker:"Unsafe",cost:50,vat:0},input[1]];
const stage=stageInventory(c,trialDrafts,file);
const stagedItem=stage.products.find(p=>p.sku==="HG01");
ok(c.products.length===1&&stage.products.length===3&&stagedItem.stock===3&&stagedItem.price_ore===12500,"stage quantities");
ok(!stagedItem.active&&!stagedItem.images.length&&!stagedItem.maker&&stagedItem.cost===null&&stagedItem.vat===null,"no invented details");
ok(stagedItem.related[0]==="HG02"&&stage.products[2].related[0]==="HG01","two-pass links");
ok(visible(stage).products.length===1&&!JSON.stringify(visible(stage)).includes("test-HG01"),"no public exposure");
reject(()=>saveProduct(stage,{...stagedItem,edit:true,active:true,images:["https://example.org/1"],lead:"SE"}),"supply cost and vat first");
reject(()=>stageInventory(stage,trialDrafts,file),"no re-import");
reject(()=>stageInventory(c,trialDrafts,[input[0],input[0]]),"duplicate source");
reject(()=>stageInventory(c,trialDrafts,[input[2]]),"hold research");
reject(()=>stageInventory(c,trialDrafts,[]),"empty filter");
reject(()=>stageInventory(c,trialDrafts,[...file,{...input[0],external_id:"missing"}]),"all or none");
ok(c.products.length===1,"unchanged after failed import");
for(const invalid of [{ref:"HG02"},{produkt:"Wrong"},{antal:null},{antal:-1},{antal:1.5},{kundpris_ore:0},{kundpris_ore:1.1},{kundpris_ore:"125"}])
 reject(()=>stageInventory(c,trialDrafts,[{...input[0],...invalid}]),"invalid row");
const suspect=structuredClone(trialDrafts);
suspect[1].metadata.possible_cross_listing={candidate_refs:["test-HG01"]};
reject(()=>stageInventory(c,suspect,file),"possible duplicate");
suspect[0].metadata.channel="agility";
reject(()=>stageInventory(c,suspect,[input[0]]),"other shop");
launchCheck({...ready,settings:{...ready.settings,phone:""}},true);
reject(()=>launchCheck({...ready,settings:{...ready.settings,phone:"mejl"}}),"no text in place of a business number");
check(passed>=76);
console.log(passed+" checks passed");
