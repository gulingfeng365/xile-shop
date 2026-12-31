import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=new URL('../development/telecom/official-funding-read-v1/',import.meta.url),read=n=>readFileSync(new URL(n,root),'utf8'),manifest=JSON.parse(read('manifest.json')),worker=read('index.mjs');
const carrier=JSON.parse(worker.match(/\bconst carrier\s*=\s*("(?:\\.|[^"\\])*")/)[1]);
const baseline=false;let source=read('client.js');
if(baseline)for(const h of manifest.production.clientHunks.slice().reverse()){assert.equal(source.split(h.to).length,2);source=source.replace(h.to,h.from);}
const files=new Map([['/telecom',{bytes:Buffer.from(read('fixture.html')),type:'text/html'}],['/telecom.js',{bytes:Buffer.from(source),type:'text/javascript'}],['/telecom-carriers.js',{bytes:Buffer.from(carrier),type:'text/javascript'}]]);
const mk=(digit,uid,cardNum)=>{const cards=[{simId:'SIM-'+digit.repeat(32),number:'G-F-'+cardNum+'1',carrierId:'federal',legacy:false,state:'issued',routable:false},{simId:'SIM-'+String(Number(digit)+1).repeat(32),number:'G-H-'+cardNum+'2',carrierId:'huacheng',legacy:false,state:'issued',routable:false}];return{uid,idCard:'demo',sim:uid,messages:[],calls:[],simCards:cards}};
const A=mk('1','G-900001','90000'),B=mk('3','G-900002','90001'),accounts=(v,cents)=>({accounts:v.simCards.map(c=>({simId:c.simId,carrierId:c.carrierId,phoneNumber:c.number,active:true,legacy:false,funding:'secondary',balanceCenti:cents}))});
let owner=A,primary=0,billing=0,posts=0,sms=0;
const json=(res,o)=>{if(res.destroyed)return;res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o))};
const server=createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(req.method!=='GET'){posts++;res.writeHead(405);return res.end()}
 if(files.has(u.pathname)){const f=files.get(u.pathname);res.writeHead(200,{'content-type':f.type});return res.end(f.bytes)}
 if(u.pathname==='/api/telecom'){primary++;return json(res,owner)}
 if(u.pathname==='/api/telecom/sim-sms'){sms++;return json(res,{enabled:true,messages:[],smsCenti:3})}
 if(u.pathname==='/api/telecom/sim-billing'){const n=++billing,v=owner;
  const spec={1:[0,1000],2:[1800,2000],3:[2600,9900],4:[50,4000],5:[2300,8800],6:[1200,5000]}[n]??[0,6000];
  return setTimeout(()=>json(res,accounts(v,spec[1])),spec[0]);
 }
 if(u.pathname==='/api/telecom/carriers')return json(res,{carriers:[],providers:[]});
 if(u.pathname==='/api/telecom/billing')return json(res,{policy:{smsActive:true,smsCenti:3}});
 res.writeHead(204);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const waitCount=async (n)=>{const t=Date.now();while(billing<n&&Date.now()-t<5000)await new Promise(r=>setTimeout(r,50));assert.equal(billing,n)};
try{
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await page.goto(origin+'/telecom',{waitUntil:'domcontentloaded'});
 const box=page.locator('#telecom-card-funding'),select=box.locator('select'),notice=page.locator('#telecom-card-funding-read'),refresh=page.locator('#telecom-refresh');
 await box.waitFor({state:'visible',timeout:30000});await select.selectOption(A.simCards[1].simId);assert.equal(billing,1);
 const readEvent=()=>page.evaluate(()=>document.dispatchEvent(new Event('xile-telecom-usage-changed')));
 // Synthetic event invokes only the existing GET listener; it is not a
 // successful transaction or fabricated receipt, and the server rejects POST.
 await readEvent();await waitCount(2);await refresh.click();await new Promise(r=>setTimeout(r,220));assert.equal(billing,2);assert.ok(!await notice.isVisible());
 await page.waitForFunction(()=>document.querySelector('#telecom-card-funding select').textContent.includes('20.00'),{},{timeout:5000});
 assert.equal(await select.inputValue(),A.simCards[1].simId);
 // Same owner out-of-order read: late prior reply must not overwrite the
 // more recent lawful read, and the selected real UI option must persist.
 await readEvent();await waitCount(3);await readEvent();await waitCount(4);
 await page.waitForFunction(()=>document.querySelector('#telecom-card-funding select').textContent.includes('40.00'),{},{timeout:5000});
 await new Promise(r=>setTimeout(r,2800));assert.ok((await select.textContent()).includes('40.00'));assert.ok(!(await select.textContent()).includes('99.00'));assert.equal(await select.inputValue(),A.simCards[1].simId);
 // Now let a prior owner's read remain in flight and switch only the
 // synthetic test account as the original main GET would on identity change.
 await readEvent();await waitCount(5);owner=B;await refresh.click();await waitCount(6);
 await page.waitForFunction(()=>!document.querySelector('#telecom-card-funding select').textContent.includes('900001'),{},{timeout:4000});
 await box.waitFor({state:'visible',timeout:8000});await page.waitForFunction(()=>document.querySelector('#telecom-card-funding select').textContent.includes('50.00'),{},{timeout:5000});
 await new Promise(r=>setTimeout(r,1400));assert.ok((await select.textContent()).includes('50.00'));assert.ok(!(await select.textContent()).includes('88.00'));assert.equal(await select.locator('option').count(),2);assert.ok(!await notice.isVisible());assert.equal(posts,0);assert.deepEqual(errors,[]);
 const result={primary,billing,sms,posts,slowReadPreserved:true,manualDuringSlowNoDuplicate:true,sameOwnerSelectionPreserved:true,priorSameOwnerReplyIgnored:true,priorDifferentOwnerReplyIgnored:true,oldOwnerOptionsCleared:true,pageErrors:errors};console.log(JSON.stringify(result));
 await context.close();
}finally{await browser.close();server.closeAllConnections?.();server.close()}
