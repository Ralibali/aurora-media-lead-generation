import {createServer} from 'vite';
import {chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
assert.ok(process.cwd().endsWith('/tmp/butik-admin'));
await writeFile('AdminShell.tsx',`
const shops:Record<string,unknown[]>={hons:[],odling:[],agility:[]};
export async function adminFetch(_path:string,init:RequestInit):Promise<unknown>{
  const b=JSON.parse(String(init.body));
  if(b.action==="product")shops[b.channel].push(b.product);
  return {catalog:{products:shops[b.channel],settings:{opened:false}},revision:1,mode:"off",totals:{orders:0,gross:0,refunds:0,extras:0,open:0},orders:[],log:[]};
}
export default function Shell({children}:{title:string;kicker:string;children:import("react").ReactNode}){return <div>{children}</div>;}
`);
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
    await p.getByText('Ny artikel').click();
    for(const [name,value] of Object.entries({name:'Skylt',sku:'A-1',price:'290',category:'Test',stock:'4'}))await p.locator('input[name="'+name+'"]').fill(value);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.getByText('Spara artikel').click();
    await p.getByText('Redigera').waitFor();
    await p.locator('#am-channel').selectOption('odling');
    await p.getByText(/Sortimentet är tomt/).waitFor();
    assert.equal(await p.getByText('Skylt',{exact:true}).count(),0);
    await p.locator('#am-channel').selectOption('hons');
    await p.getByText('Redigera').waitFor();
    for(const label of ['Lager','Order','Produktion','Returer','Inställningar','Historik']){
      await p.getByRole('button',{name:label,exact:true}).click();
      await p.locator('fieldset:not([disabled])').waitFor({state:'attached'});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label);
    }
    assert.deepEqual(errors,[]);
    console.log('Admin OK',width);await p.close();
  }
}finally{await browser.close();await server.close();}
