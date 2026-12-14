import {channelNames,sites} from "./rules.mjs";

type MailKind="paid"|"sent"|"withdrawal";
type NoticeOrder={
 channel:keyof typeof sites; id:string; email:string; items:Array<{name:string;variant:string;quantity:number;price:number;vat:number;lead:string;text?:string}>;
 shipping:number; total:number; seller:string; terms:string; delivery:string; tracking?:string;
 contact?:string; notice?:string; request?:{name?:string;at:number;message:string};
 withdrawals?:Array<{name?:string;at:number;message:string}>;
};
const amount=(n:number)=>new Intl.NumberFormat("sv-SE",{style:"currency",currency:"SEK"}).format(n/100);
export function formatNotice(o:NoticeOrder,number:number,kind:MailKind,stamp:number){
  if(!Object.hasOwn(sites,o.channel))throw Error("unknown notice channel");
  const name=channelNames[o.channel];
  const root="https://"+sites[o.channel]+"/butik";
  const date=new Date(stamp).toLocaleString("sv-SE",{timeZone:"Europe/Stockholm",timeZoneName:"short"});
  const label={paid:"Orderbekräftelse",sent:"Din beställning har skickats",withdrawal:"Mottagningsbevis för ånger"}[kind];
  const subject=label+" · "+name+" #"+number;
  const lines=[subject,date,""];
  if(kind==="paid"){
    lines.push("Tack för din beställning! Vi har tagit emot betalningen.","");
    for(const i of o.items)lines.push(i.quantity+" × "+[i.name,i.variant].filter(Boolean).join(" · ")+" — "+amount(i.price*i.quantity)+" inkl. "+i.vat+" % moms",i.lead,...(i.text?["Din märkning · "+i.text]:[]));
    lines.push("Frakt "+amount(o.shipping),"Betalt inklusive moms "+amount(o.total),o.delivery,
      "Följ din beställning via den privata länken. Dela den inte med andra.",root+"#order="+o.id,
      "Ångra köp på "+root+"/angra","","Säljare och returadress",o.contact||o.seller,o.terms,"",o.notice||"");
  }else if(kind==="sent"){
    lines.push("Vi har skickat dina varor.",o.delivery,o.tracking?"Spåra leveransen på "+o.tracking:"",
      "Följ ordern på "+root+"#order="+o.id,"Ångra köp på "+root+"/angra");
  }else{
    const w=o.withdrawals?.find(x=>x.at===stamp)||o.request;
    if(!w||w.at!==stamp)throw Error("withdrawal missing");
    lines.push("Vi tog emot ditt meddelande om ånger "+date+".",w.name||"","Varor som meddelandet gäller",w.message,
      "Beställningens innehåll",...o.items.map(i=>i.quantity+" × "+i.name+" "+i.variant),
      "Beviset bekräftar att vi tagit emot ditt meddelande. Återbetalningen hanteras separat.",o.contact||o.seller);
  }
  lines.push("",name+" · aurora media AB · info@auroramedia.se");
  return {from:name+" <noreply@auroramedia.se>",subject,text:lines.join("\n")};
}
