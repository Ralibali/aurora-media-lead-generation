import {createServer} from 'vite';
import {chromium} from 'playwright';
import {writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.ok(process.cwd().endsWith('/tmp/butik-admin'));

await writeFile('index.html','<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}</style><div id="root"></div><script type="module" src="/check.tsx"></script>');
await writeFile('check.tsx','import {createRoot} from "react-dom/client"; import App from "./Butiker";createRoot(document.querySelector("#root")!).render(<App/>);');
const server=await createServer({esbuild:{jsx:'automatic'},server:{host:'127.0.0.1'}});
await server.listen();const browser=await chromium.launch({channel:'chrome'});
try{
  for(const width of [375,1440]){
    const p=await browser.newPage({viewport:{width,height:900}});
    p.setDefaultTimeout(5000);
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    await p.goto(server.resolvedUrls.local[0]);
    await p.getByRole('button',{name:'Sortiment',exact:true}).click();
    await p.getByText('Ny artikel').click();
    for(const [name,value] of Object.entries({name:'Skylt',supplier:'=2+2',sku:'A-1',price:'290',category:'Test',stock:'4'}))await p.locator('input[name="'+name+'"]').fill(value);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.getByText('Spara artikel').click();
    await p.getByText('Skylt',{exact:true}).waitFor();
    await p.locator('#am-channel').selectOption('odling');
    await p.getByText('Växtskylt',{exact:true}).waitFor();
    assert.equal(await p.getByText('Skylt',{exact:true}).count(),0);
    await p.locator('#am-channel').selectOption('hons');
    await p.getByText('Skylt',{exact:true}).waitFor();
    await p.getByRole('button',{name:'Lager',exact:true}).click();
    await p.getByRole('searchbox',{name:'Sök produkt'}).fill('A-1');
    const dl=p.waitForEvent('download');
    await p.getByText('Hämta lagerlista (1)').click();
    const csv=await readFile(await (await dl).path(),'utf8');
    assert.ok(csv.includes('A-1')&&csv.includes("'=2+2")&&!csv.includes('Gårdsskylt'));
    await p.getByRole('button',{name:'Order',exact:true}).click();
    await p.locator('summary').click();
    await p.getByText('Personuppgifter',{exact:true}).click();
    const summary=p.waitForEvent('download');
    p.once('dialog',d=>d.accept());
    await p.getByText('Hämta orderuppgifter').click();
    const record=JSON.parse(await readFile(await (await summary).path(),'utf8'));
    assert.equal(record.epost,"test@example.org");
    assert.equal(record.order,1);
    assert.ok(!("cost" in record)&&!("note" in record)&&!("id" in record));
    const opening=p.waitForEvent('popup');
    await p.getByText('Öppna följesedel').click();
    const slip=await opening;
    await slip.getByText('Hönsgården · Följesedel #1').waitFor();
    assert.ok((await slip.locator('body').innerText()).includes('Gårdsskylt'));
    assert.equal(await slip.locator('form,input,textarea').count(),0);
    await slip.close();
    await p.locator('select[name="status"]').selectOption('making');
    await p.getByText('Uppdatera order').click();
    await p.getByRole('button',{name:'Produktion',exact:true}).click();
    await p.locator('summary').filter({hasText:'Tillverkas'}).waitFor();
    for(const label of ['Lager','Order','Produktion','Returer','Inställningar','Historik']){
      await p.getByRole('button',{name:label,exact:true}).click();
      await p.locator('fieldset:not([disabled])').waitFor({state:'attached'});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label);
    }
    await p.getByRole('button',{name:'Produktutkast',exact:true}).click();
    const inventoryFile=(rows)=>({name:"Honsgarden-lager.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(rows))});
    const stock=[{ref:"HG01",external_id:"ex-1",produkt:"Testartikel för Gårdsskylt",antal:7,kundpris_ore:19900,bilder:"HG01.jpg"},
      {ref:"HG02",external_id:"ex-2",produkt:"Utred provvara",antal:1,kundpris_ore:3000}];
    await p.getByText("Importera lager och kundpriser",{exact:true}).click();
    const picker=p.getByLabel("Lagerlista i JSON-format");
    await picker.setInputFiles(inventoryFile([stock[0],stock[0]]));
    await p.getByText("Kontrollera referenser och dubbla rader i filen.").waitFor();
    await picker.setInputFiles(inventoryFile(stock));
    await p.getByText("2 rader · 1 valbara · 0 tomma · 1 stoppade").waitFor();
    const trigger=p.getByRole("button",{name:"Spara som dolda artiklar (1)"});
    assert.ok(await trigger.isDisabled());
    await p.getByLabel("Jag har kontrollerat valda varor",{exact:false}).check();
    await trigger.click();
    await p.getByText("Kopplad till HG01",{exact:false}).waitFor();
    await p.getByRole("button",{name:"Sortiment",exact:true}).click();
    await p.getByText("HG01 · Lagervara · Utkast",{exact:false}).waitFor();
    await p.getByText("Inköpspris saknas",{exact:true}).waitFor();
    await p.reload();
    await p.getByRole('button',{name:'Produktutkast',exact:true}).click();
    await p.getByText('Testartikel för Gårdsskylt',{exact:false}).first().click();
    const prepare=p.getByText('Förbered artikel',{exact:true});
    assert.ok(await prepare.isDisabled());
    await p.getByLabel('Jag har kontrollerat källan',{exact:false}).check();
    await prepare.click();
    for(const name of ["stock","price","cost"]) assert.equal(await p.locator('input[name="'+name+'"]').inputValue(),"");
    assert.equal(await p.locator('input[name="active"]').count(),0);
    for(const [name,value] of Object.entries({sku:"TEST-1",stock:"0",price:"125",cost:"45"}))await p.locator('input[name="'+name+'"]').fill(value);
    await p.getByText('Spara artikel').click();
    await p.getByText('Kopplad till TEST-1',{exact:false}).waitFor();
    await p.getByLabel('Urval av utkast').selectOption('research');
    await p.getByText('Utred provvara',{exact:false}).first().click();
    assert.equal(await prepare.count(),0);
    await p.getByText('Direktlänk saknas').waitFor();
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.locator('#am-channel').selectOption('odling');
    await p.getByRole('button',{name:'Produktutkast',exact:true}).click();
    await p.getByText('Testartikel för Växtskylt',{exact:false}).first().waitFor();
    assert.equal(await p.getByText('Kopplad till TEST-1',{exact:false}).count(),0);
    assert.deepEqual(errors,[]);
    console.log('Admin OK',width);await p.close();
  }
  const {build:bundle}=await import('esbuild');
  const compiled=await bundle({entryPoints:['check.tsx'],bundle:true,format:'iife',jsx:'automatic',platform:'browser',write:false,outdir:'out',minify:true,define:{'process.env.NODE_ENV':'"production"'},plugins:[{
    name:"shop-style",setup(build){
      build.onLoad({filter:/\.css$/},async args=>args.suffix==='?raw'?{loader:'text',contents:await readFile(args.path,'utf8')}:undefined);
    }
  }]});
  const js=compiled.outputFiles.find(x=>x.path.endsWith('.js')).text;
  const css=compiled.outputFiles.find(x=>x.path.endsWith('.css')).text;
  await writeFile('provadmin.html','<!doctype html><html lang="sv"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'"><title>Aurora Media · Provadmin</title><style>*{box-sizing:border-box}body{background:#f4f6f2;color:#163924;margin:0}'+css+'</style><div id="root"></div><script>'+js.replaceAll('</script','<\\/script')+'</script></html>');
  const standalone=await browser.newPage();
  standalone.on('pageerror',err=>console.error('Review error',err.message));
  standalone.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,200));});
  await standalone.goto('file://'+process.cwd()+'/provadmin.html');
  await standalone.getByText('Gårdsskylt',{exact:true}).waitFor({timeout:5000});
  await standalone.screenshot({path:'admin.png',fullPage:true});
  await standalone.close();
}finally{await browser.close();await server.close();}
